import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { Upload, Package, Webhook } from 'lucide-react';
import UploadPage from './UploadPage';
import ProductsPage from './ProductsPage';
import WebhooksPage from './WebhooksPage';

function App() {
  return (
    <Router>
      <div className="app">
        <nav className="nav">
          <div className="nav-content">
            <div>
              <h1>
                <Package size={28} />
                ProductImportApp
              </h1>
              <span className="nav-subtitle">CSV Product Importer</span>
            </div>
            <ul className="nav-links">
              <li>
                <NavLink to="/" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
                  <Upload size={18} />
                  Upload CSV
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
                  <Package size={18} />
                  Products
                </NavLink>
              </li>
              <li>
                <NavLink to="/webhooks" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
                  <Webhook size={18} />
                  Webhooks
                </NavLink>
              </li>
            </ul>
          </div>
        </nav>
        
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/webhooks" element={<WebhooksPage />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
