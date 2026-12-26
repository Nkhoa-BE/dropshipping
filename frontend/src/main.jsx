import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './auth/AuthContext';
import App from './App';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/shell.css';
import './styles/auth.css';
import './styles/dashboard.css';
import './styles/products.css';
import './styles/flow.css';
import './styles/admin.css';
import './styles/tools.css';
import './styles/catalog.css';
import './styles/suppliers.css';
import './styles/chat.css';

function Root() {
  return (
    <ToastProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ToastProvider>
  );
}

// Data router (thay cho BrowserRouter) để dùng được useBlocker: cảnh báo khi rời trang lúc còn thay đổi chưa lưu.
// Toàn bộ cây route vẫn nằm trong App (<Routes>), nên route gốc "*" chỉ việc bọc App.
const router = createBrowserRouter([{ path: '*', element: <Root /> }]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
