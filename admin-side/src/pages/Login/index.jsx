import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Button, message, Spin, Input } from 'antd';

import './index.less';
import { authService } from '../../services/auth';

// 引入辅助函数
import {
  parseOAuthError,
  processUserInfoFromToken,
  saveUserSession,
  handleSpecialErrorCase,
  cleanupLoginState,
} from '../../utils/loginHelpers';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const organizationFromUrl = searchParams.get('organization');

  const [organization, setOrganization] = useState('');
  const isProcessingRef = useRef(false);
  const processedCodeRef = useRef(null);
  const autoRedirectRef = useRef(false); // 防止重复自动跳转

  // 初始化组织名称 - 只执行一次
  useEffect(() => {
    if (organizationFromUrl) {
      setOrganization(organizationFromUrl);
    } else {
      const previousUserInfo = authService.getUserInfo();
      if (previousUserInfo?.owner && previousUserInfo.owner !== 'built-in') {
        setOrganization(previousUserInfo.owner);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 智能登录检查：如果有有效 token 且组织匹配，直接跳转
  useEffect(() => {
    // 如果正在处理 OAuth 回调，跳过
    if (code || isProcessingRef.current) {
      return;
    }

    // 检查是否有有效的 token
    const token = authService.getToken();
    const isExpired = authService.isTokenExpired();
    const currentUserInfo = authService.getUserInfo();
    const currentOwner = currentUserInfo?.owner;

    // 如果有有效 token 且组织信息匹配（或没有新的组织参数），直接跳转
    if (token && !isExpired) {
      // 如果有新的组织参数，需要检查是否匹配
      if (organizationFromUrl && organizationFromUrl.trim()) {
        const orgName = organizationFromUrl.trim();
        // 系统管理员（built-in）可以登录任何组织，直接跳转
        if (currentOwner === 'built-in') {
          const from = location.state?.from?.pathname || '/companies';
          navigate(from, { replace: true });
          return;
        }
        // 如果当前用户的 owner 与新传入的 organization 不匹配，需要重新登录
        if (currentOwner && currentOwner !== orgName) {
          // 组织不匹配，清除旧信息，继续 OAuth2 流程
          authService.clearToken();
        } else if (currentOwner === orgName) {
          // 组织匹配，直接跳转
          const from = location.state?.from?.pathname || '/companies';
          navigate(from, { replace: true });
          return;
        }
      } else {
        // 没有新的组织参数，直接跳转
        const from = location.state?.from?.pathname || '/companies';
        navigate(from, { replace: true });
        return;
      }
    }

    // 如果从 URL 获取到了企业标识，且不是 OAuth 回调，自动触发登录
    if (!code && organizationFromUrl?.trim() && !autoRedirectRef.current) {
      autoRedirectRef.current = true;
      const clientId = organizationFromUrl.trim();
      const redirectUri = window.location.origin + '/login';
      const authorizeUrl = authService.getAuthorizeUrl({
        client_id: clientId,
        redirect_uri: redirectUri,
      });
      window.location.href = authorizeUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 清除过期的认证信息 - 只在组件挂载时执行一次
  useEffect(() => {
    // 无论是否是 OAuth 回调，都只清除过期的 token
    // 不要一检测到 code 就清除，避免在页面加载时产生不必要的 400 错误
    const token = authService.getToken();
    if (token && authService.isTokenExpired()) {
      authService.clearToken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 处理 OAuth2 回调 - 使用 useCallback 缓存回调函数
  const handleCallback = useCallback(async () => {
    if (isProcessingRef.current || !code) {
      return;
    }

    const processedCodeKey = `processed_code_${code}`;

    // 检查 code 是否已处理
    if (sessionStorage.getItem(processedCodeKey)) {
      // code 已处理，清理 URL 并显示登录表单
      cleanupLoginState(processedCodeKey, processedCodeRef, code);
      return;
    }

    if (isProcessingRef.current) {
      return;
    }
    isProcessingRef.current = true;

    sessionStorage.setItem(processedCodeKey, 'true');
    processedCodeRef.current = code;

    // 处理错误参数
    if (error) {
      message.error(`登录失败: ${error}`);
      cleanupLoginState(processedCodeKey, processedCodeRef, code);
      isProcessingRef.current = false;
      return;
    }

    // 清除保存的 state
    sessionStorage.removeItem('oauth_state');
    localStorage.removeItem('oauth_state');

    try {
      // 使用授权码换取 token
      const response = await authService.getTokenByCode({
        code,
        ...(state && { state }),
      });

      const tokenData = response.data;

      // 验证 token 是否存在
      if (!tokenData?.access_token && !tokenData?.accessToken) {
        throw new Error('未获取到 token');
      }

      // 处理用户信息
      const userInfo = await processUserInfoFromToken(tokenData);
      saveUserSession(tokenData, userInfo);

      // 登录成功处理 - 获取跳转目标
      const from = location.state?.from?.pathname || '/companies';

      message.success('登录成功');

      // 清除 URL 参数
      window.history.replaceState({}, '', '/login');

      // 延迟清除已处理的 code 标记并跳转
      setTimeout(() => {
        sessionStorage.removeItem(processedCodeKey);
        navigate(from, { replace: true });
      }, 1000);

      isProcessingRef.current = false;

    } catch (err) {
      // 尝试处理特殊情况（status 200）
      if (handleSpecialErrorCase(err, navigate, location)) {
        isProcessingRef.current = false;
        return;
      }

      // 显示错误信息
      const errorMessage = parseOAuthError(err);
      message.error(errorMessage);

      // 清理状态
      cleanupLoginState(processedCodeKey, processedCodeRef, code);
      isProcessingRef.current = false;
    }
  }, [code, state, error, navigate, location]);

  // 只在 code 存在时执行回调
  useEffect(() => {
    if (code) {
      handleCallback();
    }
  }, [code, handleCallback]);

  // 显示加载状态（处理 OAuth 回调时）
  if (code) {
    return (
      <div className='login'>
        <div className='title'>漏洞银行安全培训平台 - 管理后台</div>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#666' }}>正在登录...</div>
        </div>
      </div>
    );
  }

  const handleLogin = () => {
    const orgName = organization.trim();
    if (!orgName) {
      message.error('请输入企业标识');
      return;
    }

    const redirectUri = window.location.origin + '/login';
    const authorizeUrl = authService.getAuthorizeUrl({
      client_id: orgName,
      redirect_uri: redirectUri,
    });

    window.location.href = authorizeUrl;
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台 - 管理后台</div>
      <div className='login-form'>
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder="请输入企业标识（必填）"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            size="large"
            allowClear
            onPressEnter={handleLogin}
            required
          />
        </div>
        <Button
          block
          type="primary"
          onClick={handleLogin}
          size="large"
        >
          登录
        </Button>
        <div className='login-bg'></div>
      </div>
    </div>
  );
}

export default Login;
