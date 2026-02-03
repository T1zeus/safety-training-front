import { Navigate } from 'react-router-dom';
import AuthCheck from '../AuthCheck';
import { authService } from '../../services/auth';

/**
 * 公共路由组件
 * 用于登录页面，如果已登录则重定向到管理后台首页
 */
function PublicRoute({ children }) {
  return (
    <AuthCheck
      onCheck={() => {
        const token = authService.getToken();
        const isExpired = authService.isTokenExpired();
        return !!(token && !isExpired);
      }}
      fallback={<Navigate to="/companies" replace />}
    >
      {children}
    </AuthCheck>
  );
}

export default PublicRoute;
