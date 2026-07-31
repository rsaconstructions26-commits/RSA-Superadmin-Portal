import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ModulesProvider } from './context/ModulesContext.jsx';
import './styles/app.css';
import './styles/print.css';
import './styles/superadmin.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          {/* ModulesProvider sits inside AuthProvider because the module
              registry is fetched with the signed-in user's token, and outside
              App so every portal screen shares one copy of it. */}
          <AuthProvider>
            <ModulesProvider>
              <App />
            </ModulesProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
