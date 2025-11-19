import React, { useState, useEffect } from 'react';
import { Webhook, Plus, Edit2, Trash2, CheckCircle, XCircle, Send, Zap } from 'lucide-react';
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

  const formatEvents = (eventsString) => {
    if (!eventsString) return [];
    return eventsString.split(',').map(e => e.trim()).filter(Boolean);
  };

  const isTestSuccessful = (statusCode) => {
    return statusCode >= 200 && statusCode < 300;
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
          <div 
            className="alert" 
            style={{ 
              marginBottom: '20px',
              backgroundColor: isTestSuccessful(testResult.status_code) ? '#d4edda' : '#f8d7da',
              border: `1px solid ${isTestSuccessful(testResult.status_code) ? '#c3e6cb' : '#f5c6cb'}`,
              color: isTestSuccessful(testResult.status_code) ? '#155724' : '#721c24'
            }}
          >
            <h4 style={{ marginBottom: '15px' }}>
              {isTestSuccessful(testResult.status_code) ? '✅ Webhook Test Successful!' : '❌ Webhook Test Failed'}
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <p><strong>Status Code:</strong> {testResult.status_code}</p>
              <p><strong>Response Time:</strong> {testResult.response_time_ms} ms</p>
            </div>
            {testResult.response_body && (
              <>
                <p><strong>Response:</strong></p>
                <pre style={{ 
                  backgroundColor: isTestSuccessful(testResult.status_code) ? '#c3e6cb' : '#f5c6cb', 
                  padding: '10px', 
                  borderRadius: '4px', 
                  overflow: 'auto', 
                  maxHeight: '200px',
                  fontSize: '12px'
                }}>
                  {testResult.response_body}
                </pre>
              </>
            )}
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
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                          {formatEvents(webhook.events).map((event, idx) => (
                            <span 
                              key={idx}
                              style={{
                                backgroundColor: '#e3f2fd',
                                color: '#1976d2',
                                padding: '3px 8px',
                                borderRadius: '12px',
                                fontSize: '12px',
                                fontWeight: '500',
                                border: '1px solid #90caf9'
                              }}
                            >
                              {event}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span style={{ 
                          color: webhook.enabled ? '#27ae60' : '#e74c3c',
                          fontWeight: 'bold'
                        }}>
                          {webhook.enabled ? '✅ Enabled' : '❌ Disabled'}
                        </span>
                      </td>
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
