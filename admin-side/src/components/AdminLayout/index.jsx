import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  VideoCameraOutlined,
  FileTextOutlined,
  TeamOutlined,
  KeyOutlined,
  LogoutOutlined,
  DownOutlined,
  BankOutlined,
  AppstoreOutlined,
  QuestionCircleOutlined,
  HistoryOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Dropdown, Modal, Form, Input, message } from 'antd';

import './index.less';
import LogoImg from '/vite.svg';
import AvatarImg from '/avatar.png';
import { authService } from '../../services/auth';

const { Header, Content, Footer, Sider } = Layout;

function getItem(label, key, icon, children) {
  return {
    key,
    icon,
    children,
    label,
  };
}

const items = [
  getItem('企业管理', '/companies', <BankOutlined />),
  getItem('分类管理', '/categories', <AppstoreOutlined />),
  getItem('课程管理', '/videos', <VideoCameraOutlined />),
  getItem('题库管理', '/questions', <QuestionCircleOutlined />),
  getItem('考试管理', '/exams', <FileTextOutlined />),
  getItem('考试记录', '/exam-records', <HistoryOutlined />),
  getItem('学习记录', '/learning-records', <BookOutlined />),
];

function AdminLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);
  const [passwordForm] = Form.useForm();
  const navigate = useNavigate();
  const location = useLocation();

  // 注意：登录检查由 ProtectedRoute 组件处理，这里不需要再次检查

  const userInfo = JSON.parse(localStorage.getItem('user_info') || '{"name": "管理员"}');

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  // 用户下拉菜单
  const userMenuItems = [
    {
      key: 'changePassword',
      icon: <KeyOutlined />,
      label: '修改密码',
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
    },
  ];

  const handleUserMenuClick = ({ key }) => {
    if (key === 'changePassword') {
      setChangePasswordVisible(true);
      passwordForm.resetFields();
    } else if (key === 'logout') {
      handleLogout();
    }
  };

  const handleChangePassword = (values) => {
    try {
      // 这里可以调用 API 修改密码
      // 目前只是模拟，实际应该调用后端接口
      message.success('密码修改成功');
      setChangePasswordVisible(false);
      passwordForm.resetFields();
    } catch (error) {
      message.error('密码修改失败');
    }
  };

  const handleLogout = async () => {
    Modal.confirm({
      title: '确认退出',
      content: '确定要退出登录吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: async () => {
        try {
          // 调用后端 logout 接口，实现应用平台、安全培训系统、鉴权网关的统一登出
          await authService.logout();
        } catch (error) {
          console.error('退出登录失败:', error);
          // 即使调用失败，也清除本地token
        } finally {
          // 清除所有认证信息
          authService.clearToken();
          message.success('已退出登录');
          // 标记为"强制重新登录"，让鉴权页必须重新输入账号密码
          navigate('/login?force=1', { replace: true });
        }
      },
    });
  };

  return (
    <Layout className={`admin-layout ${collapsed ? 'ant-layout-sider-collapsed' : ''}`}>
      <Sider 
        collapsible 
        collapsed={collapsed} 
        onCollapse={(value) => setCollapsed(value)}
        width={240}
        className="admin-sider"
        trigger={null}
      >
        <div className="sider-logo">
          <img src={LogoImg} alt="logo" className="logo-img" />
          {!collapsed && (
            <span className="logo-text">
              管理后台
            </span>
          )}
        </div>
        <Menu
          theme="dark"
          selectedKeys={[location.pathname]}
          mode="inline"
          items={items}
          onClick={handleMenuClick}
          className="admin-menu"
        />
        <div 
          className="sider-trigger"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? '→' : '←'}
        </div>
      </Sider>
      <Layout className="admin-content-layout">
        <Header className="admin-header">
          <div className="header-title">
            安全培训系统 - 管理后台
          </div>
          <Dropdown
            menu={{
              items: userMenuItems,
              onClick: handleUserMenuClick,
            }}
            placement="bottomRight"
          >
            <div className="header-user">
              <img 
                src={AvatarImg} 
                alt="avatar" 
                className="user-avatar"
              />
              <span className="user-name">{userInfo.name || '管理员'}</span>
              <DownOutlined className="user-dropdown-icon" />
            </div>
          </Dropdown>
        </Header>
        <Content className="admin-content">
          <div className="content-wrapper">
            {children}
          </div>
        </Content>
        <Footer className="admin-footer">
          © {new Date().getFullYear()} BUGBANK（www.bugbank.cn）版权所有
        </Footer>
      </Layout>

      {/* 修改密码弹窗 */}
      <Modal
        title="修改密码"
        open={changePasswordVisible}
        onCancel={() => {
          setChangePasswordVisible(false);
          passwordForm.resetFields();
        }}
        onOk={() => passwordForm.submit()}
        okText="确认"
        cancelText="取消"
      >
        <Form
          form={passwordForm}
          layout="vertical"
          onFinish={handleChangePassword}
        >
          <Form.Item
            name="oldPassword"
            label="原密码"
            rules={[{ required: true, message: '请输入原密码' }]}
          >
            <Input.Password placeholder="请输入原密码" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 6, message: '密码长度至少6位' },
            ]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" />
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  );
}

export default AdminLayout;

