import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Form, Input } from 'antd';

import './index.less';

function Login() {
  const onFinish = values => {
    console.log('Received values of form: ', values);
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台</div>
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
          <Button block type="primary" htmlType="submit" size="large">登录</Button>
        </Form.Item>
        <div className='login-bg'></div>
      </Form>
    </div>
  )
}

export default Login