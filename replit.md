# ProductImportApp - Replit Project

## Overview
ProductImportApp is a production-grade CSV product importer with real-time progress tracking, built as a technical take-home project. It demonstrates scalable backend architecture, async task processing, and modern web development practices.

## Recent Changes
- **2024-11-19**: Migrated to Celery + Redis architecture per user specification
  - FastAPI backend with SQLAlchemy 2.0 models
  - **Background processing via Celery 5.3.4 + Redis 7.2.10**
  - React frontend with Vite for upload, product management, and webhooks
  - Alembic database migrations for PostgreSQL
  - Comprehensive test suite and documentation
  - **Specification Enhancements:**
    - Increased upload limit to 500MB with streaming upload for large files (up to 500k rows)
    - Enhanced progress tracking with detailed status messages and retry functionality
    - Added description field filtering to product management
    - Improved bulk delete with loading feedback and status messages
    - Enhanced webhook UI with event badges and visual test confirmations
  - **Architecture Migration:**
    - Upgraded from threading to Celery + Redis for true async task processing
    - Redis broker for task queue and result backend
    - Dedicated Celery worker workflow for background processing
    - Database-backed progress tracking for reliability

## Project Architecture

### Backend (FastAPI + Celery + Redis)
- **FastAPI**: Modern async Python web framework
- **SQLAlchemy 2.0**: ORM with PostgreSQL database
- **Celery 5.3.4**: Distributed task queue for background processing
- **Redis 7.2.10**: Message broker and result backend for Celery
- **Alembic**: Database migration management
- **Batch Processing**: Configurable batch size (default 2000 rows) with true batch upsert operations
- **Streaming Upload**: Chunked file upload (1MB chunks) to handle large files efficiently
- **Database Progress Tracking**: Job status stored in PostgreSQL for reliability

### Frontend (React)
- **React 18 + Vite**: Fast development and optimized builds
- **React Router**: Client-side routing for SPA
- **Axios**: HTTP client for API communication
- **Real-time Updates**: Polling-based progress tracking with visual indicators

### Database Schema
- **products**: SKU (case-insensitive unique), name, description, price, category, active flag
- **import_jobs**: Job tracking with status, progress counters, errors, progress messages
- **webhooks**: Webhook configurations with event subscriptions and enable/disable status

## Specification Compliance

### ✅ STORY 1 — File Upload via UI
- Upload large CSV files (up to 500,000 products) - **500MB limit with streaming**
- Clear and intuitive file upload component - **Single file input with drag-and-drop**
- Real-time progress indicator - **Progress bar with percentage**
- Duplicate handling via case-insensitive SKU - **Automatic upsert on sku_lower**
- Unique SKU constraint - **Database-level unique index**
- Active/inactive product support - **Boolean active field with UI toggle**
- Optimized for large files - **Streaming upload + batch processing**

### ✅ STORY 1A — Upload Progress Visibility
- Real-time progress in UI - **1-second polling**
- Dynamic updates during processing - **Live progress bar and percentage**
- Visual cues - **Status messages: "Queued", "Processing", "Complete", "Failed"**
- Error handling with retry - **Clear error messages + Retry button**
- Smooth, interactive experience - **Color-coded status, ETA calculation**

### ✅ STORY 2 — Product Management UI
- View, create, update, delete products - **Full CRUD operations**
- Filtering capabilities - **SKU, name, description, active status**
- Paginated lists - **25 items per page with navigation**
- Inline editing - **Click Edit to modify in form**
- Deletion with confirmation - **Confirmation dialog required**
- Clean, minimalist design - **Simple table layout with clear controls**

### ✅ STORY 3 — Bulk Delete from UI
- Delete all products from UI - **"Bulk Delete All" button**
- Confirmation dialog - **Type "DELETE ALL" to confirm**
- Success/failure notifications - **Visual feedback with messages**
- Visual feedback during processing - **"Deleting X products..." with spinner**

### ✅ STORY 4 — Webhook Configuration via UI
- Configure multiple webhooks - **Full webhook management interface**
- Add, edit, test, delete webhooks - **All CRUD operations supported**
- Display URL, event types, status - **Event types shown as badges**
- Enable/disable toggle - **Checkbox in form, visual indicator in table**
- Visual test confirmation - **Success/failure indicators with color coding**
- Background delivery - **Celery-based webhook delivery with retry**

## Key Features
1. **CSV Upload & Import**: Upload large CSVs (up to 500k rows) with streaming processing
2. **Progress Tracking**: Real-time progress updates with percentage and ETA
3. **Case-Insensitive SKU Handling**: Unique constraint on lowercase SKU for deduplication
4. **Product Management**: Full CRUD with pagination, filtering (name, SKU, description, active status), bulk operations
5. **Webhooks**: Configure notifications for import completion and product changes
6. **Background Processing**: Asynchronous task processing with Celery + Redis
7. **Production-Ready**: Scalable architecture with distributed task queue

## Running the Application

### On Replit
1. Three workflows run automatically:
   - **Redis Server**: Message broker on port 6379
   - **Celery Worker**: Background task processor
   - **Start application**: FastAPI backend on port 5000
2. Access the web interface through Replit's webview
3. Upload sample CSV from `demo-data/` folder
4. Monitor task execution in Celery Worker logs

### Environment Variables (Replit Secrets)
- `DATABASE_URL`: PostgreSQL connection string (auto-configured by Replit)
- `REDIS_URL`: Redis connection string (default: redis://localhost:6379/0)
- `SECRET_KEY`: Application secret key
- `MAX_UPLOAD_BYTES`: Maximum file size (default: 500MB)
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

## User Preferences
- Language: Python 3.11, Node.js 20
- Database: PostgreSQL (Replit hosted)
- Background Tasks: Celery + Redis (asynchronous task queue)
- Frontend: React with functional components and hooks
- Code Style: Clean, well-documented, production-ready patterns

## Technical Stack
- Backend: Python 3.11, FastAPI, SQLAlchemy 2.0, Celery 5.3.4, Redis 7.2.10, Alembic
- Frontend: React 18, Vite, React Router, Axios
- Database: PostgreSQL (Replit hosted)
- Message Broker: Redis
- Task Queue: Celery
- Testing: Pytest
- Deployment: Replit (optimized for multi-workflow deployment)

## Project Structure
```
/
├── backend/
│   ├── app/
│   │   ├── api/          # API endpoints (imports, products, webhooks)
│   │   ├── models.py     # SQLAlchemy models
│   │   ├── schemas.py    # Pydantic schemas
│   │   ├── tasks.py      # Celery task definitions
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
│   ├── dist/             # Built frontend (served by FastAPI)
│   ├── package.json      # Node dependencies
│   └── vite.config.js    # Vite configuration
├── demo-data/            # Sample CSV files
├── tests/                # Pytest tests
├── scripts/              # Helper scripts
├── docker-compose.yml    # Docker orchestration (optional)
├── README.md             # Documentation
└── ai-tools.md           # AI assistance documentation
```

## Key Design Decisions

### Why Celery + Redis?
- **Scalability**: Distributed task queue supports horizontal scaling
- **Reliability**: Task persistence with Redis backend ensures no lost jobs
- **Production-Ready**: Industry-standard async task processing
- **Monitoring**: Built-in Celery monitoring and task tracking
- **Retry Logic**: Automatic retry and error handling capabilities
- **Separation of Concerns**: Task processing decoupled from web requests

### Performance Characteristics
- **Batch Processing**: 2000 rows per batch for optimal PostgreSQL performance
- **Streaming Upload**: 1MB chunks prevent memory issues with large files
- **Concurrent Processing**: Multiple CSV imports can run simultaneously
- **Progress Polling**: 1-second updates provide smooth UX without database overhead
