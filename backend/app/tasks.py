import csv
import os
import time
import uuid
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import List, Dict
import httpx
from sqlalchemy import text
from sqlalchemy.orm import Session
from .celery_app import celery_app
from .db import SessionLocal
from .models import Product, ImportJob, Webhook
import redis

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "2000"))

redis_client = redis.from_url(REDIS_URL, decode_responses=True)


def get_progress_key(job_id: str) -> str:
    return f"import_progress:{job_id}"


def update_progress(job_id: str, data: dict):
    """Update import progress in Redis"""
    key = get_progress_key(job_id)
    redis_client.hset(key, mapping=data)
    redis_client.expire(key, 3600)


def get_progress(job_id: str) -> dict:
    """Get import progress from Redis"""
    key = get_progress_key(job_id)
    data = redis_client.hgetall(key)
    if not data:
        return {}
    return {
        'processed': int(data.get('processed', 0)),
        'total': int(data.get('total', 0)) if data.get('total') else None,
        'inserted': int(data.get('inserted', 0)),
        'updated': int(data.get('updated', 0)),
        'errors': int(data.get('errors', 0)),
        'status': data.get('status', 'queued'),
        'message': data.get('message', ''),
    }


@celery_app.task(bind=True, name='app.tasks.import_csv')
def import_csv(self, job_id: str, file_path: str):
    """Import CSV file with streaming and batch upsert"""
    db = SessionLocal()
    start_time = time.time()
    
    try:
        job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
        if not job:
            raise ValueError(f"Job {job_id} not found")
        
        job.status = "processing"
        db.commit()
        
        update_progress(job_id, {
            'status': 'processing',
            'processed': 0,
            'inserted': 0,
            'updated': 0,
            'errors': 0,
            'message': 'Starting import...'
        })
        
        total_processed = 0
        total_inserted = 0
        total_updated = 0
        total_errors = 0
        total_rows = 0
        batch = []
        
        with open(file_path, 'r', encoding='utf-8') as csvfile:
            reader = csv.DictReader(csvfile)
            
            for row_num, row in enumerate(reader, start=1):
                total_rows = row_num
                
                if 'sku' not in row or not row['sku']:
                    total_errors += 1
                    continue
                
                try:
                    product_data = {
                        'sku': row['sku'].strip(),
                        'sku_lower': row['sku'].strip().lower(),
                        'name': row.get('name', '').strip() if row.get('name') else None,
                        'description': row.get('description', '').strip() if row.get('description') else None,
                        'price': Decimal(row['price']) if row.get('price') and row['price'].strip() else None,
                        'category': row.get('category', '').strip() if row.get('category') else None,
                        'active': True
                    }
                    batch.append(product_data)
                except (InvalidOperation, ValueError) as e:
                    total_errors += 1
                    continue
                
                if len(batch) >= BATCH_SIZE:
                    inserted, updated = bulk_upsert_products(db, batch)
                    total_inserted += inserted
                    total_updated += updated
                    total_processed += len(batch)
                    batch = []
                    
                    update_progress(job_id, {
                        'status': 'processing',
                        'processed': total_processed,
                        'total': total_rows,
                        'inserted': total_inserted,
                        'updated': total_updated,
                        'errors': total_errors,
                        'message': f'Processing batch... ({total_processed} rows)'
                    })
        
        if batch:
            inserted, updated = bulk_upsert_products(db, batch)
            total_inserted += inserted
            total_updated += updated
            total_processed += len(batch)
        
        elapsed_time = time.time() - start_time
        
        job.status = "complete"
        job.total_rows = total_rows
        job.processed_rows = total_processed
        job.inserted = total_inserted
        job.updated = total_updated
        job.errors = total_errors
        db.commit()
        
        update_progress(job_id, {
            'status': 'complete',
            'processed': total_processed,
            'total': total_rows,
            'inserted': total_inserted,
            'updated': total_updated,
            'errors': total_errors,
            'message': f'Import complete! {total_inserted} inserted, {total_updated} updated in {elapsed_time:.2f}s'
        })
        
        send_webhooks.delay('import.complete', {
            'job_id': job_id,
            'total_rows': total_rows,
            'processed': total_processed,
            'inserted': total_inserted,
            'updated': total_updated,
            'errors': total_errors
        })
        
    except Exception as e:
        elapsed_time = time.time() - start_time
        error_msg = str(e)
        
        job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = error_msg
            db.commit()
        
        update_progress(job_id, {
            'status': 'failed',
            'message': f'Import failed: {error_msg}'
        })
        
        raise
    finally:
        db.close()


def bulk_upsert_products(db: Session, products: List[Dict]) -> tuple:
    """Perform bulk upsert using ON CONFLICT with true batching - single INSERT for all rows"""
    if not products:
        return 0, 0
    
    from sqlalchemy.dialects.postgresql import insert
    
    stmt = insert(Product).values(products)
    
    stmt = stmt.on_conflict_do_update(
        index_elements=['sku_lower'],
        set_={
            'sku': stmt.excluded.sku,
            'name': stmt.excluded.name,
            'description': stmt.excluded.description,
            'price': stmt.excluded.price,
            'category': stmt.excluded.category,
            'updated_at': text('NOW()')
        }
    ).returning(text('CASE WHEN xmax = 0 THEN 1 ELSE 0 END AS inserted_flag'))
    
    result = db.execute(stmt)
    rows = result.fetchall()
    
    inserted_count = sum(row[0] for row in rows)
    updated_count = len(rows) - inserted_count
    
    db.commit()
    return inserted_count, updated_count


@celery_app.task(bind=True, name='app.tasks.send_webhooks')
def send_webhooks(self, event_type: str, payload: dict, max_retries=3):
    """Send webhook notifications asynchronously with retry"""
    db = SessionLocal()
    
    try:
        webhooks = db.query(Webhook).filter(
            Webhook.enabled == True,
            Webhook.events.contains(event_type)
        ).all()
        
        for webhook in webhooks:
            try:
                deliver_webhook(webhook.id, webhook.url, event_type, payload)
            except Exception as e:
                if self.request.retries < max_retries:
                    raise self.retry(exc=e, countdown=2 ** self.request.retries)
    finally:
        db.close()


def deliver_webhook(webhook_id: int, url: str, event_type: str, payload: dict):
    """Deliver single webhook with timing"""
    db = SessionLocal()
    
    try:
        start_time = time.time()
        
        response = httpx.post(
            url,
            json={
                'event': event_type,
                'data': payload,
                'timestamp': datetime.utcnow().isoformat()
            },
            timeout=10.0
        )
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
        if webhook:
            webhook.last_status_code = response.status_code
            webhook.last_response_time_ms = elapsed_ms
            db.commit()
        
    except Exception as e:
        webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
        if webhook:
            webhook.last_status_code = 0
            webhook.last_response_time_ms = 0
            db.commit()
        raise
    finally:
        db.close()
