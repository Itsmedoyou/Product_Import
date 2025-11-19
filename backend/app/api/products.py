from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from typing import Optional
import threading
from ..db import get_db
from ..models import Product
from ..schemas import (
    ProductCreate, ProductUpdate, Product as ProductSchema,
    ProductList, BulkDeleteRequest
)
from ..tasks import send_webhooks_task

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=ProductList)
def list_products(
    q: Optional[str] = None,
    sku: Optional[str] = None,
    description: Optional[str] = None,
    active: Optional[bool] = None,
    page: int = Query(1, ge=1),
    size: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """List products with pagination and filtering"""
    query = db.query(Product)
    
    if q:
        search = f"%{q}%"
        query = query.filter(
            or_(
                Product.name.ilike(search),
                Product.description.ilike(search)
            )
        )
    
    if sku:
        query = query.filter(Product.sku_lower == sku.lower())
    
    if description:
        search = f"%{description}%"
        query = query.filter(Product.description.ilike(search))
    
    if active is not None:
        query = query.filter(Product.active == active)
    
    total = query.count()
    
    query = query.order_by(Product.created_at.desc())
    
    offset = (page - 1) * size
    items = query.offset(offset).limit(size).all()
    
    pages = (total + size - 1) // size
    
    return ProductList(
        items=[ProductSchema.from_orm(item) for item in items],
        total=total,
        page=page,
        size=size,
        pages=pages
    )


@router.post("")
def create_product(
    product: ProductCreate,
    db: Session = Depends(get_db)
):
    """Create a new product"""
    existing = db.query(Product).filter(
        Product.sku_lower == product.sku.lower()
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Product with this SKU already exists"
        )
    
    db_product = Product(
        **product.dict(),
        sku_lower=product.sku.lower()
    )
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    
    threading.Thread(target=send_webhooks_task, args=('product.created', {
        'product_id': db_product.id,
        'sku': db_product.sku
    }), daemon=True).start()
    
    return {
        "ok": True,
        "data": ProductSchema.from_orm(db_product)
    }


@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    """Get a product by ID"""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    return {
        "ok": True,
        "data": ProductSchema.from_orm(product)
    }


@router.put("/{product_id}")
def update_product(
    product_id: int,
    product: ProductUpdate,
    db: Session = Depends(get_db)
):
    """Update a product"""
    db_product = db.query(Product).filter(Product.id == product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = product.dict(exclude_unset=True)
    
    if 'sku' in update_data:
        update_data['sku_lower'] = update_data['sku'].lower()
        
        existing = db.query(Product).filter(
            Product.sku_lower == update_data['sku_lower'],
            Product.id != product_id
        ).first()
        
        if existing:
            raise HTTPException(
                status_code=400,
                detail="Product with this SKU already exists"
            )
    
    for key, value in update_data.items():
        setattr(db_product, key, value)
    
    db.commit()
    db.refresh(db_product)
    
    threading.Thread(target=send_webhooks_task, args=('product.updated', {
        'product_id': db_product.id,
        'sku': db_product.sku
    }), daemon=True).start()
    
    return {
        "ok": True,
        "data": ProductSchema.from_orm(db_product)
    }


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    """Delete a product"""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    db.delete(product)
    db.commit()
    
    return None


@router.post("/bulk-delete")
def bulk_delete_products(
    request: BulkDeleteRequest,
    db: Session = Depends(get_db)
):
    """Delete all products with confirmation"""
    if request.confirmation != "DELETE ALL":
        raise HTTPException(
            status_code=400,
            detail="Invalid confirmation. Please type 'DELETE ALL' to confirm."
        )
    
    count = db.query(Product).count()
    db.query(Product).delete()
    db.commit()
    
    return {
        "ok": True,
        "data": {
            "message": f"Deleted {count} products",
            "count": count
        }
    }
