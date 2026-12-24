import PagesDemo from './pages/PagesDemo.jsx';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import './styles/globals.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {import.meta.env.MODE === 'pages' ? <ThemeProvider><PagesDemo /></ThemeProvider> : <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
            <SocketProvider>
              <NotificationProvider>
                <App />
              </NotificationProvider>
            </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>}
  </React.StrictMode>,
);
