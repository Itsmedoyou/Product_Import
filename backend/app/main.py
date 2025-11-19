import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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


@app.get("/healthz")
def health_check():
    """Health check endpoint"""
    return {"status": "ok"}


@app.on_event("startup")
def startup_event():
    """Create database tables on startup"""
    Base.metadata.create_all(bind=engine)
