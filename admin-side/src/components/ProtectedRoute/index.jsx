import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useState, useEffect } from 'react';
import { authService } from '../../services/auth';

/**
 * 受保护的路由组件
 * 用于保护需要登录才能访问的页面
 */
function ProtectedRoute({ children }) {
  const location = useLocation();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // 检查是否已登录
    // 根据 OAuth2 规范：只要有 token 就认为已登录，过期时在 401 错误中自动刷新
    const checkAuth = () => {
      const token = authService.getToken();
      
      if (token) {
        // 有 token 就允许访问页面，过期时会在 API 请求的 401 错误中自动刷新
        setIsAuthenticated(true);
      } else {
        // 没有 token，清除所有认证信息
        authService.clearToken();
        setIsAuthenticated(false);
      }
      setIsChecking(false);
    };

    checkAuth();
  }, []);

  // 正在检查时显示加载状态
  if (isChecking) {
    return (
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column',
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        <Spin size="large" />
        <div style={{ marginTop: 16, color: '#666' }}>正在验证登录状态...</div>
      </div>
    );
  }

  // 如果未登录，重定向到登录页，并保存当前路径以便登录后返回
  if (!isAuthenticated) {
    return (
      <Navigate 
        to="/login" 
        state={{ from: location }} 
        replace 
      />
    );
  }

  // 已登录，渲染子组件
  return children;
}

export default ProtectedRoute;

