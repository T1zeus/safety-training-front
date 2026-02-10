import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../../services/auth';

/**
 * 公共路由组件
 * 用于登录页面，如果已登录则重定向到管理后台首页
 */
function PublicRoute({ children }) {
  const navigate = useNavigate();

  useEffect(() => {
    // 检查是否已登录
    const token = authService.getToken();
    const isExpired = authService.isTokenExpired();
    const isAuthenticated = !!(token && !isExpired);

    if (isAuthenticated) {
      // 已登录，重定向到管理后台
      navigate('/companies', { replace: true });
    }
  }, [navigate]);

  // 未登录时渲染子组件（登录表单）
  return children;
}

export default PublicRoute;
