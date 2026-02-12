import { useState, useEffect, useMemo, useCallback } from 'react';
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
import { userService } from '../../../services/user.js';
import { organizationService } from '../../../services/organization.js';

const { Search } = Input;

// 工具函数：将各种类型转换为布尔值
const toBoolean = (value) => {
  return value === true || value === 1 || value === 'true' || value === '1';
};

// 工具函数：转换用户数据格式
const transformUserData = (user, organizationName) => {
  return {
    id: user.id || user.name,
    username: user.name,
    name: user.display_name || user.name,
    owner: user.owner || organizationName,
    isAdmin: toBoolean(user.is_admin),
    status: user.blocked ? 'inactive' : 'active',
    createTime: user.created_at || '-',
    updatedAt: user.updated_at || '-',
  };
};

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
    if (organizationName) {
      loadOrganization();
      loadUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationName]);

  const loadOrganization = useCallback(async () => {
    try {
      const response = await organizationService.getOrganizationDetail(organizationName);
      const orgData = response.data || {};

      setOrganization({
        name: orgData.display_name || orgData.name,
        code: orgData.name,
      });
    } catch {
      message.error('加载组织信息失败');
      setOrganization({
        name: organizationName,
        code: organizationName,
      });
    }
  }, [organizationName]);

  const loadUsers = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await userService.getUserList({
        page,
        page_size: pageSize,
        owner: organizationName,
      });

      let responseData = [];
      let total = 0;

      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || [];

        if (organizationName) {
          responseData = responseData.filter(user => {
            const userOwner = user.owner || user.organization;
            return userOwner === organizationName;
          });
        }

        if (response.data.page_info?.total !== undefined) {
          total = response.data.page_info.total;
          if (organizationName && responseData.length !== response.data.page_info.total) {
            total = responseData.length;
          }
        } else {
          total = responseData.length || 0;
        }
      }

      const usersData = responseData.map(user => transformUserData(user, organizationName));

      setUsers(usersData);
      setPagination({ current: page, pageSize, total });
    } catch {
      message.error('加载用户列表失败');
      setUsers([]);
      setPagination({ current: page, pageSize, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [organizationName]);

  // 公共函数：设置表单值（延迟执行以等待 Form 挂载）
  const setFormValues = useCallback((values) => {
    setTimeout(() => form.setFieldsValue(values), 0);
  }, [form]);

  // 公共函数：重置模态框
  const resetModal = useCallback(() => {
    setModalVisible(false);
    form.resetFields();
  }, [form]);

  const handleEdit = useCallback(async (record) => {
    setEditingUser(record);
    setModalVisible(true);

    try {
      const owner = record.owner;
      if (!owner) {
        throw new Error('缺少所属组织信息');
      }
      const response = await userService.getUserDetail(owner, record.username);
      const userData = response.data || {};

      setFormValues({
        blocked: userData.blocked || record.status === 'inactive',
      });
    } catch {
      setFormValues({
        blocked: record.status === 'inactive',
      });
    }
  }, [setFormValues]);

  const handleSubmit = useCallback(async (values) => {
    if (!editingUser) {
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

    try {
      await userService.updateUser(owner, editingUser.username, updateParams);
      message.success('更新成功');
      resetModal();
      loadUsers(pagination.current, pagination.pageSize);
    } catch {
      message.error('更新失败');
    }
  }, [editingUser, pagination, resetModal, loadUsers]);

  // 使用 useMemo 缓存过滤后的用户列表
  const filteredUsers = useMemo(() => {
    if (!searchText) return users;
    const searchLower = searchText.toLowerCase();
    return users.filter(user => {
      return (
        (user.username && user.username.toLowerCase().includes(searchLower)) ||
        (user.name && user.name.toLowerCase().includes(searchLower)) ||
        (user.owner && user.owner.toLowerCase().includes(searchLower))
      );
    });
  }, [users, searchText]);

  // 使用 useMemo 缓存 columns 定义
  const columns = useMemo(() => [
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
      render: (isAdmin, record) => {
        // 判断角色类型
        if (record.owner === 'built-in') {
          return <Tag color="red">系统管理员</Tag>;
        } else if (isAdmin) {
          return <Tag color="orange">企业管理员</Tag>;
        } else {
          return <Tag color="blue">员工</Tag>;
        }
      },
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
  ], [handleEdit]);

  if (!organizationName) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <p>请先选择组织</p>
          <Button onClick={() => navigate('/admin/companies')}>
            返回企业列表
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card className="admin-employees-card">
        <Breadcrumb
          items={[
            { title: '企业管理', onClick: () => navigate('/admin/companies'), style: { cursor: 'pointer' } },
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
              onClick={() => navigate(`/admin/companies`)}
              style={{ marginBottom: 16 }}
            >
              返回企业详情
            </Button>
            <h2>{organization?.name || organizationName} - 员工管理</h2>
          </div>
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

      <Modal
        title="编辑用户"
        open={modalVisible}
        onCancel={resetModal}
        onOk={() => form.submit()}
        okText="确认"
        cancelText="取消"
        width={500}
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
    </>
  );
}

export default Employees;

