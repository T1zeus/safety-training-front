import { Navigate, useLocation } from 'react-router-dom';
import AuthCheck from '../AuthCheck';
import { authService } from '../../services/auth';

/**
 * 受保护的路由组件
 * 用于保护需要登录才能访问的页面
 */
function ProtectedRoute({ children }) {
  const location = useLocation();

  return (
    <AuthCheck
      onCheck={() => {
        // 根据 OAuth2 规范：只要有 token 就认为已登录，过期时在 401 错误中自动刷新
        const token = authService.getToken();
        if (!token) {
          authService.clearToken();
          return false;
        }
        return true;
      }}
      fallback={
        <Navigate
          to="/login"
          state={{ from: location }}
          replace
        />
      }
    >
      {children}
    </AuthCheck>
  );
}

export default ProtectedRoute;
