import React, { useState, useEffect } from 'react';
import { listWebhooks, createWebhook, updateWebhook, deleteWebhook, testWebhook } from './api';

function WebhooksPage() {
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState(null);
  const [formData, setFormData] = useState({
    url: '', events: 'import.complete,product.created,product.updated', enabled: true
  });
  const [testResult, setTestResult] = useState(null);
  const [testingId, setTestingId] = useState(null);

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const fetchWebhooks = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listWebhooks();
      setWebhooks(response.data.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fetch webhooks');
    } finally {
      setLoading(false);
    }
  };

  const handleFormChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleCreateWebhook = async (e) => {
    e.preventDefault();
    try {
      await createWebhook(formData);
      setShowCreateForm(false);
      setFormData({ url: '', events: 'import.complete,product.created,product.updated', enabled: true });
      fetchWebhooks();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create webhook');
    }
  };

  const handleUpdateWebhook = async (e) => {
    e.preventDefault();
    try {
      await updateWebhook(editingWebhook.id, formData);
      setEditingWebhook(null);
      setFormData({ url: '', events: 'import.complete,product.created,product.updated', enabled: true });
      fetchWebhooks();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update webhook');
    }
  };

  const handleDeleteWebhook = async (id) => {
    if (!window.confirm('Are you sure you want to delete this webhook?')) return;
    try {
      await deleteWebhook(id);
      fetchWebhooks();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete webhook');
    }
  };

  const handleTestWebhook = async (id) => {
    setTestingId(id);
    setTestResult(null);
    setError(null);
    try {
      const response = await testWebhook(id);
      setTestResult(response.data.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to test webhook');
    } finally {
      setTestingId(null);
    }
  };

  const startEdit = (webhook) => {
    setEditingWebhook(webhook);
    setFormData({
      url: webhook.url,
      events: webhook.events,
      enabled: webhook.enabled
    });
    setShowCreateForm(false);
    setTestResult(null);
  };

  const cancelEdit = () => {
    setEditingWebhook(null);
    setFormData({ url: '', events: 'import.complete,product.created,product.updated', enabled: true });
  };

  return (
    <div className="container">
      <div className="card">
        <div className="flex-between mb-2">
          <h2>Webhooks</h2>
          <button className="btn btn-primary" onClick={() => { setShowCreateForm(true); setEditingWebhook(null); setTestResult(null); }}>
            + New Webhook
          </button>
        </div>

        <p style={{ color: '#666', marginBottom: '20px' }}>
          Configure webhooks to receive notifications about import completions and product changes.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        {testResult && (
          <div className="alert alert-info" style={{ marginBottom: '20px' }}>
            <h4>Webhook Test Result</h4>
            <p><strong>Status Code:</strong> {testResult.status_code}</p>
            <p><strong>Response Time:</strong> {testResult.response_time_ms} ms</p>
            <p><strong>Response Body:</strong></p>
            <pre style={{ backgroundColor: '#f5f5f5', padding: '10px', borderRadius: '4px', overflow: 'auto', maxHeight: '200px' }}>
              {testResult.response_body}
            </pre>
          </div>
        )}

        {(showCreateForm || editingWebhook) && (
          <div className="card" style={{ backgroundColor: '#f8f9fa', marginBottom: '20px' }}>
            <h3>{editingWebhook ? 'Edit Webhook' : 'Create Webhook'}</h3>
            <form onSubmit={editingWebhook ? handleUpdateWebhook : handleCreateWebhook}>
              <div className="form-group">
                <label>URL *</label>
                <input
                  type="url"
                  required
                  value={formData.url}
                  onChange={(e) => handleFormChange('url', e.target.value)}
                  placeholder="https://example.com/webhook"
                />
              </div>
              <div className="form-group">
                <label>Events (comma-separated) *</label>
                <input
                  type="text"
                  required
                  value={formData.events}
                  onChange={(e) => handleFormChange('events', e.target.value)}
                  placeholder="import.complete,product.created,product.updated"
                />
                <small style={{ color: '#666' }}>
                  Available events: import.complete, product.created, product.updated
                </small>
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.enabled}
                    onChange={(e) => handleFormChange('enabled', e.target.checked)}
                  />
                  {' '}Enabled
                </label>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-success">
                  {editingWebhook ? 'Update' : 'Create'}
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

        {loading ? (
          <div className="loading">Loading webhooks...</div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Events</th>
                  <th>Status</th>
                  <th>Last Response</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {webhooks.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
                      No webhooks configured
                    </td>
                  </tr>
                ) : (
                  webhooks.map(webhook => (
                    <tr key={webhook.id}>
                      <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {webhook.url}
                      </td>
                      <td>{webhook.events}</td>
                      <td>{webhook.enabled ? '✅ Enabled' : '❌ Disabled'}</td>
                      <td>
                        {webhook.last_status_code ? (
                          <>
                            <div>Code: {webhook.last_status_code}</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>
                              {webhook.last_response_time_ms}ms
                            </div>
                          </>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            className="btn btn-primary"
                            style={{ padding: '4px 8px' }}
                            onClick={() => handleTestWebhook(webhook.id)}
                            disabled={testingId === webhook.id}
                          >
                            {testingId === webhook.id ? 'Testing...' : 'Test'}
                          </button>
                          <button
                            className="btn btn-primary"
                            style={{ padding: '4px 8px' }}
                            onClick={() => startEdit(webhook)}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '4px 8px' }}
                            onClick={() => handleDeleteWebhook(webhook.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default WebhooksPage;
