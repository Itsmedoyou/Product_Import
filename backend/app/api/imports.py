import os
import uuid
import asyncio
import time
import json
from fastapi import APIRouter, File, UploadFile, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import ImportJob
from ..schemas import ImportJob as ImportJobSchema, ImportProgress
from ..tasks import import_csv, get_progress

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
            file_path=file_path
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        
        import_csv.delay(job_id, file_path)
        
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
            'processed': job.processed_rows,
            'total': job.total_rows,
            'inserted': job.inserted,
            'updated': job.updated,
            'errors': job.errors,
            'status': job.status,
            'message': job.error_message if job.error_message else ''
        }
    
    eta_seconds = None
    if progress_data.get('total') and progress_data.get('processed'):
        remaining = progress_data['total'] - progress_data['processed']
        if remaining > 0 and progress_data['processed'] > 0:
            rate = progress_data['processed'] / 10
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


@router.get("/{job_id}/stream")
async def stream_import_progress(job_id: str, db: Session = Depends(get_db)):
    """Stream import progress via Server-Sent Events"""
    job = db.query(ImportJob).filter(ImportJob.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    async def event_generator():
        last_status = None
        
        while True:
            progress_data = get_progress(job_id)
            
            if not progress_data:
                db.refresh(job)
                progress_data = {
                    'processed': job.processed_rows,
                    'total': job.total_rows,
                    'inserted': job.inserted,
                    'updated': job.updated,
                    'errors': job.errors,
                    'status': job.status,
                    'message': job.error_message if job.error_message else ''
                }
            
            current_status = progress_data.get('status', 'unknown')
            
            eta_seconds = None
            if progress_data.get('total') and progress_data.get('processed'):
                remaining = progress_data['total'] - progress_data['processed']
                if remaining > 0 and progress_data['processed'] > 0:
                    rate = progress_data['processed'] / 10
                    if rate > 0:
                        eta_seconds = remaining / rate
            
            data = {
                "job_id": job_id,
                "status": current_status,
                "processed": progress_data.get('processed', 0),
                "total": progress_data.get('total'),
                "inserted": progress_data.get('inserted', 0),
                "updated": progress_data.get('updated', 0),
                "errors": progress_data.get('errors', 0),
                "message": progress_data.get('message', ''),
                "eta_seconds": eta_seconds
            }
            
            yield f"data: {json.dumps(data)}\n\n"
            
            if current_status in ['complete', 'failed']:
                break
            
            await asyncio.sleep(1)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
