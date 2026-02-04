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
import { getUserInfo, isAdmin, isSystemAdmin, isEnterpriseAdmin } from '../../utils/authHelpers';
import { PAGE_SIZE, BREAKPOINTS } from '../../utils/constants';
import { extractDataList, extractPageInfo } from '../../utils/dataHelpers';

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < BREAKPOINTS.MOBILE);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: PAGE_SIZE.DEFAULT,
    total: 0,
  });

  useEffect(() => {
    loadUsers(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < BREAKPOINTS.MOBILE);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadUsers = async (page = 1, pageSize = PAGE_SIZE.DEFAULT) => {
    setLoading(true);
    try {
      // 获取当前登录用户信息
      const userInfo = getUserInfo();
      const owner = userInfo?.owner;

      // 判断用户类型
      const isSystemAdminValue = isSystemAdmin();
      const isEnterpriseAdminValue = isEnterpriseAdmin();

      if (!isSystemAdminValue && !isEnterpriseAdminValue) {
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

      // 只有企业管理员才传递 owner 参数，系统管理员不传 owner 以显示全部用户
      if (isEnterpriseAdminValue) {
        params.owner = owner;
      }

      // 系统管理员首次加载时，使用更大的 pageSize 获取所有用户
      if (isSystemAdminValue && page === 1) {
        params.page_size = PAGE_SIZE.LARGE;
      }
      
      // 根据 API 文档：GET /api/v1/user
      const response = await userService.getUserList(params);

      // 使用工具函数提取数据和分页信息
      const responseData = extractDataList(response);
      const pageInfo = extractPageInfo(response);
      let total = pageInfo.total;

      // 如果后端不支持 owner 参数筛选，在前端过滤数据
      let filteredData = responseData;
      if (isEnterpriseAdminValue && owner && owner !== 'built-in') {
        filteredData = responseData.filter(user => {
          const userOwner = user.owner || user.organization;
          return userOwner === owner;
        });
        // 如果过滤后数据量变化，使用过滤后的数量
        if (filteredData.length !== total) {
          total = filteredData.length;
        }
      }

      // 转换数据格式：后端格式 -> 前端格式
      const usersData = filteredData.map((user) => {
        return {
          id: user.id || user.name,
          username: user.name,
          name: user.display_name || user.name,
          owner: user.owner || owner || '',
          isAdmin: isAdmin(user),
          status: user.blocked ? 'inactive' : 'active',
          createTime: user.created_at || '-',
          updatedAt: user.updated_at || '-',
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
    // 先打开 Modal，等 Form 挂载后再设置值
    setModalVisible(true);

    try {
      // 获取用户详情
      // 根据 API 文档，返回字段：id, name, display_name, owner, is_admin, blocked, created_at, updated_at
      const owner = record.owner;
      if (!owner) {
        throw new Error('缺少所属组织信息');
      }
      const response = await userService.getUserDetail(owner, record.username);
      const userData = response.data || {};

      // 使用 setTimeout 确保 Modal 和 Form 已经挂载到 DOM
      setTimeout(() => {
        form.setFieldsValue({
          blocked: userData.blocked || record.status === 'inactive',
        });
      }, 0);
    } catch {
      // 如果获取详情失败，使用列表中的数据
      setTimeout(() => {
        form.setFieldsValue({
          blocked: record.status === 'inactive',
        });
      }, 0);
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
        width={isMobile ? '90%' : 500}
        className="user-modal"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="blocked"
            label="状态"
            valuePropName="checked"
          >
            <Switch checkedChildren="禁用" unCheckedChildren="启用" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default UserManagement;

