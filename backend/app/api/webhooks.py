import time
import httpx
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Webhook
from ..schemas import (
    WebhookCreate, WebhookUpdate, Webhook as WebhookSchema,
    WebhookTestResult
)

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.get("")
def list_webhooks(db: Session = Depends(get_db)):
    """List all webhooks"""
    webhooks = db.query(Webhook).all()
    return {
        "ok": True,
        "data": [WebhookSchema.from_orm(w) for w in webhooks]
    }


@router.post("")
def create_webhook(
    webhook: WebhookCreate,
    db: Session = Depends(get_db)
):
    """Create a new webhook"""
    db_webhook = Webhook(**webhook.dict())
    db.add(db_webhook)
    db.commit()
    db.refresh(db_webhook)
    
    return {
        "ok": True,
        "data": WebhookSchema.from_orm(db_webhook)
    }


@router.get("/{webhook_id}")
def get_webhook(webhook_id: int, db: Session = Depends(get_db)):
    """Get a webhook by ID"""
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    
    return {
        "ok": True,
        "data": WebhookSchema.from_orm(webhook)
    }


@router.put("/{webhook_id}")
def update_webhook(
    webhook_id: int,
    webhook: WebhookUpdate,
    db: Session = Depends(get_db)
):
    """Update a webhook"""
    db_webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not db_webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    
    update_data = webhook.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_webhook, key, value)
    
    db.commit()
    db.refresh(db_webhook)
    
    return {
        "ok": True,
        "data": WebhookSchema.from_orm(db_webhook)
    }


@router.delete("/{webhook_id}", status_code=204)
def delete_webhook(webhook_id: int, db: Session = Depends(get_db)):
    """Delete a webhook"""
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    
    db.delete(webhook)
    db.commit()
    
    return None


@router.post("/{webhook_id}/test")
def test_webhook(webhook_id: int, db: Session = Depends(get_db)):
    """Test a webhook by sending a sample payload"""
    webhook = db.query(Webhook).filter(Webhook.id == webhook_id).first()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")
    
    try:
        start_time = time.time()
        
        response = httpx.post(
            webhook.url,
            json={
                'event': 'webhook.test',
                'data': {
                    'test': True,
                    'webhook_id': webhook_id,
                    'message': 'This is a test webhook delivery'
                },
                'timestamp': datetime.utcnow().isoformat()
            },
            timeout=10.0
        )
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        webhook.last_status_code = response.status_code
        webhook.last_response_time_ms = elapsed_ms
        db.commit()
        
        response_body = response.text[:500]
        
        return {
            "ok": True,
            "data": {
                "status_code": response.status_code,
                "response_body": response_body,
                "response_time_ms": elapsed_ms
            }
        }
    except httpx.TimeoutException:
        webhook.last_status_code = 0
        webhook.last_response_time_ms = 10000
        db.commit()
        
        raise HTTPException(
            status_code=408,
            detail="Webhook request timed out"
        )
    except Exception as e:
        webhook.last_status_code = 0
        webhook.last_response_time_ms = 0
        db.commit()
        
        raise HTTPException(
            status_code=500,
            detail=f"Webhook delivery failed: {str(e)}"
        )
