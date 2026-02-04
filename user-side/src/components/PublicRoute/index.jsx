import { useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { isAuthenticated } from '../../utils/authHelpers';

/**
 * 公共路由组件
 * 用于登录页面，如果已登录则重定向到首页
 */
function PublicRoute({ children }) {
  const navigate = useNavigate();
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    // 防止重复检查
    if (hasCheckedRef.current) {
      return;
    }
    hasCheckedRef.current = true;

    // 检查是否已登录（有效的 token）
    if (isAuthenticated()) {
      // 已登录，重定向到首页
      navigate('/', { replace: true });
    }
  }, [navigate]);

  // 未登录，渲染子组件
  return children;
}

export default PublicRoute;

