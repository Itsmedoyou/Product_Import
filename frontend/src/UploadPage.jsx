import React, { useState, useEffect } from 'react';
import { Upload, FileUp, CheckCircle2, XCircle, RefreshCw, Clock } from 'lucide-react';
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

  const formatNumber = (num) => {
    return num ? num.toLocaleString() : 0;
  };

  return (
    <div className="container">
      <div className="card">
        <h2><Upload size={24} /> Upload CSV File</h2>
        <p className="text-muted" style={{ marginBottom: '24px' }}>
          Upload a CSV file with product data. The file should contain at least a 'sku' column.
          Optional columns: name, description, price, category.
        </p>

        {error && (
          <div className="alert alert-error">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
              <XCircle size={20} />
              <span>{error}</span>
            </div>
            <button
              className="btn btn-secondary"
              onClick={handleRetry}
              style={{ marginTop: '10px' }}
            >
              <RefreshCw size={18} />
              Retry Upload
            </button>
          </div>
        )}

        {!jobId && (
          <div className="form-group">
            <label htmlFor="file-input">
              <FileUp size={18} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '8px' }} />
              Select CSV File
            </label>
            <input
              id="file-input"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={uploading}
            />
            {file && (
              <p className="mt-2 text-muted">
                Selected: <strong>{file.name}</strong> ({(file.size / 1024).toFixed(2)} KB)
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
            <Upload size={18} />
            {uploading ? 'Starting...' : 'Upload and Import'}
          </button>
        )}

        {progress && (
          <div style={{ marginTop: '30px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {progress.status === 'complete' ? <CheckCircle2 size={24} /> : progress.status === 'failed' ? <XCircle size={24} /> : <Clock size={24} />}
              Import Progress
            </h3>
            
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${getProgressPercent()}%` }}
              >
                {getProgressPercent()}%
              </div>
            </div>

            <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
              {progress.status === 'processing' && progress.total && (
                <>
                  <div className="stat-card">
                    <div className="stat-card-icon">
                      <Clock size={24} />
                    </div>
                    <div className="stat-card-content">
                      <h4>Processed</h4>
                      <p>{formatNumber(progress.processed)} / {formatNumber(progress.total)}</p>
                    </div>
                  </div>
                </>
              )}
              
              {progress.status === 'complete' && (
                <>
                  <div className="stat-card">
                    <div className="stat-card-icon" style={{ background: 'linear-gradient(135deg, #2fb344 0%, #25a335 100%)' }}>
                      <CheckCircle2 size={24} />
                    </div>
                    <div className="stat-card-content">
                      <h4>Inserted</h4>
                      <p>{formatNumber(progress.inserted)}</p>
                    </div>
                  </div>
                  
                  <div className="stat-card">
                    <div className="stat-card-icon" style={{ background: 'linear-gradient(135deg, #f08c00 0%, #d67800 100%)' }}>
                      <RefreshCw size={24} />
                    </div>
                    <div className="stat-card-content">
                      <h4>Updated</h4>
                      <p>{formatNumber(progress.updated)}</p>
                    </div>
                  </div>
                  
                  <div className="stat-card">
                    <div className="stat-card-icon">
                      <FileUp size={24} />
                    </div>
                    <div className="stat-card-content">
                      <h4>Total Rows</h4>
                      <p>{formatNumber(progress.total)}</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div style={{ marginTop: '20px' }}>
              <p style={{ 
                fontSize: '16px', 
                fontWeight: '600',
                color: progress.status === 'complete' ? 'var(--color-success)' : progress.status === 'failed' ? 'var(--color-danger)' : 'var(--color-primary)',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                {progress.status === 'complete' && <CheckCircle2 size={20} />}
                {progress.status === 'failed' && <XCircle size={20} />}
                {getStatusMessage(progress.status, progress.message)}
              </p>
              
              {progress.errors > 0 && (
                <p className="text-sm" style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <XCircle size={16} />
                  <strong>Errors:</strong> {formatNumber(progress.errors)} rows skipped
                </p>
              )}
            </div>

            {progress.status === 'complete' && (
              <button
                className="btn btn-primary"
                onClick={handleReset}
                style={{ marginTop: '20px' }}
              >
                <Upload size={18} />
                Upload Another File
              </button>
            )}
            
            {progress.status === 'failed' && (
              <div style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary"
                  onClick={handleRetry}
                >
                  <RefreshCw size={18} />
                  Retry Upload
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={handleReset}
                >
                  <FileUp size={18} />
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
