import os
import uuid
import threading
from datetime import datetime, timezone
from fastapi import APIRouter, File, UploadFile, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import ImportJob
from ..schemas import ImportJob as ImportJobSchema
from ..tasks import import_csv_task, get_progress

router = APIRouter(prefix="/api/imports", tags=["imports"])

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(500 * 1024 * 1024)))
CHUNK_SIZE = 1024 * 1024


@router.post("")
async def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """Upload CSV file and start import job - supports large files via streaming"""
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    job_id = str(uuid.uuid4())
    upload_dir = "tmp/uploads"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{job_id}.csv")
    
    try:
        total_bytes = 0
        with open(file_path, "wb") as f:
            while chunk := await file.read(CHUNK_SIZE):
                total_bytes += len(chunk)
                if total_bytes > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Max size: {MAX_UPLOAD_BYTES // (1024 * 1024)} MB"
                    )
                f.write(chunk)
        
        job = ImportJob(
            job_id=job_id,
            status="queued",
            file_path=file_path,
            error_message="Import job queued and waiting to start..."
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        
        thread = threading.Thread(
            target=import_csv_task,
            args=(job_id, file_path),
            daemon=True
        )
        thread.start()
        
        return {
            "ok": True,
            "data": {
                "job_id": job_id,
                "status": "queued",
                "message": "Import job queued successfully"
            }
        }
    except HTTPException:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise
    except Exception as e:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{job_id}")
def get_import_job(job_id: str, db: Session = Depends(get_db)):
    """Get import job details"""
    job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {"ok": True, "data": ImportJobSchema.from_orm(job)}


@router.get("/{job_id}/progress")
def get_import_progress(job_id: str, db: Session = Depends(get_db)):
    """Get current import progress (polling endpoint)"""
    job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    progress_data = get_progress(job_id)
    
    if not progress_data:
        progress_data = {
            'processed': job.processed_rows or 0,
            'total': job.total_rows,
            'inserted': job.inserted or 0,
            'updated': job.updated or 0,
            'errors': job.errors or 0,
            'status': job.status,
            'message': job.error_message or ''
        }
    
    eta_seconds = None
    if progress_data.get('total') and progress_data.get('processed') and job.status == 'processing':
        remaining = progress_data['total'] - progress_data['processed']
        if remaining > 0 and progress_data['processed'] > 0:
            elapsed_seconds = (datetime.now(timezone.utc) - job.updated_at).total_seconds()
            if elapsed_seconds > 0:
                rate = progress_data['processed'] / elapsed_seconds
                if rate > 0:
                    eta_seconds = remaining / rate
    
    return {
        "ok": True,
        "data": {
            "job_id": job_id,
            "status": progress_data.get('status', 'unknown'),
            "processed": progress_data.get('processed', 0),
            "total": progress_data.get('total'),
            "inserted": progress_data.get('inserted', 0),
            "updated": progress_data.get('updated', 0),
            "errors": progress_data.get('errors', 0),
            "message": progress_data.get('message', ''),
            "eta_seconds": eta_seconds
        }
    }


@router.get("")
def list_import_jobs(db: Session = Depends(get_db)):
    """List all import jobs"""
    jobs = db.query(ImportJob).order_by(ImportJob.created_at.desc()).limit(100).all()
    return {
        "ok": True,
        "data": [ImportJobSchema.from_orm(job) for job in jobs]
    }
