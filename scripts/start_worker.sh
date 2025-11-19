#!/bin/bash

set -e

echo "Starting Celery worker..."

cd backend

celery -A app.celery_app worker --loglevel=info
