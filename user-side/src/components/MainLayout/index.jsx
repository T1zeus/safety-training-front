import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  HomeOutlined,
  FileTextOutlined,
  UserOutlined,
  LogoutOutlined,
  DownOutlined,
  MenuOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Dropdown, Modal, message, Button } from 'antd';

import './index.less';
import LogoImg from '/vite.svg';
import AvatarImg from '/avatar.png';
import { authService } from '../../services/auth';
import { getUserInfo, isAdmin, isSystemAdmin } from '../../utils/authHelpers';
import { BREAKPOINTS, SIDER_WIDTH } from '../../utils/constants';

const { Header, Content, Footer, Sider } = Layout;

function MainLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < BREAKPOINTS.MOBILE);
  const navigate = useNavigate();
  const location = useLocation();

  // 登录检查由 ProtectedRoute 组件处理，这里不需要再次检查

  const userInfo = getUserInfo();
  const userIsAdmin = isAdmin(userInfo); // 用于显示员工管理、学习记录、考试记录（系统管理员和企业管理员都能看到）
  const userIsSystemAdmin = isSystemAdmin(userInfo); // 用于显示管理后台入口（只有系统管理员能看到）

  // 基础菜单项
  const baseItems = [
    { key: '/', label: '首页', icon: <HomeOutlined /> },
  ];

  // 如果是管理员，添加员工管理、学习记录、考试记录菜单
  const items = userIsAdmin
    ? [
        ...baseItems,
        { key: '/user-management', label: '员工管理', icon: <UserOutlined /> },
        { key: '/learning-records', label: '学习记录', icon: <FileTextOutlined /> },
        { key: '/exam-records', label: '考试记录', icon: <FileTextOutlined /> },
      ]
    : baseItems;

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < BREAKPOINTS.MOBILE);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  // 用户下拉菜单
  const userMenuItems = [
    // 仅系统管理员显示"管理后台"入口
    ...(userIsSystemAdmin ? [{
      key: 'admin',
      icon: <SettingOutlined />,
      label: '管理后台',
    }] : []),
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
    },
  ];

  const handleUserMenuClick = ({ key }) => {
    if (key === 'logout') {
      handleLogout();
    } else if (key === 'admin') {
      navigate('/admin/companies');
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
        } catch {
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

  // 移动端菜单项（转换为 Dropdown 格式）
  const mobileMenuItems = items.map(item => ({
    key: item.key,
    icon: item.icon,
    label: item.label,
  }));

  return (
    <Layout className={`main-layout ${collapsed ? 'ant-layout-sider-collapsed' : ''} ${isMobile ? 'mobile-layout' : ''}`}>
      {/* 桌面端侧边栏 */}
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={(value) => setCollapsed(value)}
          width={SIDER_WIDTH.EXPANDED}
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
          <Dropdown
            menu={{
              items: mobileMenuItems,
              onClick: handleMenuClick,
              selectedKeys: [location.pathname],
            }}
            placement="bottomLeft"
            trigger={['click']}
          >
            <Button
              type="text"
              icon={<MenuOutlined />}
              className="mobile-menu-trigger"
            />
          </Dropdown>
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
                <span className="user-name">{userInfo.display_name || userInfo.name || '用户'}</span>
                <DownOutlined className="user-dropdown-icon" />
              </div>
            </Dropdown>
          </Header>
        )}
        <Content className="main-content">
            {children}
        </Content>
        <Footer className="main-footer">
          © {new Date().getFullYear()} BUGBANK（www.bugbank.cn）版权所有
        </Footer>
      </Layout>
    </Layout>
  );
}

export default MainLayout;

