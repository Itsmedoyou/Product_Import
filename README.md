# ProductImportApp

A production-grade, scalable CSV product importer with real-time progress tracking, product management, and webhook notifications.

## 🚀 Features

- **CSV Upload & Import**: Upload large CSV files (up to 500,000 rows) with products and import them into PostgreSQL
- **Real-Time Progress Tracking**: Monitor import progress with live updates, percentage complete, and ETA
- **Case-Insensitive SKU Handling**: Duplicate detection and merging based on case-insensitive SKU matching
- **Product Management**: Full CRUD operations with pagination, filtering, and bulk operations
- **Webhook Notifications**: Configure webhooks to receive notifications on import completion and product changes
- **Background Processing**: Celery-based asynchronous task processing with Redis
- **Batch Processing**: Efficient batch upsert operations for optimal performance
- **Test Coverage**: Comprehensive pytest tests for import logic and SKU handling

## 📋 Table of Contents

- [Live Demo](#live-demo)
- [Quick Start](#quick-start)
- [API Documentation](#api-documentation)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [Performance Notes](#performance-notes)
- [Testing](#testing)
- [Deployment](#deployment)
- [Environment Variables](#environment-variables)
- [Known Limitations](#known-limitations)
- [AI Tools Used](#ai-tools-used)

## 🌐 Live Demo

The application is deployed on Replit and accessible at the web preview URL provided in the Replit interface.

To access the live demo:
1. Click the "Run" button in Replit
2. The web preview will open automatically
3. Navigate between Upload, Products, and Webhooks pages

## ⚡ Quick Start

### Running on Replit

1. **Click the Run button** - The application will start automatically
2. **Access the web interface** - Use the Replit webview
3. **Upload a sample CSV** - Try `demo-data/sample_products_50.csv` for a quick test

### Running Locally with Docker Compose

```bash
docker-compose up --build
```

This starts:
- PostgreSQL database on port 5432
- Redis on port 6379
- FastAPI backend on port 8000
- Celery worker for background tasks

Access the app at: http://localhost:8000

### Running Locally (Manual Setup)

**Prerequisites:**
- Python 3.11+
- Node.js 20+
- PostgreSQL
- Redis

**Backend Setup:**
```bash
cd backend
pip install -r requirements.txt

export DATABASE_URL="postgresql://user:pass@localhost:5432/productimport"
export REDIS_URL="redis://localhost:6379/0"

alembic upgrade head

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Start Celery Worker (in separate terminal):**
```bash
cd backend
export DATABASE_URL="postgresql://user:pass@localhost:5432/productimport"
export REDIS_URL="redis://localhost:6379/0"

celery -A app.celery_app worker --loglevel=info
```

**Frontend Setup (Optional):**
```bash
cd frontend
npm install
npm run dev
```

## 📚 API Documentation

The API is fully documented with OpenAPI/Swagger:

**Access at**: `/docs` (e.g., http://localhost:8000/docs)

### Key Endpoints

#### Import Operations
- `POST /api/imports` - Upload CSV file and start import job
- `GET /api/imports/{job_id}` - Get import job details
- `GET /api/imports/{job_id}/progress` - Poll import progress
- `GET /api/imports/{job_id}/stream` - Stream progress via Server-Sent Events (SSE)

#### Product Management
- `GET /api/products` - List products (with pagination, filtering, search)
- `POST /api/products` - Create product
- `GET /api/products/{id}` - Get product by ID
- `PUT /api/products/{id}` - Update product
- `DELETE /api/products/{id}` - Delete product
- `POST /api/products/bulk-delete` - Delete all products (requires confirmation)

#### Webhook Management
- `GET /api/webhooks` - List webhooks
- `POST /api/webhooks` - Create webhook
- `PUT /api/webhooks/{id}` - Update webhook
- `DELETE /api/webhooks/{id}` - Delete webhook
- `POST /api/webhooks/{id}/test` - Test webhook delivery

#### Health Check
- `GET /healthz` - Health check endpoint

## 🏗️ Architecture

### Tech Stack

**Backend:**
- FastAPI (ASGI web framework)
- SQLAlchemy 2.0 (ORM)
- Alembic (database migrations)
- Celery (background task processing)
- Redis (message broker & result backend)
- PostgreSQL (database)
- Pydantic (data validation)

**Frontend:**
- React 18
- Vite (build tool)
- React Router (routing)
- Axios (HTTP client)

### How It Works

1. **Upload Flow**:
   - User uploads CSV file via web interface
   - Backend validates file and saves to disk
   - Creates `ImportJob` record with status "queued"
   - Enqueues Celery task immediately
   - Returns job ID to frontend

2. **Background Processing**:
   - Celery worker picks up task
   - Parses CSV in streaming mode (no full file in memory)
   - Processes rows in batches (default: 2000 rows)
   - Performs bulk upsert using `ON CONFLICT` clause
   - Updates progress in Redis after each batch
   - Triggers webhooks on completion

3. **Progress Tracking**:
   - Frontend polls `/api/imports/{job_id}/progress` every 1-2 seconds
   - Alternative: SSE endpoint `/api/imports/{job_id}/stream` for real-time push
   - Displays progress bar, row counts, ETA
   - Shows completion status and error messages

4. **Duplicate Handling**:
   - SKU is the unique identifier
   - `sku_lower` column stores lowercase version
   - Unique index enforces constraint at database level
   - `ON CONFLICT (sku_lower) DO UPDATE` handles upserts
   - Re-uploading same file updates existing products

## 🗄️ Database Schema

### Products Table
```sql
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    sku VARCHAR(255) NOT NULL,
    sku_lower VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(500),
    description TEXT,
    price NUMERIC(10, 2),
    category VARCHAR(255),
    active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_sku_lower ON products(sku_lower);
```

**Key Points:**
- `sku_lower` is automatically derived from `sku` (lowercased)
- Unique constraint on `sku_lower` enforces case-insensitive uniqueness
- `active` flag allows soft enable/disable without deletion

### Import Jobs Table
```sql
CREATE TABLE import_jobs (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(36) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'queued' NOT NULL,
    file_path VARCHAR(500),
    total_rows INTEGER,
    processed_rows INTEGER DEFAULT 0,
    inserted INTEGER DEFAULT 0,
    updated INTEGER DEFAULT 0,
    errors INTEGER DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Status Values:**
- `queued` - Job created, waiting for worker
- `processing` - Currently importing
- `complete` - Successfully completed
- `failed` - Error occurred

### Webhooks Table
```sql
CREATE TABLE webhooks (
    id SERIAL PRIMARY KEY,
    url VARCHAR(1000) NOT NULL,
    events VARCHAR(500) NOT NULL,
    enabled BOOLEAN DEFAULT TRUE NOT NULL,
    last_status_code INTEGER,
    last_response_time_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## ⚡ Performance Notes

### Why Streaming + Batch Upsert?

**Streaming CSV Parsing:**
- Avoids loading entire file into memory
- Critical for large files (500k+ rows)
- Uses Python's `csv.DictReader` for efficient row-by-row processing

**Batch Upsert:**
- Groups 2000 rows (configurable via `BATCH_SIZE`) before database operation
- Uses PostgreSQL's `ON CONFLICT` clause for atomic upsert
- Significantly faster than individual INSERT/UPDATE operations
- Reduces database round trips

**Case-Insensitive SKU Handling:**
- `sku_lower` column with unique index
- Database-level constraint prevents duplicates
- No application-level deduplication needed
- `ON CONFLICT (sku_lower) DO UPDATE` handles matching

### Scaling to > 1M Rows

**Current Architecture (up to 500k rows):**
- Single Celery worker
- Batch size: 2000 rows
- Streaming CSV parser
- ON CONFLICT upsert

**For > 1M Rows:**

1. **COPY with Temp Table**:
   ```sql
   COPY temp_products FROM 'file.csv';
   INSERT INTO products SELECT * FROM temp_products ON CONFLICT ...;
   ```
   - Fastest bulk insert method in PostgreSQL
   - 10-100x faster than individual inserts

2. **Parallel Workers**:
   - Split CSV into chunks
   - Process chunks in parallel with multiple Celery workers
   - Use file byte offsets to avoid loading entire file

3. **Partitioning**:
   - Partition `products` table by category or date
   - Improves query performance
   - Enables parallel INSERT operations

4. **Database Tuning**:
   - Increase `shared_buffers`
   - Disable indexes during bulk load, rebuild after
   - Use `UNLOGGED` tables for intermediate processing

### Batch Size Tuning

The `BATCH_SIZE` environment variable controls rows per batch:

- **Smaller batches (500-1000)**: Lower memory, more frequent progress updates
- **Larger batches (5000-10000)**: Better performance, less frequent updates
- **Default (2000)**: Balanced for most use cases

## 🧪 Testing

Run the test suite:

```bash
pytest
```

Run with coverage:
```bash
pytest --cov=backend/app tests/
```

**Test Coverage:**
- Bulk upsert insertion of new products
- Bulk upsert updates of existing products
- Case-insensitive SKU matching
- Mixed insert/update operations

**Sample Data:**
- `demo-data/sample_products_50.csv` - 50 products for quick testing
- `demo-data/sample_products_5000.csv` - 5000 products for performance testing

## 🚀 Deployment

### Replit Deployment

1. **Set Environment Variables** in Replit Secrets:
   ```
   DATABASE_URL=<your_postgres_url>
   REDIS_URL=<your_redis_url>
   SECRET_KEY=<random_secret>
   MAX_UPLOAD_BYTES=104857600
   BATCH_SIZE=2000
   ```

2. **Run Migrations**:
   ```bash
   cd backend && alembic upgrade head
   ```

3. **Start the Application**:
   - Click "Run" button
   - The workflow automatically starts the FastAPI server

4. **Start Worker (Separate Process)**:
   ```bash
   bash scripts/start_worker.sh
   ```

### Docker Deployment

```bash
docker-compose up --build
```

Access at: http://localhost:8000

## 🔧 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379/0` |
| `SECRET_KEY` | Secret key for sessions | Required in production |
| `MAX_UPLOAD_BYTES` | Maximum upload file size | `104857600` (100 MB) |
| `BATCH_SIZE` | Rows per batch for import | `2000` |

## 🐛 Known Limitations

1. **Frontend Build**: Frontend is currently optional; backend serves as standalone API
2. **Worker Management**: Celery worker must be started separately (not managed by Replit automatically)
3. **File Storage**: Uploaded CSVs stored locally in `tmp/uploads` (can be configured for S3)
4. **Rate Limiting**: Webhook test endpoint has basic rate limiting to prevent abuse
5. **Authentication**: No authentication/authorization implemented (add before production use)
6. **Progress Accuracy**: ETA calculation is a simple estimate based on processing rate

## 🤖 AI Tools Used

This project was developed with assistance from AI tools. See [ai-tools.md](ai-tools.md) for details on:
- Tools used (e.g., Replit Agent, Claude, ChatGPT)
- Example prompts
- How AI assisted in development

## 📝 License

This project is a take-home assignment demonstration and is not licensed for production use.

## 🤝 Contributing

This is a demonstration project for a take-home assignment. Contributions are not accepted.

---

**Note**: This is a demonstration project built for a technical assessment. It showcases production-ready patterns but should not be deployed to production without additional security hardening, authentication, and infrastructure setup.
