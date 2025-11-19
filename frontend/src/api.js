import axios from 'axios';

const API_URL = window.location.origin.includes('localhost') 
  ? 'http://localhost:5000' 
  : window.location.origin;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const uploadCSV = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/api/imports', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

export const getImportProgress = (jobId) => {
  return api.get(`/api/imports/${jobId}/progress`);
};

export const getImportJob = (jobId) => {
  return api.get(`/api/imports/${jobId}`);
};

export const listProducts = (params = {}) => {
  return api.get('/api/products', { params });
};

export const createProduct = (product) => {
  return api.post('/api/products', product);
};

export const updateProduct = (id, product) => {
  return api.put(`/api/products/${id}`, product);
};

export const deleteProduct = (id) => {
  return api.delete(`/api/products/${id}`);
};

export const bulkDeleteProducts = (confirmation) => {
  return api.post('/api/products/bulk-delete', { confirmation });
};

export const listWebhooks = () => {
  return api.get('/api/webhooks');
};

export const createWebhook = (webhook) => {
  return api.post('/api/webhooks', webhook);
};

export const updateWebhook = (id, webhook) => {
  return api.put(`/api/webhooks/${id}`, webhook);
};

export const deleteWebhook = (id) => {
  return api.delete(`/api/webhooks/${id}`);
};

export const testWebhook = (id) => {
  return api.post(`/api/webhooks/${id}/test`);
};

export default api;
