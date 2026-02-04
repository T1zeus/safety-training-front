import { useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { getToken, clearAuth } from '../../utils/authHelpers';

/**
 * 受保护的路由组件
 * 用于保护需要登录才能访问的页面
 *
 * 认证策略：只要有 token 就认为已登录
 * token 过期时在 API 请求的 401 错误中自动刷新
 */
function ProtectedRoute({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    // 防止重复检查
    if (hasCheckedRef.current) {
      return;
    }
    hasCheckedRef.current = true;

    // 检查是否已登录
    const token = getToken();
    const authenticated = !!token;

    if (!authenticated) {
      // 未登录，清除认证信息并重定向到登录页
      clearAuth();
      navigate('/login', { state: { from: location }, replace: true });
    }
  }, [navigate, location]);

  // 已登录，渲染子组件
  return children;
}

export default ProtectedRoute;

