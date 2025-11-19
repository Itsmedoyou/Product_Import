import React, { useState, useEffect } from 'react';
import { uploadCSV, getImportProgress } from './api';

function UploadPage() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let interval;
    if (jobId && progress && !['complete', 'failed'].includes(progress.status)) {
      interval = setInterval(async () => {
        try {
          const response = await getImportProgress(jobId);
          setProgress(response.data.data);
        } catch (err) {
          console.error('Error fetching progress:', err);
        }
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [jobId, progress]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.name.endsWith('.csv')) {
      setFile(selectedFile);
      setError(null);
    } else {
      setError('Please select a CSV file');
      setFile(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file');
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(null);

    try {
      const response = await uploadCSV(file);
      const newJobId = response.data.data.job_id;
      setJobId(newJobId);
      setProgress({ status: 'queued', processed: 0, total: null });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
      setUploading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setJobId(null);
    setProgress(null);
    setError(null);
    setUploading(false);
  };

  const handleRetry = () => {
    setError(null);
    setProgress(null);
    setJobId(null);
    handleUpload();
  };

  const getStatusMessage = (status, message) => {
    if (message) return message;
    
    const statusMessages = {
      'queued': 'Import job queued and waiting to start...',
      'processing': 'Processing CSV file and importing products...',
      'complete': 'Import completed successfully!',
      'failed': 'Import failed. Please check the error message and try again.'
    };
    
    return statusMessages[status] || status;
  };

  const getProgressPercent = () => {
    if (!progress || !progress.total) return 0;
    return Math.round((progress.processed / progress.total) * 100);
  };

  const formatETA = (seconds) => {
    if (!seconds || seconds < 0) return 'Calculating...';
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${minutes}m ${secs}s`;
  };

  return (
    <div className="container">
      <div className="card">
        <h2>Upload CSV File</h2>
        <p style={{ color: '#666', marginBottom: '20px' }}>
          Upload a CSV file with product data. The file should contain at least a 'sku' column.
          Optional columns: name, description, price, category.
        </p>

        {error && (
          <div className="alert alert-error">
            <div style={{ marginBottom: '10px' }}>{error}</div>
            <button
              className="btn btn-secondary"
              onClick={handleRetry}
              style={{ marginTop: '10px' }}
            >
              Retry Upload
            </button>
          </div>
        )}

        {!jobId && (
          <div className="form-group">
            <label htmlFor="file-input">Select CSV File</label>
            <input
              id="file-input"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={uploading}
            />
            {file && (
              <p className="mt-2" style={{ color: '#666' }}>
                Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
              </p>
            )}
          </div>
        )}

        {!jobId && (
          <button
            className="btn btn-primary"
            onClick={handleUpload}
            disabled={!file || uploading}
          >
            {uploading ? 'Starting...' : 'Upload and Import'}
          </button>
        )}

        {progress && (
          <div style={{ marginTop: '30px' }}>
            <h3>Import Progress</h3>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${getProgressPercent()}%` }}
              >
                {getProgressPercent()}%
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <p style={{ 
                fontSize: '16px', 
                color: progress.status === 'complete' ? '#27ae60' : progress.status === 'failed' ? '#e74c3c' : '#3498db',
                marginBottom: '15px'
              }}>
                <strong>{getStatusMessage(progress.status, progress.message)}</strong>
              </p>
              
              {progress.status === 'processing' && (
                <p><strong>Processed:</strong> {progress.processed}{progress.total ? ` / ${progress.total}` : ''} rows</p>
              )}
              
              {progress.status === 'complete' && (
                <>
                  <p><strong>Total Rows:</strong> {progress.total}</p>
                  <p><strong>Inserted:</strong> {progress.inserted}</p>
                  <p><strong>Updated:</strong> {progress.updated}</p>
                </>
              )}
              
              {progress.errors > 0 && (
                <p style={{ color: '#e74c3c' }}><strong>Errors:</strong> {progress.errors}</p>
              )}
              
              {progress.eta_seconds && progress.status === 'processing' && (
                <p><strong>Estimated Time:</strong> {formatETA(progress.eta_seconds)}</p>
              )}
            </div>

            {progress.status === 'complete' && (
              <button
                className="btn btn-primary"
                onClick={handleReset}
                style={{ marginTop: '20px' }}
              >
                Upload Another File
              </button>
            )}
            
            {progress.status === 'failed' && (
              <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                <button
                  className="btn btn-primary"
                  onClick={handleRetry}
                >
                  Retry Upload
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={handleReset}
                >
                  Choose Different File
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default UploadPage;
