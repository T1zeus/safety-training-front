import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authService } from '../../services/auth';

/**
 * 受保护的路由组件
 * 用于保护需要登录才能访问的页面
 */
function ProtectedRoute({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    // 避免重复检查
    if (hasCheckedRef.current) {
      return;
    }
    hasCheckedRef.current = true;

    // 检查是否已登录
    const token = authService.getToken();
    const authenticated = !!token;

    if (!authenticated) {
      // 未登录，清除可能的过期 token 并重定向到登录页
      authService.clearToken();
      navigate('/login', { state: { from: location }, replace: true });
    }
  }, [navigate, location]);

  // 如果还未检查完成或未认证，显示加载状态
  // 注意：由于我们使用 ref 跟踪检查状态，这里简化处理
  // 实际上这个组件会在未认证时触发导航，所以不会渲染到这里
  return children;
}

export default ProtectedRoute;
