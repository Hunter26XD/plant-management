import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import { StoreProvider } from './store.jsx';
import { ToastProvider } from './toast.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <ToastProvider>
      <AuthProvider>
        <StoreProvider>
          <App />
        </StoreProvider>
      </AuthProvider>
    </ToastProvider>
  </HashRouter>
);
