web: cd backend && uvicorn app.main:app --host 0.0.0.0 --port 5000
worker: cd backend && celery -A app.celery_app worker --loglevel=info
