#!/bin/bash

set -e

echo "Starting ProductImportApp..."

cd backend

echo "Running database migrations..."
alembic upgrade head

echo "Starting FastAPI server..."
uvicorn app.main:app --host 0.0.0.0 --port 5000
