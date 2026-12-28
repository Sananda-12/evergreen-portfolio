
import React from 'react';
import ReactDOM from 'react-dom/client';
import './App.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

import './index.css';
import './components/AnimatedCursor.css';

import App from './App.jsx';
import AnimatedCursor from './components/AnimatedCursor.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <>
      <AnimatedCursor />
      <App />
    </>
  </React.StrictMode>
);
