import React, { useState, useEffect } from 'react';
import { Package, Plus, Edit2, Trash2, Search, Filter, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { listProducts, createProduct, updateProduct, deleteProduct, bulkDeleteProducts } from './api';

function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(0);
  const [filters, setFilters] = useState({ q: '', sku: '', description: '', active: '' });
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    sku: '', name: '', description: '', price: '', category: '', active: true
  });
  const [bulkDeleteConfirmation, setBulkDeleteConfirmation] = useState('');
  const [showBulkDelete, setShowBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, [currentPage, filters]);

  const fetchProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page: currentPage,
        size: pageSize,
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v !== ''))
      };
      const response = await listProducts(params);
      const data = response.data;
      setProducts(data.items);
      setTotalCount(data.total);
      setTotalPages(data.pages);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const handleFormChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await createProduct(formData);
      setShowCreateForm(false);
      setFormData({ sku: '', name: '', description: '', price: '', category: '', active: true });
      fetchProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create product');
    }
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    try {
      await updateProduct(editingProduct.id, formData);
      setEditingProduct(null);
      setFormData({ sku: '', name: '', description: '', price: '', category: '', active: true });
      fetchProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update product');
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await deleteProduct(id);
      fetchProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete product');
    }
  };

  const handleBulkDelete = async () => {
    if (bulkDeleteConfirmation !== 'DELETE ALL') {
      setError('Please type "DELETE ALL" to confirm');
      return;
    }
    setBulkDeleting(true);
    setError(null);
    setDeleteSuccess(false);
    try {
      await bulkDeleteProducts(bulkDeleteConfirmation);
      setDeleteSuccess(true);
      setTimeout(() => {
        setShowBulkDelete(false);
        setBulkDeleteConfirmation('');
        setBulkDeleting(false);
        setDeleteSuccess(false);
        fetchProducts();
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete products');
      setBulkDeleting(false);
    }
  };

  const startEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      sku: product.sku,
      name: product.name || '',
      description: product.description || '',
      price: product.price || '',
      category: product.category || '',
      active: product.active
    });
    setShowCreateForm(false);
  };

  const cancelEdit = () => {
    setEditingProduct(null);
    setFormData({ sku: '', name: '', description: '', price: '', category: '', active: true });
  };

  return (
    <div className="container">
      <div className="card">
        <div className="flex-between mb-2">
          <h2>Products</h2>
          <div className="flex gap-2">
            <button className="btn btn-primary" onClick={() => { setShowCreateForm(true); setEditingProduct(null); }}>
              + New Product
            </button>
            <button className="btn btn-danger" onClick={() => setShowBulkDelete(true)}>
              Bulk Delete All
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="mb-2">
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              placeholder="Search name..."
              value={filters.q}
              onChange={(e) => handleFilterChange('q', e.target.value)}
              style={{ flex: 1, padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            />
            <input
              type="text"
              placeholder="Filter by SKU..."
              value={filters.sku}
              onChange={(e) => handleFilterChange('sku', e.target.value)}
              style={{ width: '200px', padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Filter by description..."
              value={filters.description}
              onChange={(e) => handleFilterChange('description', e.target.value)}
              style={{ flex: 1, padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            />
            <select
              value={filters.active}
              onChange={(e) => handleFilterChange('active', e.target.value)}
              style={{ width: '150px', padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>

        {(showCreateForm || editingProduct) && (
          <div className="card" style={{ backgroundColor: '#f8f9fa', marginBottom: '20px' }}>
            <h3>{editingProduct ? 'Edit Product' : 'Create Product'}</h3>
            <form onSubmit={editingProduct ? handleUpdateProduct : handleCreateProduct}>
              <div className="form-group">
                <label>SKU *</label>
                <input
                  type="text"
                  required
                  value={formData.sku}
                  onChange={(e) => handleFormChange('sku', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleFormChange('name', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleFormChange('description', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Price</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => handleFormChange('price', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Category</label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => handleFormChange('category', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => handleFormChange('active', e.target.checked)}
                  />
                  {' '}Active
                </label>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-success">
                  {editingProduct ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowCreateForm(false);
                    cancelEdit();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {showBulkDelete && (
          <div className="card" style={{ backgroundColor: '#fff3cd', marginBottom: '20px', border: '1px solid #ffc107' }}>
            <h3 style={{ color: '#856404' }}>⚠️ Bulk Delete All Products</h3>
            
            {deleteSuccess ? (
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <p style={{ color: '#27ae60', fontSize: '18px', fontWeight: 'bold' }}>
                  ✓ Successfully deleted all products!
                </p>
                <p style={{ color: '#666' }}>Refreshing product list...</p>
              </div>
            ) : bulkDeleting ? (
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <div className="loading">Deleting {totalCount} products...</div>
                <p style={{ color: '#666', marginTop: '10px' }}>Please wait, this may take a moment.</p>
              </div>
            ) : (
              <>
                <p style={{ color: '#856404' }}>This will delete ALL {totalCount} products. This action cannot be undone.</p>
                <div className="form-group">
                  <label>Type "DELETE ALL" to confirm:</label>
                  <input
                    type="text"
                    value={bulkDeleteConfirmation}
                    onChange={(e) => setBulkDeleteConfirmation(e.target.value)}
                    placeholder="DELETE ALL"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn btn-danger"
                    onClick={handleBulkDelete}
                    disabled={bulkDeleteConfirmation !== 'DELETE ALL'}
                  >
                    Confirm Delete All
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowBulkDelete(false);
                      setBulkDeleteConfirmation('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {loading ? (
          <div className="loading">Loading products...</div>
        ) : (
          <>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Category</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
                        No products found
                      </td>
                    </tr>
                  ) : (
                    products.map(product => (
                      <tr key={product.id}>
                        <td>{product.sku}</td>
                        <td>{product.name || '-'}</td>
                        <td>{product.price ? `$${parseFloat(product.price).toFixed(2)}` : '-'}</td>
                        <td>{product.category || '-'}</td>
                        <td>{product.active ? '✅' : '❌'}</td>
                        <td>
                          <button className="btn btn-primary" style={{ marginRight: '8px', padding: '4px 8px' }} onClick={() => startEdit(product)}>
                            Edit
                          </button>
                          <button className="btn btn-danger" style={{ padding: '4px 8px' }} onClick={() => handleDeleteProduct(product.id)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <button
                className="btn btn-secondary"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>
              <span>
                Page {currentPage} of {totalPages || 1} ({totalCount} total products)
              </span>
              <button
                className="btn btn-secondary"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ProductsPage;
