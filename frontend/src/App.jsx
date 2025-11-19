import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import UploadPage from './UploadPage';
import ProductsPage from './ProductsPage';
import WebhooksPage from './WebhooksPage';

function App() {
  return (
    <Router>
      <div className="app">
        <nav className="nav">
          <div className="nav-content">
            <h1>ProductImportApp</h1>
            <ul className="nav-links">
              <li>
                <NavLink to="/" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
                  Upload CSV
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
                  Products
                </NavLink>
              </li>
              <li>
                <NavLink to="/webhooks" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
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
