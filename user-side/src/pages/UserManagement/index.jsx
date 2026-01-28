import { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  message, 
  Space, 
  Tag,
  Card,
  Switch,
} from 'antd';
import { EditOutlined, UserOutlined } from '@ant-design/icons';

import './index.less';
import { userService } from '../../services/user';

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    loadUsers(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadUsers = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      // 获取当前登录用户信息
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      const owner = userInfo.owner;
      const isAdmin = userInfo.is_admin === true || userInfo.is_admin === 1 || userInfo.is_admin === 'true' || userInfo.is_admin === '1';
      
      // 判断用户类型：
      // 1. 系统管理员：owner === 'built-in' && is_admin === true → 显示全部用户（不传 owner）
      // 2. 企业管理员：owner !== 'built-in' && is_admin === true → 只显示本企业用户（传 owner）
      // 3. 员工：其他情况 → 没有权限
      const isSystemAdmin = owner === 'built-in' && isAdmin;
      const isEnterpriseAdmin = owner && owner !== 'built-in' && isAdmin;
      
      if (!isSystemAdmin && !isEnterpriseAdmin) {
        message.error('您没有权限查看此页面');
        setUsers([]);
        return;
      }
      
      // 构建请求参数
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      // ========== 关键修复：系统管理员不传 owner 参数，确保显示全部用户 ==========
      // 只有企业管理员才传递 owner 参数，系统管理员不传 owner 以显示全部用户
      if (isEnterpriseAdmin) {
        params.owner = owner;
      }
      // 系统管理员明确不传 owner 参数，确保后端返回所有用户
      
      // ========== 关键修复：系统管理员应该获取更多数据，或者增加 pageSize ==========
      // 如果用户总数可能超过默认 pageSize，系统管理员应该使用更大的 pageSize
      // 或者需要支持分页加载所有数据
      if (isSystemAdmin && page === 1) {
        // 系统管理员首次加载时，使用更大的 pageSize 或获取所有数据
        // 注意：这里可以根据实际情况调整，如果用户总数很多，可能需要分页加载
        params.page_size = 100; // 临时增加 pageSize，确保能获取到所有用户
      }
      
      // 根据 API 文档：GET /api/v1/user
      const response = await userService.getUserList(params);
      
      // 处理响应数据 - 根据 API 文档，响应格式为 { page_info: {...}, rows: [...] }
      let responseData = [];
      let total = 0;
      
      if (response.data && typeof response.data === 'object') {
        // 根据 API 文档，响应结构为 { page_info: { page, page_size, total, page_count }, rows: [...] }
        responseData = response.data.rows || [];
        
        // ========== 关键修复：系统管理员不应该在前端过滤数据 ==========
        // 如果后端不支持 owner 参数筛选，在前端过滤数据
        // 但系统管理员不应该被过滤，因为后端应该返回所有用户
        if (isEnterpriseAdmin && owner && owner !== 'built-in') {
          responseData = responseData.filter(user => {
            const userOwner = user.owner || user.organization;
            return userOwner === owner;
          });
        }
        // 系统管理员不进行前端过滤，直接使用后端返回的所有数据
        
        // 从 page_info 获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          // 如果后端支持 owner 参数筛选，直接使用 page_info.total
          // 如果不支持，需要重新计算过滤后的总数
          total = response.data.page_info.total;
          
          // ========== 关键修复：系统管理员应该使用后端返回的真实总数 ==========
          // 如果过滤后数据量变化，说明后端不支持筛选，使用过滤后的数量
          // 但系统管理员不应该被过滤，所以直接使用后端返回的总数
          if (isEnterpriseAdmin && owner && owner !== 'built-in' && responseData.length !== response.data.page_info.total) {
            // 需要重新获取总数，或者使用过滤后的数量
            // 这里先使用过滤后的数量，如果需要准确的分页，需要后端支持 owner 参数
            total = responseData.length;
          }
          // 系统管理员直接使用后端返回的总数
        } else {
          // 如果没有 page_info，使用过滤后的 rows 的长度作为总数
          total = responseData.length || 0;
        }
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      // 根据 API 文档，返回字段：id, name, display_name, owner, is_admin, blocked, created_at, updated_at
      const usersData = responseData.map((user) => {
        const isAdmin = user.is_admin === true || user.is_admin === 1 || user.is_admin === 'true' || user.is_admin === '1';
        return {
          id: user.id || user.name, // 用户ID或用户名作为唯一标识
          username: user.name, // 用户名
          name: user.display_name || user.name, // 显示名称（昵称）
          owner: user.owner || owner || '', // 所属组织
          isAdmin: isAdmin, // 是否管理员
          status: user.blocked ? 'inactive' : 'active', // 状态
          createTime: user.created_at || '-', // 创建时间
          updatedAt: user.updated_at || '-', // 更新时间
        };
      });

      setUsers(usersData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载用户列表失败');
      setUsers([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (record) => {
    setEditingUser(record);
    try {
      // 获取用户详情
      // 根据 API 文档，返回字段：id, name, display_name, owner, is_admin, blocked, created_at, updated_at
      const owner = record.owner;
      if (!owner) {
        throw new Error('缺少所属组织信息');
      }
      const response = await userService.getUserDetail(owner, record.username);
      const userData = response.data || {};
      
      form.setFieldsValue({
        username: userData.name || record.username,
        name: userData.display_name || userData.name || record.name,
        blocked: userData.blocked || record.status === 'inactive',
      });
      setModalVisible(true);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      form.setFieldsValue({
        username: record.username,
        name: record.name,
        blocked: record.status === 'inactive',
      });
      setModalVisible(true);
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (!editingUser) {
        message.warning('用户创建功能暂不支持，用户将通过 OAuth2 登录时自动创建');
        return;
      }
      
      // 根据 API 文档，只支持更新 blocked 字段
      const updateParams = {
        blocked: values.blocked || false,
      };
      
      const owner = editingUser.owner;
      if (!owner) {
        message.error('缺少所属组织信息');
        return;
      }
      await userService.updateUser(owner, editingUser.username, updateParams);
      message.success('更新成功');
      setModalVisible(false);
      form.resetFields();
      loadUsers(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || '更新失败');
    }
  };

  const columns = [
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '昵称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '所属组织',
      dataIndex: 'owner',
      key: 'owner',
    },
    {
      title: '角色',
      dataIndex: 'isAdmin',
      key: 'isAdmin',
      render: (isAdmin) => (
        <Tag color={isAdmin ? 'red' : 'blue'}>
          {isAdmin ? '管理员' : '员工'}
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
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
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
                  <Tag color={user.isAdmin ? 'red' : 'blue'} className="role-tag">
                    {user.isAdmin ? '管理员' : '员工'}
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
                <span className="detail-label">所属组织：</span>
                <span className="detail-value">{user.owner || '-'}</span>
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
        {/* 注意：根据 API 文档，没有创建用户接口，用户通过 OAuth2 登录时自动创建 */}
        {/* <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} className="add-user-btn">
          {isMobile ? '添加' : '添加用户'}
        </Button> */}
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
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: (page, pageSize) => {
              loadUsers(page, pageSize);
            },
          }}
          scroll={{ x: 'max-content' }}
        />
      )}

      {/* 编辑用户弹窗 - 注意：根据 API 文档，没有创建用户接口，只支持编辑 */}
      <Modal
        title="编辑用户"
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
            <Input placeholder="请输入用户名" disabled={true} />
          </Form.Item>
          <Form.Item
            name="name"
            label="昵称（显示名称）"
            rules={[{ required: true, message: '请输入昵称' }]}
          >
            <Input placeholder="请输入昵称" disabled={true} />
          </Form.Item>
          <Form.Item
            name="blocked"
            label="状态"
            valuePropName="checked"
          >
            <Switch checkedChildren="禁用" unCheckedChildren="启用" />
          </Form.Item>
          <div style={{ padding: '12px', background: '#f5f5f5', borderRadius: 4, marginTop: 16 }}>
            <p style={{ margin: 0, color: '#666', fontSize: '12px' }}>
              注意：根据 API 文档，只能修改用户的禁用状态（blocked）。用户名和昵称不可修改。
            </p>
          </div>
        </Form>
      </Modal>
    </div>
  );
}

export default UserManagement;

