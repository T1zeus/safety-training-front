import { useEffect, useRef, useState } from 'react';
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
  const forceRelogin = searchParams.get('force');

  const [organization, setOrganization] = useState('');
  const isProcessingRef = useRef(false);
  const processedCodeRef = useRef(null);
  const hasInitializedRef = useRef(false);
  const isFromExternalSourceRef = useRef(false); // 标记企业标识是否来自外部源

  // 初始化组织名称
  useEffect(() => {
    if (organizationFromUrl) {
      setOrganization(organizationFromUrl);
      isFromExternalSourceRef.current = true; // 标记为来自外部源
    } else if (!forceRelogin) {
      // 只有在非强制重新登录时，才从用户信息读取上次的组织信息
      const previousUserInfo = authService.getUserInfo();
      if (previousUserInfo?.owner && previousUserInfo.owner !== 'built-in') {
        setOrganization(previousUserInfo.owner);
        // 注意：从用户信息读取的不标记为外部源，不会自动登录
      }
    }
    // forceRelogin 时，不自动填充企业标识，让用户手动输入
  }, [organizationFromUrl, forceRelogin]);

  // 处理 OAuth2 回调
  useEffect(() => {
    if (isProcessingRef.current || !code) {
      return;
    }

    const processedCodeKey = `processed_code_${code}`;

    // 检查 code 是否已处理
    if (sessionStorage.getItem(processedCodeKey)) {
      cleanupLoginState(processedCodeKey, processedCodeRef, code);
      return;
    }

    const handleCallback = async () => {
      if (isProcessingRef.current) return;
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
    };

    handleCallback();
  }, [code, state, error, navigate, location]);

  // 自动发起 OAuth 授权（只有企业标识来自外部源时才自动登录）
  useEffect(() => {
    // 如果正在处理 OAuth 回调或有 code，不处理
    if (code || isProcessingRef.current) {
      return;
    }

    // 如果已经初始化过，不再自动登录（防止用户手动输入时触发）
    if (hasInitializedRef.current) {
      return;
    }

    // 只有企业标识来自外部源（URL参数）时才自动登录
    if (!isFromExternalSourceRef.current) {
      hasInitializedRef.current = true; // 标记为已初始化，防止后续再次检查
      return;
    }

    const orgName = organization.trim();
    if (orgName) {
      hasInitializedRef.current = true;
      // 显示加载状态
      isProcessingRef.current = true;

      // 发起 OAuth 授权
      const redirectUri = window.location.origin + '/login';
      const authorizeUrl = authService.getAuthorizeUrl({
        client_id: orgName,
        redirect_uri: redirectUri,
      });

      // 跳转到授权页面
      window.location.href = authorizeUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization]);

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
