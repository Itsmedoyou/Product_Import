import asyncio
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from .api import imports, products, webhooks
from .db import engine, Base

app = FastAPI(
    title="ProductImportApp",
    description="A scalable CSV product importer with real-time progress tracking",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(imports.router)
app.include_router(products.router)
app.include_router(webhooks.router)


webhook_deliveries = []

@app.get("/healthz")
def health_check():
    """Health check endpoint"""
    return {"status": "ok"}


@app.post("/test-webhook")
async def test_webhook_receiver(payload: dict):
    """Test webhook receiver - logs all webhook deliveries"""
    import datetime
    delivery = {
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "payload": payload
    }
    webhook_deliveries.append(delivery)
    print(f"[WEBHOOK RECEIVED] {delivery}")
    return {"status": "received", "message": "Webhook logged successfully"}


@app.get("/test-webhook/deliveries")
def get_webhook_deliveries():
    """Get all received webhook deliveries"""
    return {"ok": True, "deliveries": webhook_deliveries}


@app.on_event("startup")
def startup_event():
    """Create database tables on startup"""
    Base.metadata.create_all(bind=engine)


FRONTEND_DIST = Path(__file__).parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")
    
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve frontend for all non-API routes"""
        if full_path.startswith("api/"):
            return {"error": "Not found"}
        
        file_path = FRONTEND_DIST / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        
        return FileResponse(FRONTEND_DIST / "index.html")
