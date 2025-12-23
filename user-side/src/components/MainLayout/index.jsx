import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  HomeOutlined,
  PlayCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Layout, Menu } from 'antd';

import './index.less';
import LogoImg from '/vite.svg';
import AvatarImg from '/avatar.png';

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
  getItem('首页', '/', <HomeOutlined />),
  getItem('我的学习', '/my-learning', <PlayCircleOutlined />),
  getItem('学习记录', '/learning-record', <FileTextOutlined />),
];

function MainLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const userInfo = JSON.parse(localStorage.getItem('user_info') || '{"name": "赵子龙"}');

  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  return (
    <Layout className={`main-layout ${collapsed ? 'ant-layout-sider-collapsed' : ''}`}>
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
      <Layout className="main-content-layout">
        <Header className="main-header">
          <div className="header-title">
            安全培训系统
          </div>
          <div className="header-user">
            <img 
              src={AvatarImg} 
              alt="avatar" 
              className="user-avatar"
            />
            <span className="user-name">{userInfo.name || '用户'}</span>
          </div>
        </Header>
        <Content className="main-content">
          <div className="content-wrapper">
            {children}
          </div>
        </Content>
        <Footer className="main-footer">
          © {new Date().getFullYear()} BUGBANK（www.bugbank.cn）版权所有
        </Footer>
      </Layout>
    </Layout>
  );
}

export default MainLayout;

