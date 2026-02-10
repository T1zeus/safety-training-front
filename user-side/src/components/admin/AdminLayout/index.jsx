import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  VideoCameraOutlined,
  FileTextOutlined,
  LogoutOutlined,
  DownOutlined,
  BankOutlined,
  AppstoreOutlined,
  QuestionCircleOutlined,
  HistoryOutlined,
  BookOutlined,
  HomeOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Dropdown, Modal, message } from 'antd';

import './index.less';
import LogoImg from '/vite.svg';
import AvatarImg from '/avatar.png';
import { authService } from '../../../services/auth';
import { getUserInfo } from '../../../utils/authHelpers';

const { Header, Content, Footer, Sider } = Layout;

// 菜单项配置
const items = [
  { key: '/admin/companies', icon: <BankOutlined />, label: '企业管理' },
  { key: '/admin/categories', icon: <AppstoreOutlined />, label: '分类管理' },
  { key: '/admin/videos', icon: <VideoCameraOutlined />, label: '课程管理' },
  { key: '/admin/questions', icon: <QuestionCircleOutlined />, label: '题库管理' },
  { key: '/admin/exams', icon: <FileTextOutlined />, label: '考试管理' },
  { key: '/admin/exam-records', icon: <HistoryOutlined />, label: '考试记录' },
  { key: '/admin/learning-records', icon: <BookOutlined />, label: '学习记录' },
];

function AdminLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // 注意：登录检查由 ProtectedRoute 组件处理，这里不需要再次检查

  // 使用工具函数获取用户信息
  const userInfo = getUserInfo();

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  // 用户下拉菜单
  const userMenuItems = [
    {
      key: 'back-to-user',
      icon: <HomeOutlined />,
      label: '返回用户端',
    },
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
    } else if (key === 'back-to-user') {
      navigate('/');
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

  return (
    <Layout className={`admin-layout ${collapsed ? 'ant-layout-sider-collapsed' : ''}`}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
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
              <span className="user-name">{userInfo.display_name || userInfo.name || '管理员'}</span>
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
    </Layout>
  );
}

export default AdminLayout;

