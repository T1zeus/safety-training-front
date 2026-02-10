import { useState, useEffect, useRef } from 'react';
import { Spin } from 'antd';
import './index.less';

/**
 * 认证检查组件
 * 提供统一的认证检查逻辑和加载状态UI
 * @param {Object} props
 * @param {Function} props.onCheck - 认证检查函数，返回 true/false 表示是否已认证
 * @param {React.ReactNode} props.children - 认证检查完成后渲染的内容
 * @param {React.ReactNode} props.fallback - 未认证时渲染的内容（可选）
 */
function AuthCheck({ onCheck, children, fallback }) {
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const onCheckRef = useRef(onCheck);

  // 保持 ref 同步
  useEffect(() => {
    onCheckRef.current = onCheck;
  }, [onCheck]);

  useEffect(() => {
    const checkAuth = () => {
      try {
        const authenticated = onCheckRef.current();
        setIsAuthenticated(authenticated);
      } catch (error) {
        console.error('认证检查失败:', error);
        setIsAuthenticated(false);
      } finally {
        setIsChecking(false);
      }
    };

    checkAuth();
  }, []); // 空依赖数组，只在挂载时执行一次

  // 正在检查时显示加载状态
  if (isChecking) {
    return (
      <div className="auth-check-container">
        <Spin size="large" />
        <div className="auth-check-text">正在验证登录状态...</div>
      </div>
    );
  }

  // 未认证且提供了 fallback，渲染 fallback
  if (!isAuthenticated && fallback) {
    return fallback;
  }

  // 已认证或未提供 fallback，渲染子组件
  return children;
}

export default AuthCheck;
