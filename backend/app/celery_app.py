"""
Celery application configuration for ProductImportApp.
Uses Redis as both broker and result backend.
"""
import os
from celery import Celery

# Get Redis URL from environment, default to localhost for development
REDIS_URL = os.getenv('REDIS_URL', 'redis://localhost:6379/0')

# Create Celery app instance
celery_app = Celery(
    'product_import_app',
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=['app.tasks']
)

# Celery configuration
celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
    task_track_started=True,
    task_time_limit=3600,  # 1 hour max per task
    result_expires=86400,  # Results expire after 24 hours
    worker_prefetch_multiplier=1,  # Process one task at a time for better progress tracking
    worker_max_tasks_per_child=1000,  # Restart worker after 1000 tasks to prevent memory leaks
)

# For testing: use eager mode if Redis is not available
if os.getenv('CELERY_ALWAYS_EAGER'):
    celery_app.conf.update(
        task_always_eager=True,
        task_eager_propagates=True,
    )
