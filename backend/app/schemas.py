from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime
from decimal import Decimal


class ProductBase(BaseModel):
    sku: str
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[Decimal] = None
    category: Optional[str] = None
    active: bool = True


class ProductCreate(ProductBase):
    pass


class ProductUpdate(ProductBase):
    sku: Optional[str] = None
    active: Optional[bool] = None


class Product(ProductBase):
    id: int
    sku_lower: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProductList(BaseModel):
    items: List[Product]
    total: int
    page: int
    size: int
    pages: int


class ImportJobCreate(BaseModel):
    file_path: str


class ImportJob(BaseModel):
    id: int
    job_id: str
    status: str
    file_path: Optional[str] = None
    total_rows: Optional[int] = None
    processed_rows: int = 0
    inserted: int = 0
    updated: int = 0
    errors: int = 0
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ImportProgress(BaseModel):
    job_id: str
    status: str
    processed: int
    total: Optional[int] = None
    inserted: int = 0
    updated: int = 0
    errors: int = 0
    message: Optional[str] = None
    eta_seconds: Optional[float] = None


class WebhookBase(BaseModel):
    url: str
    events: str
    enabled: bool = True

    @validator('url')
    def validate_url(cls, v):
        if not v.startswith(('http://', 'https://')):
            raise ValueError('URL must start with http:// or https://')
        return v


class WebhookCreate(WebhookBase):
    pass


class WebhookUpdate(BaseModel):
    url: Optional[str] = None
    events: Optional[str] = None
    enabled: Optional[bool] = None

    @validator('url')
    def validate_url(cls, v):
        if v and not v.startswith(('http://', 'https://')):
            raise ValueError('URL must start with http:// or https://')
        return v


class Webhook(WebhookBase):
    id: int
    last_status_code: Optional[int] = None
    last_response_time_ms: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class WebhookTestResult(BaseModel):
    status_code: int
    response_body: str
    response_time_ms: int


class BulkDeleteRequest(BaseModel):
    confirmation: str


class StandardResponse(BaseModel):
    ok: bool
    data: Optional[dict] = None
    error: Optional[str] = None
