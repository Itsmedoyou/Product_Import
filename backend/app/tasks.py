import csv
import os
import time
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import List, Dict
import httpx
from sqlalchemy import text
from sqlalchemy.orm import Session
from .db import SessionLocal
from .models import Product, ImportJob, Webhook
from .celery_app import celery_app

BATCH_SIZE = int(os.getenv("BATCH_SIZE", "2000"))


def get_progress(job_id: str) -> dict:
    """Get import progress from database"""
    db = SessionLocal()
    try:
        job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
        if not job:
            return {}
        return {
            'processed': job.processed_rows or 0,
            'total': job.total_rows,
            'inserted': job.inserted or 0,
            'updated': job.updated or 0,
            'errors': job.errors or 0,
            'status': job.status,
            'message': job.error_message or '',
        }
    finally:
        db.close()


@celery_app.task(bind=True, name='app.tasks.import_csv_task')
def import_csv_task(self, job_id: str, file_path: str):
    """Import CSV file with streaming and batch upsert - runs in Celery worker"""
    db = SessionLocal()
    start_time = time.time()
    
    try:
        job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
        if not job:
            raise ValueError(f"Job {job_id} not found")
        
        job.status = "processing"
        job.error_message = "Counting rows in CSV file..."
        db.commit()
        
        total_rows = 0
        with open(file_path, 'r', encoding='utf-8') as csvfile:
            reader = csv.DictReader(csvfile)
            for _ in reader:
                total_rows += 1
        
        job.total_rows = total_rows
        job.error_message = f"Found {total_rows} rows. Starting import..."
        db.commit()
        
        total_processed = 0
        total_inserted = 0
        total_updated = 0
        total_errors = 0
        batch = []
        
        with open(file_path, 'r', encoding='utf-8') as csvfile:
            reader = csv.DictReader(csvfile)
            
            for row_num, row in enumerate(reader, start=1):
                
                if 'sku' not in row or not row['sku']:
                    total_errors += 1
                    continue
                
                try:
                    price_str = row.get('price', '').strip() if row.get('price') else ''
                    price_value = None
                    if price_str:
                        price_str = price_str.replace('$', '').replace(',', '').strip()
                        if price_str:
                            price_value = Decimal(price_str)
                    
                    product_data = {
                        'sku': row['sku'].strip(),
                        'sku_lower': row['sku'].strip().lower(),
                        'name': row.get('name', '').strip() if row.get('name') else None,
                        'description': row.get('description', '').strip() if row.get('description') else None,
                        'price': price_value,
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
                    
                    job.processed_rows = total_processed
                    job.inserted = total_inserted
                    job.updated = total_updated
                    job.errors = total_errors
                    percent = (total_processed / total_rows * 100) if total_rows > 0 else 0
                    job.error_message = f'Processing... {total_processed:,} / {total_rows:,} rows ({percent:.1f}%)'
                    db.commit()
        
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
        job.error_message = f'Import complete! {total_inserted} inserted, {total_updated} updated in {elapsed_time:.2f}s'
        db.commit()
        
        send_webhooks_task.delay('import.complete', {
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
            job.error_message = f'Import failed: {error_msg}'
            db.commit()
        
    finally:
        db.close()
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except:
                pass


def bulk_upsert_products(db: Session, products: List[Dict]) -> tuple:
    """Perform bulk upsert using ON CONFLICT with true batching - single INSERT for all rows"""
    if not products:
        return 0, 0
    
    dedup_dict = {}
    for product in products:
        sku_lower = product['sku_lower']
        dedup_dict[sku_lower] = product
    
    deduped_products = list(dedup_dict.values())
    
    from sqlalchemy.dialects.postgresql import insert
    
    stmt = insert(Product).values(deduped_products)
    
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


@celery_app.task(name='app.tasks.send_webhooks_task')
def send_webhooks_task(event_type: str, payload: dict):
    """Send webhook notifications in Celery worker"""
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
                pass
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
    finally:
        db.close()
