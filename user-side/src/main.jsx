import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { authService } from './services/auth'

import './index.css'
import App from './App.jsx'

// 在 React 渲染之前检查是否需要自动登录
const urlParams = new URLSearchParams(window.location.search);
const organization = urlParams.get('organization');
const autoLogin = urlParams.get('auto_login') === 'true';

if (organization && autoLogin) {
  // 保存企业标识到 localStorage
  localStorage.setItem('last_organization', organization);

  // 直接重定向到 OAuth 授权页面
  const authorizeUrl = authService.getAuthorizeUrl({
    client_id: organization,
  });
  window.location.href = authorizeUrl;
} else {
  // 正常渲染 React 应用
  createRoot(document.getElementById('root')).render(
    <BrowserRouter>
      <App />
    </BrowserRouter>
  )
}
