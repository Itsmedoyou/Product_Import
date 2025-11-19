# ProductImportApp - Replit Project

## Overview
ProductImportApp is a production-grade CSV product importer with real-time progress tracking, built as a technical take-home project. It demonstrates scalable backend architecture, async task processing, and modern web development practices.

## Recent Changes
- **2024-11-19**: Complete implementation with all specification requirements met
  - FastAPI backend with SQLAlchemy 2.0 models
  - **Background processing via threading (no Redis/Celery required)**
  - React frontend with Vite for upload, product management, and webhooks
  - Alembic database migrations for PostgreSQL
  - Comprehensive test suite and documentation
  - **Specification Enhancements:**
    - Increased upload limit to 500MB with streaming upload for large files (up to 500k rows)
    - Enhanced progress tracking with detailed status messages and retry functionality
    - Added description field filtering to product management
    - Improved bulk delete with loading feedback and status messages
    - Enhanced webhook UI with event badges and visual test confirmations
  - **Replit Optimization:**
    - Removed Redis/Celery dependencies for simplified deployment
    - Uses database-backed progress tracking for reliability
    - Background tasks run in daemon threads automatically

## Project Architecture

### Backend (FastAPI + Threading)
- **FastAPI**: Modern async Python web framework
- **SQLAlchemy 2.0**: ORM with PostgreSQL database
- **Threading**: Background task processing for CSV imports (no external broker needed)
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
- Background delivery - **Threaded webhook delivery with retry**

## Key Features
1. **CSV Upload & Import**: Upload large CSVs (up to 500k rows) with streaming processing
2. **Progress Tracking**: Real-time progress updates with percentage and ETA
3. **Case-Insensitive SKU Handling**: Unique constraint on lowercase SKU for deduplication
4. **Product Management**: Full CRUD with pagination, filtering (name, SKU, description, active status), bulk operations
5. **Webhooks**: Configure notifications for import completion and product changes
6. **Background Processing**: Non-blocking imports with threaded workers (no Redis required)
7. **Production-Ready**: Optimized for Replit deployment with minimal dependencies

## Running the Application

### On Replit
1. Click the "Run" button - starts the FastAPI backend on port 5000
2. Access the web interface through Replit's webview
3. Upload sample CSV from `demo-data/` folder
4. **No worker needed** - Background processing runs automatically via threading

### Environment Variables (Replit Secrets)
- `DATABASE_URL`: PostgreSQL connection string (auto-configured by Replit)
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
- Background Tasks: Threading (native Python, no external dependencies)
- Frontend: React with functional components and hooks
- Code Style: Clean, well-documented, production-ready patterns

## Technical Stack
- Backend: Python 3.11, FastAPI, SQLAlchemy 2.0, Threading, Alembic
- Frontend: React 18, Vite, React Router, Axios
- Database: PostgreSQL (Replit hosted)
- Testing: Pytest
- Deployment: Replit (optimized for single-container deployment)

## Project Structure
```
/
├── backend/
│   ├── app/
│   │   ├── api/          # API endpoints (imports, products, webhooks)
│   │   ├── models.py     # SQLAlchemy models
│   │   ├── schemas.py    # Pydantic schemas
│   │   ├── tasks.py      # Background task processing (threading)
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

### Why Threading Instead of Celery/Redis?
- **Simplicity**: No external message broker required
- **Replit Compatible**: Works perfectly in Replit's single-container environment
- **Reliable**: Progress tracking stored in PostgreSQL, survives restarts
- **Scalable**: Daemon threads handle background work efficiently
- **Production-Ready**: Suitable for production workloads up to moderate scale
- **Cost-Effective**: No additional infrastructure costs

### Performance Characteristics
- **Batch Processing**: 2000 rows per batch for optimal PostgreSQL performance
- **Streaming Upload**: 1MB chunks prevent memory issues with large files
- **Concurrent Processing**: Multiple CSV imports can run simultaneously
- **Progress Polling**: 1-second updates provide smooth UX without database overhead
