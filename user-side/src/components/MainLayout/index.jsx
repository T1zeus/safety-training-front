import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  HomeOutlined,
  PlayCircleOutlined,
  FileTextOutlined,
  UserOutlined,
  KeyOutlined,
  LogoutOutlined,
  DownOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Dropdown, Modal, Form, Input, message, Drawer, Button } from 'antd';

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

function MainLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);
  const [passwordForm] = Form.useForm();
  const navigate = useNavigate();
  const location = useLocation();

  // 注意：登录检查由 ProtectedRoute 组件处理，这里不需要再次检查

  const userInfo = JSON.parse(localStorage.getItem('user_info') || '{"name": "用户", "is_admin": false}');
  // 根据 is_admin 字段判断是否为管理员（支持多种格式）
  const isAdmin = userInfo.is_admin === true || userInfo.is_admin === 1 || userInfo.is_admin === 'true' || userInfo.is_admin === '1';

  // 基础菜单项
  const baseItems = [
    getItem('首页', '/', <HomeOutlined />),
    getItem('我的学习', '/my-learning', <PlayCircleOutlined />),
    getItem('学习记录', '/learning-record', <FileTextOutlined />),
  ];

  // 如果是管理员，添加员工管理菜单
  const items = isAdmin 
    ? [...baseItems, getItem('员工管理', '/user-management', <UserOutlined />)]
    : baseItems;

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileMenuVisible(false);
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMenuClick = ({ key }) => {
    navigate(key);
    if (isMobile) {
      setMobileMenuVisible(false);
    }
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

  const handleLogout = () => {
    Modal.confirm({
      title: '确认退出',
      content: '确定要退出登录吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        // 使用 authService 清除所有认证信息
        authService.clearToken();
        message.success('已退出登录');
        navigate('/login');
      },
    });
  };

  // 移动端菜单
  const mobileMenu = (
    <Menu
      theme="dark"
      selectedKeys={[location.pathname]}
      mode="inline"
      items={items}
      onClick={handleMenuClick}
      className="main-menu"
    />
  );

  return (
    <Layout className={`main-layout ${collapsed ? 'ant-layout-sider-collapsed' : ''} ${isMobile ? 'mobile-layout' : ''}`}>
      {/* 桌面端侧边栏 */}
      {!isMobile && (
        <Sider 
          collapsible 
          collapsed={collapsed} 
          onCollapse={(value) => setCollapsed(value)}
          width={240}
          className="main-sider"
          trigger={null}
        >
          <div className="sider-logo">
            <img src={LogoImg} alt="logo" className="logo-img" />
            {!collapsed && (
              <span className="logo-text">
                安全培训平台
              </span>
            )}
          </div>
          <Menu
            theme="dark"
            selectedKeys={[location.pathname]}
            mode="inline"
            items={items}
            onClick={handleMenuClick}
            className="main-menu"
          />
          <div 
            className="sider-trigger"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? '→' : '←'}
          </div>
        </Sider>
      )}

      {/* 移动端顶部栏 */}
      {isMobile && (
        <div className="mobile-header">
          <Button
            type="text"
            icon={<MenuOutlined />}
            onClick={() => setMobileMenuVisible(true)}
            className="mobile-menu-trigger"
          />
          <div className="mobile-logo">
            <img src={LogoImg} alt="logo" className="logo-img" />
            <span className="logo-text">安全培训平台</span>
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
            </div>
          </Dropdown>
        </div>
      )}

      {/* 移动端抽屉菜单 */}
      {isMobile && (
        <Drawer
          title="菜单"
          placement="left"
          onClose={() => setMobileMenuVisible(false)}
          open={mobileMenuVisible}
          styles={{ body: { padding: 0 } }}
          size={240}
        >
          {mobileMenu}
        </Drawer>
      )}

      <Layout className="main-content-layout">
        {/* 桌面端 Header */}
        {!isMobile && (
          <Header className="main-header">
            <div className="header-title">
              安全培训系统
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
                <span className="user-name">{userInfo.name || '用户'}</span>
                <DownOutlined className="user-dropdown-icon" />
              </div>
            </Dropdown>
          </Header>
        )}
        <Content className="main-content">
          <div className="content-wrapper">
            {children}
          </div>
        </Content>
        <Footer className="main-footer">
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

export default MainLayout;

