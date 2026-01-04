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

      // 如果有 code，说明是回调
      if (code && state) {
        // 验证 state 参数
        const savedState = sessionStorage.getItem('oauth_state');
        if (savedState !== state) {
          message.error('登录失败: 状态参数验证失败');
          window.history.replaceState({}, '', '/login');
          return;
        }

        // 清除 state
        sessionStorage.removeItem('oauth_state');

        try {
          // 使用授权码换取 token
          const response = await authService.getTokenByCode({ code, state });
          
          // 保存 token
          if (response.data) {
            authService.saveToken(response.data);
            
            // 获取用户信息（如果后端返回）
            if (response.data.user_info) {
              localStorage.setItem('user_info', JSON.stringify(response.data.user_info));
            } else {
              // 如果没有用户信息，使用默认值（后续可以从用户接口获取）
              localStorage.setItem('user_info', JSON.stringify({
                name: '管理员',
                role: 'admin',
              }));
            }
            
            message.success('登录成功');
            // 清除 URL 参数
            window.history.replaceState({}, '', '/login');
            // 跳转到管理后台首页
            navigate('/companies');
          }
        } catch (err) {
          console.error('获取 token 失败:', err);
          message.error(err.message || '登录失败，请重试');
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
    const authorizeUrl = authService.getAuthorizeUrl({
      // 可以根据需要传递 client_id
      // client_id: 'your_client_id',
    });
    
    // 跳转到授权页面
    window.location.href = authorizeUrl;
  };

  // 降级方案：如果后端未实现 OAuth2，可以使用模拟登录
  const onFinish = (values) => {
    const { username, password } = values;
    
    // 根据账号密码判断身份
    // admin/admin123 为管理员，其他为普通用户
    const isAdmin = username === 'admin' && password === 'admin123';
    
    const userInfo = {
      name: isAdmin ? '管理员' : username,
      role: isAdmin ? 'admin' : 'user',
      username: username,
    };
    
    // 保存用户信息到 localStorage
    localStorage.setItem('user_info', JSON.stringify(userInfo));
    localStorage.setItem('auth_token', 'mock_token_' + Date.now());
    
    message.success('登录成功（模拟登录）');
    
    // 跳转到管理后台首页
    navigate('/companies');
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
            size="large"
            onClick={handleLogin}
          >
            OAuth2 授权登录
          </Button>
        </Form.Item>
        <Form.Item>
          <Button 
            block 
            type="default" 
            htmlType="submit"
            size="large"
            style={{ marginTop: 8 }}
          >
            模拟登录（开发测试）
          </Button>
        </Form.Item>
        <div className='login-bg'></div>
      </Form>
    </div>
  )
}

export default Login

