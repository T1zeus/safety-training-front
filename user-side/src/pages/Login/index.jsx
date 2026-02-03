import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Button, message, Spin, Input } from 'antd';

import './index.less';
import { authService } from '../../services/auth';
import { userService } from '../../services/user';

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

  // 初始化组织名称
  useEffect(() => {
    // 尝试从 sessionStorage 获取企业标识（从应用大平台传递）
    const appOrganization = sessionStorage.getItem('app_organization');

    if (organizationFromUrl) {
      setOrganization(organizationFromUrl);
      localStorage.setItem('last_organization', organizationFromUrl);
      if (appOrganization) {
        sessionStorage.removeItem('app_organization');
      }
    } else if (appOrganization) {
      setOrganization(appOrganization);
      localStorage.setItem('last_organization', appOrganization);
      sessionStorage.removeItem('app_organization');
    } else {
      const lastOrganization = localStorage.getItem('last_organization');
      if (lastOrganization) {
        setOrganization(lastOrganization);
      } else {
        const previousUserInfo = authService.getUserInfo();
        if (previousUserInfo?.owner && previousUserInfo.owner !== 'built-in') {
          setOrganization(previousUserInfo.owner);
          localStorage.setItem('last_organization', previousUserInfo.owner);
        }
      }
    }
  }, [organizationFromUrl]);

  // 处理 OAuth2 回调
  useEffect(() => {
    if (isProcessingRef.current || !code) {
      return;
    }

    const processedCodeKey = `processed_code_${code}`;

    if (sessionStorage.getItem(processedCodeKey)) {
      window.history.replaceState({}, '', '/login');
      navigate(location.state?.from?.pathname || '/', { replace: true });
      return;
    }

    const handleCallback = async () => {
      if (isProcessingRef.current) return;
      isProcessingRef.current = true;
      sessionStorage.setItem(processedCodeKey, 'true');
      processedCodeRef.current = code;

      if (error) {
        message.error(`登录失败: ${error}`);
        window.history.replaceState({}, '', '/login');
        isProcessingRef.current = false;
        return;
      }

      // 清除保存的 state
      sessionStorage.removeItem('oauth_state');
      localStorage.removeItem('oauth_state');

      try {
        const response = await authService.getTokenByCode({
          code,
          ...(state && { state }),
        });

        const tokenData = response.data;

        if (tokenData?.access_token || tokenData?.accessToken) {
          // 在保存 token 之前，先清除旧的登录信息
          authService.clearToken();
          authService.saveToken(tokenData);

          // 获取用户信息
          if (tokenData.user_info) {
            const userInfo = {
              ...tokenData.user_info,
              is_admin: tokenData.user_info.is_admin === true ||
                       tokenData.user_info.is_admin === 1 ||
                       tokenData.user_info.is_admin === 'true' ||
                       tokenData.user_info.is_admin === '1',
            };
            authService.saveUserInfo(userInfo);
            if (userInfo.owner && userInfo.owner !== 'built-in') {
              localStorage.setItem('last_organization', userInfo.owner);
            }
          } else {
            // 从 JWT 解析用户信息
            let username = null;
            try {
              const accessToken = tokenData.access_token || tokenData.accessToken;
              if (accessToken) {
                const payload = JSON.parse(atob(accessToken.split('.')[1]));
                username = payload.name || payload.sub;
              }
            } catch {
              // 解析失败，忽略
            }

            if (username) {
              let owner = null;
              try {
                const accessToken = tokenData.access_token || tokenData.accessToken;
                if (accessToken) {
                  const payload = JSON.parse(atob(accessToken.split('.')[1]));
                  owner = payload.owner;
                }
              } catch {
                // 解析失败，忽略
              }

              if (!owner && tokenData.user_info?.owner) {
                owner = tokenData.user_info.owner;
              }

              if (!owner) {
                throw new Error('无法获取所属组织信息');
              }

              const userDetailResponse = await userService.getUserDetail(owner, username);

              if (userDetailResponse?.data) {
                const fullUserInfo = {
                  name: userDetailResponse.data.name || username,
                  display_name: userDetailResponse.data.display_name || userDetailResponse.data.name || username,
                  username: userDetailResponse.data.name || username,
                  owner: userDetailResponse.data.owner || owner,
                  is_admin: userDetailResponse.data.is_admin === true ||
                           userDetailResponse.data.is_admin === 1 ||
                           userDetailResponse.data.is_admin === 'true' ||
                           userDetailResponse.data.is_admin === '1',
                  id: userDetailResponse.data.id,
                  ...userDetailResponse.data,
                };

                authService.saveUserInfo(fullUserInfo);
                if (fullUserInfo.owner && fullUserInfo.owner !== 'built-in') {
                  localStorage.setItem('last_organization', fullUserInfo.owner);
                }
              } else {
                throw new Error('用户详情接口返回数据为空');
              }
            } else {
              authService.saveUserInfo({
                name: '用户',
                is_admin: false,
              });
            }
          }

          message.success('登录成功');
          window.history.replaceState({}, '', '/login');
          sessionStorage.removeItem('app_organization');

          setTimeout(() => {
            sessionStorage.removeItem(processedCodeKey);
          }, 1000);

          const from = location.state?.from?.pathname || '/';
          navigate(from, { replace: true });
          isProcessingRef.current = false;
        } else {
          message.error('登录失败：未获取到 token');
          window.history.replaceState({}, '', '/login');
          isProcessingRef.current = false;
        }
      } catch (err) {
        // 处理 status 200 的特殊情况
        if (err.status === 200 && err.data?.access_token) {
          authService.clearToken();
          authService.saveToken(err.data);
          if (err.data.user_info) {
            authService.saveUserInfo({
              ...err.data.user_info,
              is_admin: err.data.user_info.is_admin === true ||
                       err.data.user_info.is_admin === 1 ||
                       err.data.user_info.is_admin === 'true' ||
                       err.data.user_info.is_admin === '1',
            });
          } else {
            authService.saveUserInfo({ name: '用户', is_admin: false });
          }
          message.success('登录成功');
          window.history.replaceState({}, '', '/login');
          sessionStorage.removeItem('app_organization');
          navigate(location.state?.from?.pathname || '/', { replace: true });
          isProcessingRef.current = false;
          return;
        }

        let errorMessage = '登录失败，请重试';
        if (err.data) {
          if (typeof err.data === 'object') {
            const oauthError = err.data.error;
            const errorMessages = {
              'invalid_grant': '授权码无效或已过期，请重新登录',
              'invalid_client': '客户端认证失败',
              'invalid_request': '请求参数错误',
              'unauthorized_client': '客户端未授权',
              'unsupported_grant_type': '不支持的授权类型',
              'invalid_scope': '授权范围无效',
              'server_error': '服务器错误，请稍后重试',
              'temporarily_unavailable': '服务暂时不可用，请稍后重试',
            };
            if (oauthError && errorMessages[oauthError]) {
              errorMessage = errorMessages[oauthError];
            } else {
              errorMessage = err.data.error_description || err.data.error || err.data.message || JSON.stringify(err.data);
            }
          } else if (typeof err.data === 'string') {
            try {
              const parsed = JSON.parse(err.data);
              const oauthError = parsed.error;
              const errorMessages = {
                'invalid_grant': '授权码无效或已过期，请重新登录',
                'invalid_client': '客户端认证失败',
                'invalid_request': '请求参数错误',
                'unauthorized_client': '客户端未授权',
                'unsupported_grant_type': '不支持的授权类型',
                'invalid_scope': '授权范围无效',
                'server_error': '服务器错误，请稍后重试',
                'temporarily_unavailable': '服务暂时不可用，请稍后重试',
              };
              if (oauthError && errorMessages[oauthError]) {
                errorMessage = errorMessages[oauthError];
              } else {
                errorMessage = parsed.error_description || parsed.error || parsed.message || err.data;
              }
            } catch {
              errorMessage = err.data;
            }
          }
        } else if (err.message) {
          errorMessage = err.message;
        }

        message.error(errorMessage);
        window.history.replaceState({}, '', '/login');

        if (processedCodeRef.current === code) {
          sessionStorage.removeItem(processedCodeKey);
          processedCodeRef.current = null;
        }
        isProcessingRef.current = false;
      }
    };

    handleCallback();
  }, [code, state, error, navigate, location]);

  // 如果正在处理回调，显示加载状态
  if (code) {
    return (
      <div className='login'>
        <div className='title'>漏洞银行安全培训平台</div>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#666' }}>
            正在登录...
          </div>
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

    localStorage.setItem('last_organization', orgName);
    const redirectUri = window.location.origin + '/login';
    const authorizeUrl = authService.getAuthorizeUrl({
      client_id: orgName,
      redirect_uri: redirectUri,
    });

    window.location.href = authorizeUrl;
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台</div>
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
