import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './fonts.css';

import App from './App';
import { PrivateLibrary } from './components/PrivateLibrary';
import { ThemeProvider } from './components/ThemeProvider';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider><PrivateLibrary><App /></PrivateLibrary></ThemeProvider>
  </React.StrictMode>,
);
