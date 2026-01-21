import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Button, message, Spin } from 'antd';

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
  const forceLogin = searchParams.get('force') === '1';
  const isProcessingRef = useRef(false); // 防止重复执行

  // 页面加载时，确保清除所有残留的认证信息
  useEffect(() => {
    // 如果没有 code 参数（不是 OAuth 回调），检查是否有残留的认证信息
    if (!code) {
      // 检查是否有 token，如果有但已过期，清除它
      const token = authService.getToken();
      const isExpired = authService.isTokenExpired();
      
      if (token && isExpired) {
        // Token 已过期，清除所有认证信息
        authService.clearToken();
      }
    }
  }, [code]);

  // 处理 OAuth2 回调
  useEffect(() => {
    // 如果正在处理或没有 code，直接返回
    if (isProcessingRef.current || !code) {
      return;
    }

    const handleCallback = async () => {
      // 防止重复执行
      if (isProcessingRef.current) {
        console.log('正在处理中，跳过重复执行');
        return;
      }
      isProcessingRef.current = true;
      
      // 使用一个标志来确保只显示一次成功消息
      let successMessageShown = false;
      
      const showSuccessAndNavigate = () => {
        if (!successMessageShown) {
          successMessageShown = true;
          message.success('登录成功');
          // 清除 URL 参数
          window.history.replaceState({}, '', '/login');
          // 跳转到之前尝试访问的页面，如果没有则跳转到首页
          const from = location.state?.from?.pathname || '/';
          navigate(from, { replace: true });
        }
        // 重置处理标志（跳转后组件会卸载，但为了安全还是重置）
        isProcessingRef.current = false;
      };
      // 如果有错误参数，显示错误信息
      if (error) {
        message.error(`登录失败: ${error}`);
        // 清除 URL 参数
        window.history.replaceState({}, '', '/login');
        isProcessingRef.current = false;
        return;
      }

      // 如果有 code，说明是回调（state 是可选的，后端可能不返回）
      if (code) {
        console.log('=== OAuth2 回调处理开始 ===');
        console.log('收到回调参数:');
        console.log('  - code:', code);
        console.log('  - state:', state);
        console.log('  - error:', error);
        console.log('  - 当前完整 URL:', window.location.href);
        console.log('  - 当前 origin:', window.location.origin);
        
        // 注意：state 验证应该由后端完成
        // 前端只负责传递 state 参数，不进行验证
        // 因为跳转到授权页面后，sessionStorage 可能会丢失
        
        // 清除保存的 state（如果存在）
        sessionStorage.removeItem('oauth_state');
        localStorage.removeItem('oauth_state');

        try {
          // 使用授权码换取 token
          // 注意：redirect_uri 必须与授权请求时完全一致（包括协议、域名、端口、路径）
          // 从 localStorage 获取之前保存的 redirect_uri，确保完全一致
          const savedRedirectUri = localStorage.getItem('oauth_redirect_uri');
          const redirectUri = savedRedirectUri || window.location.origin + '/login';
          
          console.log('准备换取 token:');
          console.log('  - 保存的 redirect_uri:', savedRedirectUri);
          console.log('  - 使用的 redirect_uri:', redirectUri);
          console.log('  - code:', code);
          console.log('  - state:', state);
          
          // 清除保存的 redirect_uri
          localStorage.removeItem('oauth_redirect_uri');
          
          const response = await authService.getTokenByCode({ 
            code, 
            ...(state && { state }), // state 是可选的
            redirect_uri: redirectUri,
          });
          
          console.log('Token 响应:', response);
          console.log('Token 响应数据:', response.data);
          
          // 保存 token
          // 注意：如果响应拦截器已经处理过，response.data 就是 token 数据
          // 如果响应拦截器没有处理，response.data 可能包含 data 字段
          const tokenData = response.data?.data || response.data;
          
          if (tokenData && (tokenData.access_token || tokenData.accessToken)) {
            authService.saveToken(tokenData);
            console.log('Token 已保存');
            
            // 获取用户信息（如果后端返回）
            if (tokenData.user_info) {
              localStorage.setItem('user_info', JSON.stringify(tokenData.user_info));
              console.log('用户信息已保存:', tokenData.user_info);
              console.log('用户 is_admin 字段:', tokenData.user_info.is_admin);
              
              showSuccessAndNavigate();
              return;
            } else {
              // 如果没有用户信息，尝试从 token 中解析用户名，然后调用用户详情接口
              try {
                // 解析 JWT token 获取用户名（token 的 payload 中包含 name 字段）
                const token = tokenData.access_token || tokenData.accessToken;
                if (token) {
                  const tokenParts = token.split('.');
                  if (tokenParts.length === 3) {
                    const payload = JSON.parse(atob(tokenParts[1]));
                    const username = payload.name || payload.sub;
                    console.log('从 token 解析的用户名:', username);
                    
                    if (username) {
                      // 调用用户详情接口获取完整的用户信息（包括 is_admin）
                      try {
                        const userResponse = await userService.getUserDetail(username);
                        const userData = userResponse.data || {};
                        console.log('获取到的用户详情:', userData);
                        
                        // 保存用户信息
                        const userInfo = {
                          name: userData.display_name || userData.name || username,
                          username: userData.name || username,
                          email: userData.email || '',
                          is_admin: userData.is_admin === true || userData.is_admin === 1 || userData.is_admin === 'true' || userData.is_admin === '1',
                        };
                        localStorage.setItem('user_info', JSON.stringify(userInfo));
                        console.log('用户信息已保存（从接口获取）:', userInfo);
                        console.log('用户 is_admin 字段:', userInfo.is_admin);
                        
                        showSuccessAndNavigate();
                        return;
                      } catch (userError) {
                        console.error('获取用户详情失败:', userError);
                        // 如果获取用户详情失败，使用默认值
                        localStorage.setItem('user_info', JSON.stringify({
                          name: username,
                          username: username,
                          is_admin: false,
                        }));
                        console.log('使用默认用户信息（获取详情失败）');
                      }
                    }
                  }
                }
              } catch (parseError) {
                console.error('解析 token 失败:', parseError);
              }
              
              // 如果无法获取用户信息，使用默认值
              localStorage.setItem('user_info', JSON.stringify({
                name: '用户',
                is_admin: false,
              }));
              console.log('使用默认用户信息');
              
              showSuccessAndNavigate();
            }
          } else {
            console.error('Token 响应中没有数据');
            console.error('响应数据:', response);
            message.error('登录失败：未获取到 token');
            window.history.replaceState({}, '', '/login');
            isProcessingRef.current = false;
          }
        } catch (err) {
          console.error('=== 获取 token 失败 ===');
          console.error('错误对象:', err);
          console.error('错误状态码:', err.status);
          console.error('错误数据:', err.data);
          
          // 如果状态码是 200 且有 token 数据，说明实际上是成功的，只是被错误拦截器捕获了
          if (err.status === 200 && err.data && (err.data.access_token || err.data.accessToken)) {
            console.log('检测到成功响应被误判为错误，重新处理...');
            try {
              authService.saveToken(err.data);
              console.log('Token 已保存');
              
              if (err.data.user_info) {
                localStorage.setItem('user_info', JSON.stringify(err.data.user_info));
              } else {
                localStorage.setItem('user_info', JSON.stringify({
                  name: '用户',
                  is_admin: false,
                }));
              }
              
              showSuccessAndNavigate();
              return;
            } catch (saveError) {
              console.error('保存 token 失败:', saveError);
              isProcessingRef.current = false;
            }
          }
          
          // 尝试解析错误信息
          let errorMessage = '登录失败，请重试';
          if (err.data) {
            // 如果 data 是对象，尝试获取错误信息
            if (typeof err.data === 'object') {
              errorMessage = err.data.error_description 
                || err.data.error 
                || err.data.message 
                || JSON.stringify(err.data);
            } else if (typeof err.data === 'string') {
              // 如果是字符串，尝试解析为 JSON
              try {
                const parsed = JSON.parse(err.data);
                errorMessage = parsed.error_description 
                  || parsed.error 
                  || parsed.message 
                  || err.data;
              } catch (e) {
                errorMessage = err.data;
              }
            }
          } else if (err.message) {
            errorMessage = err.message;
          }
          
          console.error('最终错误信息:', errorMessage);
          message.error(errorMessage);
          window.history.replaceState({}, '', '/login');
          isProcessingRef.current = false;
        }
      }
    };

    handleCallback();

    // 清理函数：组件卸载时重置标志
    return () => {
      isProcessingRef.current = false;
    };
  }, [code, state, error, navigate, location]);

  // 如果正在处理回调，显示加载状态
  if (code) {
    return (
      <div className='login'>
        <div className='title'>漏洞银行安全培训平台</div>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#666' }}>正在登录...</div>
        </div>
      </div>
    );
  }

  const handleLogin = () => {
    // 跳转到 OAuth2 授权端点
    const redirectUri = window.location.origin + '/login';
    console.log('=== 开始 OAuth2 授权流程 ===');
    console.log('当前页面 URL:', window.location.href);
    console.log('当前 origin:', window.location.origin);
    console.log('redirect_uri:', redirectUri);
    
    const authorizeUrl = authService.getAuthorizeUrl({
      // 可以根据需要传递 client_id
      // client_id: 'your_client_id',
      // 确保 redirect_uri 是完整的 URL
      redirect_uri: redirectUri,
      // 主动退出后强制重新登录（避免“使用以下账号继续”直接一键登录）
      ...(forceLogin ? { prompt: 'login' } : {}),
    });
    
    console.log('生成的授权 URL:', authorizeUrl);
    console.log('保存的 state:', localStorage.getItem('oauth_state'));
    console.log('即将跳转到授权页面...');
    
    // 跳转到授权页面
    window.location.href = authorizeUrl;
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台</div>
      <div className='login-form'>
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
  )
}

export default Login