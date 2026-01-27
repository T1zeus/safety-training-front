import { useState, useEffect, Fragment } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  Breadcrumb,
  Switch,
} from 'antd';
import { EditOutlined, SearchOutlined, ArrowLeftOutlined } from '@ant-design/icons';

import './index.less';
import { userService } from '../../services/user.js';
import { organizationService } from '../../services/organization.js';

const { Search } = Input;

function Employees() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const organizationName = searchParams.get('organization'); // 组织唯一标识符

  const [organization, setOrganization] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    // 只在 organizationName 变化时加载
    if (organizationName) {
      loadOrganization();
      loadUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationName]);

  const loadOrganization = async () => {
    try {
      const response = await organizationService.getOrganizationDetail(organizationName);
      const orgData = response.data || {};
      
      setOrganization({
        name: orgData.display_name || orgData.name,
        code: orgData.name,
      });
    } catch (error) {
      message.error(error.message || '加载组织信息失败');
      setOrganization({
        name: organizationName,
        code: organizationName,
      });
    }
  };

  const loadUsers = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      // 根据组织获取用户列表
      const response = await userService.getUserList({
        page,
        page_size: pageSize,
        organization: organizationName, // 如果后端支持按组织筛选
      });
      
      // 处理响应数据 - 根据 API 文档，响应格式为 { page_info: {...}, rows: [...] }
      let responseData = [];
      let total = 0;
      
      if (response.data && typeof response.data === 'object') {
        // 根据 API 文档，响应结构为 { page_info: { page, page_size, total, page_count }, rows: [...] }
        responseData = response.data.rows || [];
        
        // 从 page_info 获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          // 如果没有 page_info，使用 rows 的长度作为总数（兼容处理）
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
          owner: user.owner || organizationName, // 所属组织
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

  // 注意：根据 API 文档，没有创建用户接口，用户通过 OAuth2 登录时自动创建
  // const handleAdd = () => {
  //   setEditingUser(null);
  //   form.resetFields();
  //   setModalVisible(true);
  // };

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

  // 注意：根据 API 文档，没有删除用户接口，已移除删除功能
  // const handleDelete = async (username) => {
  //   ...
  // };

  const handleSubmit = async (values) => {
    try {
      // 根据 API 文档，只支持更新用户（blocked 字段）
      if (!editingUser) {
        message.warning('用户创建功能暂不支持，用户将通过 OAuth2 登录时自动创建');
        return;
      }
      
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

  // 根据搜索文本过滤用户
  const filteredUsers = users.filter(user => {
    if (!searchText) return true;
    const searchLower = searchText.toLowerCase();
    return (
      (user.username && user.username.toLowerCase().includes(searchLower)) ||
      (user.name && user.name.toLowerCase().includes(searchLower)) ||
      (user.owner && user.owner.toLowerCase().includes(searchLower))
    );
  });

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
          {/* 注意：根据 API 文档，没有删除用户接口，已移除删除功能 */}
          {/* 如果需要禁用用户，可以通过编辑功能设置 blocked=true */}
          {/* <Popconfirm
            title="确定要禁用这个用户吗？"
            onConfirm={() => handleDelete(record.username)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              禁用
            </Button>
          </Popconfirm> */}
        </Space>
      ),
    },
  ];

  if (!organizationName) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <p>请先选择组织</p>
          <Button onClick={() => navigate('/companies')}>
            返回企业列表
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Fragment>
      <Card className="admin-employees-card">
        <Breadcrumb
          items={[
            { title: '企业管理', onClick: () => navigate('/companies'), style: { cursor: 'pointer' } },
            { title: organization?.name || organizationName },
            { title: '员工管理' },
          ]}
          style={{ marginBottom: 16 }}
        />

        <div className="page-header" style={{ marginBottom: 24 }}>
          <div>
            <Button 
              type="text" 
              icon={<ArrowLeftOutlined />} 
              onClick={() => navigate(`/companies`)}
              style={{ marginBottom: 16 }}
            >
              返回企业详情
            </Button>
            <h2>{organization?.name || organizationName} - 员工管理</h2>
          </div>
          {/* 注意：根据 API 文档，没有创建用户接口，用户通过 OAuth2 登录时自动创建 */}
          {/* <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            添加用户
          </Button> */}
        </div>

        <div style={{ marginBottom: 16 }}>
          <Search
            placeholder="搜索用户名、昵称或所属组织"
            allowClear
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onSearch={(value) => setSearchText(value)}
          />
        </div>

        <Table
          columns={columns}
          dataSource={filteredUsers}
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
        />
      </Card>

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
        width={600}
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
    </Fragment>
  );
}

export default Employees;

