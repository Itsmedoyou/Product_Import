import os
import sys
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app.db import Base
from app.models import Product, ImportJob
from app.tasks import bulk_upsert_products


@pytest.fixture
def test_db():
    """Create a test database"""
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_bulk_upsert_inserts_new_products(test_db):
    """Test that bulk upsert inserts new products"""
    products_data = [
        {
            'sku': 'TEST-001',
            'sku_lower': 'test-001',
            'name': 'Test Product 1',
            'description': 'Description 1',
            'price': 10.00,
            'category': 'Test',
            'active': True
        },
        {
            'sku': 'TEST-002',
            'sku_lower': 'test-002',
            'name': 'Test Product 2',
            'description': 'Description 2',
            'price': 20.00,
            'category': 'Test',
            'active': True
        }
    ]
    
    inserted, updated = bulk_upsert_products(test_db, products_data)
    
    assert inserted == 2
    assert updated == 0
    
    products = test_db.query(Product).all()
    assert len(products) == 2


def test_bulk_upsert_updates_existing_products(test_db):
    """Test that bulk upsert updates existing products"""
    product1 = Product(
        sku='TEST-001',
        sku_lower='test-001',
        name='Original Name',
        price=10.00,
        active=True
    )
    test_db.add(product1)
    test_db.commit()
    
    products_data = [
        {
            'sku': 'TEST-001',
            'sku_lower': 'test-001',
            'name': 'Updated Name',
            'description': 'Updated Description',
            'price': 15.00,
            'category': 'Test',
            'active': True
        }
    ]
    
    inserted, updated = bulk_upsert_products(test_db, products_data)
    
    assert inserted == 0
    assert updated == 1
    
    product = test_db.query(Product).filter(Product.sku_lower == 'test-001').first()
    assert product.name == 'Updated Name'
    assert float(product.price) == 15.00


def test_sku_case_insensitive(test_db):
    """Test that SKU matching is case-insensitive"""
    product1 = Product(
        sku='TEST-001',
        sku_lower='test-001',
        name='Original Product',
        price=10.00,
        active=True
    )
    test_db.add(product1)
    test_db.commit()
    
    products_data = [
        {
            'sku': 'test-001',
            'sku_lower': 'test-001',
            'name': 'Updated Product',
            'price': 20.00,
            'category': 'Test',
            'active': True
        }
    ]
    
    inserted, updated = bulk_upsert_products(test_db, products_data)
    
    assert inserted == 0
    assert updated == 1
    
    products = test_db.query(Product).all()
    assert len(products) == 1
    assert products[0].name == 'Updated Product'


def test_mixed_insert_and_update(test_db):
    """Test bulk upsert with both new and existing products"""
    product1 = Product(
        sku='EXISTING-001',
        sku_lower='existing-001',
        name='Existing Product',
        price=10.00,
        active=True
    )
    test_db.add(product1)
    test_db.commit()
    
    products_data = [
        {
            'sku': 'EXISTING-001',
            'sku_lower': 'existing-001',
            'name': 'Updated Existing',
            'price': 15.00,
            'category': 'Test',
            'active': True
        },
        {
            'sku': 'NEW-001',
            'sku_lower': 'new-001',
            'name': 'New Product',
            'price': 25.00,
            'category': 'Test',
            'active': True
        },
        {
            'sku': 'NEW-002',
            'sku_lower': 'new-002',
            'name': 'Another New Product',
            'price': 30.00,
            'category': 'Test',
            'active': True
        }
    ]
    
    inserted, updated = bulk_upsert_products(test_db, products_data)
    
    assert inserted == 2
    assert updated == 1
    
    products = test_db.query(Product).all()
    assert len(products) == 3
