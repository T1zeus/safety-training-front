import { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select, 
  message, 
  Space, 
  Popconfirm,
  Tag,
  Card,
  Descriptions
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, KeyOutlined, UserOutlined, MailOutlined } from '@ant-design/icons';

import './index.less';

const { Option } = Select;

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [resetPasswordModalVisible, setResetPasswordModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [form] = Form.useForm();
  const [resetPasswordForm] = Form.useForm();

  useEffect(() => {
    loadUsers();
  }, []);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadUsers = () => {
    setLoading(true);
    try {
      const savedUsers = localStorage.getItem('user_list');
      if (savedUsers) {
        setUsers(JSON.parse(savedUsers));
      } else {
        // 初始化模拟数据
        const mockUsers = [
          { id: 1, username: 'zhangsan', name: '张三', role: 'user', email: 'zhangsan@example.com', status: 'active' },
          { id: 2, username: 'lisi', name: '李四', role: 'user', email: 'lisi@example.com', status: 'active' },
          { id: 3, username: 'admin', name: '管理员', role: 'admin', email: 'admin@example.com', status: 'active' },
        ];
        localStorage.setItem('user_list', JSON.stringify(mockUsers));
        setUsers(mockUsers);
      }
    } catch (error) {
      message.error('加载用户列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingUser(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingUser(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = (id) => {
    try {
      const newUsers = users.filter(user => user.id !== id);
      localStorage.setItem('user_list', JSON.stringify(newUsers));
      setUsers(newUsers);
      message.success('删除成功');
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleResetPassword = (record) => {
    setEditingUser(record);
    resetPasswordForm.resetFields();
    setResetPasswordModalVisible(true);
  };

  const handleSubmit = (values) => {
    try {
      if (editingUser) {
        const newUsers = users.map(user => 
          user.id === editingUser.id ? { ...user, ...values } : user
        );
        localStorage.setItem('user_list', JSON.stringify(newUsers));
        setUsers(newUsers);
        message.success('更新成功');
      } else {
        // 检查用户名是否已存在
        const existingUser = users.find(user => user.username === values.username);
        if (existingUser) {
          message.error('用户名已存在');
          return;
        }

        const newUser = {
          id: Date.now(),
          ...values,
          status: 'active',
        };
        const newUsers = [...users, newUser];
        localStorage.setItem('user_list', JSON.stringify(newUsers));
        setUsers(newUsers);
        message.success('创建成功');
      }
      setModalVisible(false);
      form.resetFields();
    } catch (error) {
      message.error(editingUser ? '更新失败' : '创建失败');
    }
  };

  const handleResetPasswordSubmit = (values) => {
    try {
      message.success('密码重置成功');
      setResetPasswordModalVisible(false);
      resetPasswordForm.resetFields();
    } catch (error) {
      message.error('密码重置失败');
    }
  };

  const columns = [
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role) => (
        <Tag color={role === 'admin' ? 'red' : 'blue'}>
          {role === 'admin' ? '管理员' : '普通用户'}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>
          {status === 'active' ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
          <Button 
            type="link" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button 
            type="link" 
            icon={<KeyOutlined />} 
            onClick={() => handleResetPassword(record)}
          >
            重置密码
          </Button>
          <Popconfirm
            title="确定要删除这个用户吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 移动端卡片布局
  const renderMobileView = () => {
    return (
      <div className="user-cards">
        {users.map((user) => (
          <Card key={user.id} className="user-card" hoverable>
            <div className="user-card-header">
              <div className="user-info">
                <div className="user-name-row">
                  <UserOutlined className="user-icon" />
                  <span className="user-name-text">{user.name}</span>
                  <Tag color={user.role === 'admin' ? 'red' : 'blue'} className="role-tag">
                    {user.role === 'admin' ? '管理员' : '普通用户'}
                  </Tag>
                </div>
                <div className="user-username">@{user.username}</div>
              </div>
              <Tag color={user.status === 'active' ? 'green' : 'default'} className="status-tag">
                {user.status === 'active' ? '启用' : '禁用'}
              </Tag>
            </div>
            <div className="user-card-body">
              <div className="user-detail-item">
                <MailOutlined className="detail-icon" />
                <span className="detail-label">邮箱：</span>
                <span className="detail-value">{user.email}</span>
              </div>
            </div>
            <div className="user-card-actions">
              <Button 
                type="link" 
                icon={<EditOutlined />} 
                onClick={() => handleEdit(user)}
                className="action-btn"
              >
                编辑
              </Button>
              <Button 
                type="link" 
                icon={<KeyOutlined />} 
                onClick={() => handleResetPassword(user)}
                className="action-btn"
              >
                重置密码
              </Button>
              <Popconfirm
                title="确定要删除这个用户吗？"
                onConfirm={() => handleDelete(user.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button type="link" danger icon={<DeleteOutlined />} className="action-btn">
                  删除
                </Button>
              </Popconfirm>
            </div>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className={`user-management ${isMobile ? 'mobile-view' : ''}`}>
      <div className="page-header">
        <h2>用户管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} className="add-user-btn">
          {isMobile ? '添加' : '添加用户'}
        </Button>
      </div>

      {isMobile ? (
        <div className="mobile-table-container">
          {loading ? (
            <div className="loading-container">加载中...</div>
          ) : users.length === 0 ? (
            <div className="empty-container">暂无用户数据</div>
          ) : (
            renderMobileView()
          )}
        </div>
      ) : (
        <Table
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          scroll={{ x: 'max-content' }}
        />
      )}

      {/* 添加/编辑用户弹窗 */}
      <Modal
        title={editingUser ? '编辑用户' : '添加用户'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="确认"
        cancelText="取消"
        width={isMobile ? '90%' : 600}
        className="user-modal"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input placeholder="请输入用户名" disabled={!!editingUser} />
          </Form.Item>
          <Form.Item
            name="name"
            label="姓名"
            rules={[{ required: true, message: '请输入姓名' }]}
          >
            <Input placeholder="请输入姓名" />
          </Form.Item>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入正确的邮箱格式' },
            ]}
          >
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select placeholder="请选择角色">
              <Option value="user">普通用户</Option>
              <Option value="admin">管理员</Option>
            </Select>
          </Form.Item>
          {!editingUser && (
            <Form.Item
              name="password"
              label="密码"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password placeholder="请输入密码" />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* 重置密码弹窗 */}
      <Modal
        title="重置密码"
        open={resetPasswordModalVisible}
        onCancel={() => {
          setResetPasswordModalVisible(false);
          resetPasswordForm.resetFields();
        }}
        onOk={() => resetPasswordForm.submit()}
        okText="确认"
        cancelText="取消"
        width={isMobile ? '90%' : 520}
        className="user-modal"
      >
        <Form
          form={resetPasswordForm}
          layout="vertical"
          onFinish={handleResetPasswordSubmit}
        >
          <Form.Item
            name="password"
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
            dependencies={['password']}
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="请再次输入密码" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default UserManagement;

