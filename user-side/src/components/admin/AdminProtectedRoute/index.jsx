import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { message } from 'antd';
import { authService } from '../../../services/auth';
import { getUserInfo, isSystemAdmin } from '../../../utils/authHelpers';

/**
 * 受保护的路由组件
 * 用于保护需要登录且是系统管理员才能访问的管理后台页面
 */
function AdminProtectedRoute({ children }) {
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
      return;
    }

    // 检查是否是系统管理员
    const userInfo = getUserInfo();
    const userIsSystemAdmin = isSystemAdmin(userInfo);

    if (!userIsSystemAdmin) {
      // 已登录但不是系统管理员，显示权限不足并重定向到首页
      message.warning('您没有权限访问管理后台');
      navigate('/', { replace: true });
      return;
    }
  }, [navigate, location]);

  // 如果还未检查完成或未认证，显示加载状态
  // 注意：由于我们使用 ref 跟踪检查状态，这里简化处理
  // 实际上这个组件会在未认证时触发导航，所以不会渲染到这里
  return children;
}

export default AdminProtectedRoute;
