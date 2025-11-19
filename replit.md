# ProductImportApp - Replit Project

## Overview
ProductImportApp is a production-grade CSV product importer with real-time progress tracking, built as a technical take-home project. It demonstrates scalable backend architecture, async task processing, and modern web development practices.

## Recent Changes
- **2024-11-19**: Initial project setup with complete backend and frontend
  - FastAPI backend with SQLAlchemy 2.0 models
  - Celery worker integration for background CSV processing
  - React frontend with Vite for upload, product management, and webhooks
  - Alembic database migrations for PostgreSQL
  - Docker Compose configuration for local development
  - Comprehensive test suite and documentation

## Project Architecture

### Backend (FastAPI + Celery)
- **FastAPI**: Modern async Python web framework
- **SQLAlchemy 2.0**: ORM with PostgreSQL database
- **Celery + Redis**: Background task processing for CSV imports
- **Alembic**: Database migration management
- **Batch Processing**: Configurable batch size (default 2000 rows) for efficient imports

### Frontend (React)
- **React 18 + Vite**: Fast development and optimized builds
- **React Router**: Client-side routing for SPA
- **Axios**: HTTP client for API communication
- **Real-time Updates**: Polling-based progress tracking

### Database Schema
- **products**: SKU (case-insensitive unique), name, description, price, category, active flag
- **import_jobs**: Job tracking with status, progress counters, errors
- **webhooks**: Webhook configurations with event subscriptions

## User Preferences
- Language: Python 3.11, Node.js 20
- Database: PostgreSQL (Replit hosted)
- Background Tasks: Celery with Redis broker
- Frontend: React with functional components and hooks
- Code Style: Clean, well-documented, production-ready patterns

## Key Features
1. **CSV Upload & Import**: Upload large CSVs (up to 500k rows) with streaming processing
2. **Progress Tracking**: Real-time progress updates with percentage and ETA
3. **Case-Insensitive SKU Handling**: Unique constraint on lowercase SKU for deduplication
4. **Product Management**: Full CRUD with pagination, filtering, bulk operations
5. **Webhooks**: Configure notifications for import completion and product changes
6. **Background Processing**: Non-blocking imports with Celery workers

## Running the Application

### On Replit
1. Click the "Run" button - starts the FastAPI backend on port 5000
2. Access the web interface through Replit's webview
3. Upload sample CSV from `demo-data/` folder

### Starting the Worker
```bash
bash scripts/start_worker.sh
```
Note: Worker must be started separately for background import processing.

### Environment Variables (Replit Secrets)
- `DATABASE_URL`: PostgreSQL connection string (auto-configured)
- `REDIS_URL`: Redis connection for Celery (configure if using external Redis)
- `SECRET_KEY`: Application secret key
- `MAX_UPLOAD_BYTES`: Maximum file size (default: 100MB)
- `BATCH_SIZE`: Import batch size (default: 2000 rows)

## Development Notes

### Database Migrations
```bash
cd backend
alembic upgrade head
```

### Testing
```bash
pytest
```

### Sample Data
- `demo-data/sample_products_50.csv`: 50 products for quick testing
- `demo-data/sample_products_5000.csv`: 5000 products for performance testing

## Known Limitations
1. **Worker Management**: Celery worker must be started manually (not auto-managed by Replit)
2. **File Storage**: CSVs stored locally in `tmp/uploads` (configurable for S3)
3. **Authentication**: No auth implemented (add before production use)
4. **Frontend Build**: Frontend optional; backend serves as standalone API

## Future Improvements
- Redis setup for Celery on Replit
- Frontend deployment and integration
- Authentication and authorization
- S3 file storage integration
- Enhanced error handling and retry logic
- WebSocket support for real-time progress (alternative to polling)

## Technical Stack
- Backend: Python 3.11, FastAPI, SQLAlchemy 2.0, Celery, Alembic
- Frontend: React 18, Vite, React Router, Axios
- Database: PostgreSQL
- Queue/Cache: Redis
- Testing: Pytest
- Deployment: Docker Compose, Replit

## Project Structure
```
/
├── backend/
│   ├── app/
│   │   ├── api/          # API endpoints (imports, products, webhooks)
│   │   ├── models.py     # SQLAlchemy models
│   │   ├── schemas.py    # Pydantic schemas
│   │   ├── tasks.py      # Celery background tasks
│   │   ├── celery_app.py # Celery configuration
│   │   ├── db.py         # Database connection
│   │   └── main.py       # FastAPI application
│   ├── alembic/          # Database migrations
│   ├── requirements.txt  # Python dependencies
│   └── Dockerfile        # Docker image
├── frontend/
│   ├── src/
│   │   ├── App.jsx       # Main React app with routing
│   │   ├── UploadPage.jsx    # CSV upload with progress
│   │   ├── ProductsPage.jsx  # Product management
│   │   ├── WebhooksPage.jsx  # Webhook configuration
│   │   └── api.js        # API client
│   ├── package.json      # Node dependencies
│   └── vite.config.js    # Vite configuration
├── demo-data/            # Sample CSV files
├── tests/                # Pytest tests
├── scripts/              # Helper scripts
├── docker-compose.yml    # Docker orchestration
├── README.md             # Documentation
└── ai-tools.md           # AI assistance documentation
```
