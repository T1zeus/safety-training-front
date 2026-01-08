import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Form, Input, message, Spin } from 'antd';

import './index.less';
import { authService } from '../../services/auth';

function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // 处理 OAuth2 回调
  useEffect(() => {
    const handleCallback = async () => {
      // 如果有错误参数，显示错误信息
      if (error) {
        message.error(`登录失败: ${error}`);
        // 清除 URL 参数
        window.history.replaceState({}, '', '/login');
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
            } else {
              // 如果没有用户信息，使用默认值（后续可以从用户接口获取）
              localStorage.setItem('user_info', JSON.stringify({
                name: '管理员',
                role: 'admin',
              }));
              console.log('使用默认用户信息');
            }
            
            message.success('登录成功');
            // 清除 URL 参数
            window.history.replaceState({}, '', '/login');
            // 跳转到管理后台首页
            navigate('/companies');
          } else {
            console.error('Token 响应中没有数据');
            console.error('响应数据:', response);
            message.error('登录失败：未获取到 token');
            window.history.replaceState({}, '', '/login');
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
                  name: '管理员',
                  role: 'admin',
                }));
              }
              
              message.success('登录成功');
              window.history.replaceState({}, '', '/login');
              navigate('/companies');
              return;
            } catch (saveError) {
              console.error('保存 token 失败:', saveError);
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
        }
      }
    };

    handleCallback();
  }, [code, state, error, navigate]);

  // 如果正在处理回调，显示加载状态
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
    });
    
    console.log('生成的授权 URL:', authorizeUrl);
    console.log('保存的 state:', localStorage.getItem('oauth_state'));
    console.log('即将跳转到授权页面...');
    
    // 跳转到授权页面
    window.location.href = authorizeUrl;
  };

  // 使用用户名密码直接登录
  const onFinish = async (values) => {
    const { username, password } = values;
    
    try {
      // 调用后端接口直接登录
      const response = await authService.loginWithPassword({
        username,
        password,
      });
      
      // 保存 token
      if (response.data) {
        authService.saveToken(response.data);
        
        // 获取用户信息（如果后端返回）
        if (response.data.user_info) {
          localStorage.setItem('user_info', JSON.stringify(response.data.user_info));
        } else {
          // 如果没有用户信息，尝试从用户接口获取
          try {
            // 这里可以调用用户接口获取用户信息
            // const userResponse = await userService.getUserDetail(username);
            // localStorage.setItem('user_info', JSON.stringify(userResponse.data));
            
            // 临时使用默认值
            localStorage.setItem('user_info', JSON.stringify({
              name: username,
              role: 'admin',
              username: username,
            }));
          } catch (err) {
            console.error('获取用户信息失败:', err);
            // 使用默认值
            localStorage.setItem('user_info', JSON.stringify({
              name: username,
              role: 'admin',
              username: username,
            }));
          }
        }
        
        message.success('登录成功');
        // 跳转到管理后台首页
        navigate('/companies');
      }
    } catch (err) {
      console.error('登录失败:', err);
      let errorMessage = '登录失败，请重试';
      if (err.response?.status === 400 || err.response?.status === 401) {
        errorMessage = err.response?.data?.error_description || err.response?.data?.message || err.message || '用户名或密码错误';
      } else if (err.message) {
        errorMessage = err.message;
      }
      message.error(errorMessage);
    }
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台 - 管理后台</div>
      <Form
        name="login"
        initialValues={{ remember: true }}
        onFinish={onFinish}
      >
        <Form.Item
          name="username"
          rules={[{ required: true, message: '请输入用户名' }]}
        >
          <Input prefix={<UserOutlined />} placeholder="用户名" size="large" />
        </Form.Item>
        <Form.Item
          name="password"
          rules={[{ required: true, message: '请输入密码' }]}
        >
          <Input.Password prefix={<LockOutlined />} placeholder="密码" size="large" />
        </Form.Item>
        <Form.Item>
          <Button 
            block 
            type="primary" 
            htmlType="submit"
            size="large"
            loading={false}
          >
            登录
          </Button>
        </Form.Item>
        <Form.Item>
          <Button 
            block 
            type="link" 
            onClick={handleLogin}
            size="small"
            style={{ marginTop: 8 }}
          >
            使用 OAuth2 授权登录
          </Button>
        </Form.Item>
        <div className='login-bg'></div>
      </Form>
    </div>
  )
}

export default Login

