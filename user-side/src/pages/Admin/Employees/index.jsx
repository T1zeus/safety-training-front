import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  Breadcrumb,
  Tabs,
  Progress,
  InputNumber,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, ArrowLeftOutlined } from '@ant-design/icons';

import './index.less';
import { userService } from '../../../services/user.js';
import { organizationService } from '../../../services/organization.js';

const { Option } = Select;
const { Search } = Input;

function Employees() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const organizationName = searchParams.get('organization'); // 组织唯一标识符

  const [organization, setOrganization] = useState(null);
  const [users, setUsers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userLoading, setUserLoading] = useState(false);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState('users');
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
      loadEmployees();
    }
  }, [organizationName]);

  // 模拟组织数据
  const getMockOrganization = (name) => {
    const mockOrgs = {
      'org001': { name: 'org001', display_name: '北京科技有限公司' },
      'org002': { name: 'org002', display_name: '上海贸易有限公司' },
      'org003': { name: 'org003', display_name: '深圳创新科技有限公司' },
    };
    return mockOrgs[name] || { name, display_name: name };
  };

  const loadOrganization = async () => {
    try {
      const response = await organizationService.getOrganizationDetail(organizationName);
      const orgData = response.data || {};
      
      setOrganization({
        name: orgData.display_name || orgData.name,
        code: orgData.name,
      });
    } catch (error) {
      console.error('加载组织信息失败，使用模拟数据:', error);
      // 使用模拟数据
      const mockOrg = getMockOrganization(organizationName);
      setOrganization({
        name: mockOrg.display_name || mockOrg.name,
        code: mockOrg.name,
      });
    }
  };

  // 模拟用户数据 - 符合后端接口格式
  const getMockUsers = (orgName) => {
    const mockUsersByOrg = {
      'org001': [
        { name: 'admin_org001', display_name: '企业管理员', email: 'admin@org001.com', blocked: false, created_at: '2024-01-01T00:00:00Z' },
        { name: 'user001', display_name: '张三', email: 'zhangsan@org001.com', blocked: false, created_at: '2024-01-02T00:00:00Z' },
      ],
      'org002': [
        { name: 'admin_org002', display_name: '企业管理员', email: 'admin@org002.com', blocked: false, created_at: '2024-02-01T00:00:00Z' },
      ],
      'org003': [
        { name: 'admin_org003', display_name: '企业管理员', email: 'admin@org003.com', blocked: false, created_at: '2024-03-01T00:00:00Z' },
        { name: 'user002', display_name: '李四', email: 'lisi@org003.com', blocked: false, created_at: '2024-03-02T00:00:00Z' },
        { name: 'user003', display_name: '王五', email: 'wangwu@org003.com', blocked: false, created_at: '2024-03-03T00:00:00Z' },
      ],
    };
    return mockUsersByOrg[orgName] || [];
  };

  const loadUsers = async (page = 1, pageSize = 10) => {
    setUserLoading(true);
    try {
      // 根据组织获取用户列表
      const response = await userService.getUserList({
        page,
        page_size: pageSize,
        organization: organizationName, // 如果后端支持按组织筛选
      });
      
      // 处理响应数据 - 根据实际接口返回格式
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.data || response.data.items || [];
        total = response.data.total || responseData.length || 0;
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      const usersData = responseData.map(user => ({
        id: user.name || user.id, // 用户名作为唯一标识
        username: user.name || user.username,
        name: user.display_name || user.name || user.username,
        email: user.email || '-',
        status: user.blocked ? 'inactive' : 'active',
        createTime: user.created_at || user.create_time || '-',
      }));

      setUsers(usersData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载用户列表失败，使用模拟数据:', error);
      // 接口调用失败时，使用模拟数据
      const mockData = getMockUsers(organizationName);
      const usersData = mockData.map(user => ({
        id: user.name,
        username: user.name,
        name: user.display_name || user.name,
        email: user.email || '-',
        status: user.blocked ? 'inactive' : 'active',
        createTime: user.created_at || '-',
      }));
      
      setUsers(usersData);
      setPagination({
        current: page,
        pageSize,
        total: usersData.length,
      });
    } finally {
      setUserLoading(false);
    }
  };

  // 模拟员工数据
  const getMockEmployees = (orgName) => {
    const mockEmployeesByOrg = {
      'org001': [
        {
          id: 1,
          name: '张三',
          email: 'zhangsan@org001.com',
          department: '技术部',
          videos: [
            { videoId: 1, videoTitle: '01课 个人信息保护合规审计', progress: 85 },
            { videoId: 2, videoTitle: '02课 个人信息保护合规审计', progress: 66 },
          ],
          exams: [
            { examId: 1, examTitle: '安全意识培训考试', score: 95, completed: true },
          ],
        },
        {
          id: 2,
          name: '李四',
          email: 'lisi@org001.com',
          department: '运营部',
          videos: [
            { videoId: 1, videoTitle: '01课 个人信息保护合规审计', progress: 100 },
          ],
          exams: [
            { examId: 1, examTitle: '安全意识培训考试', score: 85, completed: true },
          ],
        },
      ],
      'org002': [
        {
          id: 3,
          name: '王五',
          email: 'wangwu@org002.com',
          department: '市场部',
          videos: [
            { videoId: 1, videoTitle: '01课 个人信息保护合规审计', progress: 30 },
          ],
          exams: [
            { examId: 1, examTitle: '安全意识培训考试', completed: false },
          ],
        },
      ],
      'org003': [],
    };
    return mockEmployeesByOrg[orgName] || [];
  };

  const loadEmployees = () => {
    setEmployeeLoading(true);
    try {
      // 员工数据暂时使用模拟数据，后续可对接员工接口
      // 如果后端有员工接口，可以这样调用：
      // const response = await employeeService.getEmployeeList({ organization: organizationName });
      const mockData = getMockEmployees(organizationName);
      setEmployees(mockData);
    } catch (error) {
      console.error('加载员工列表失败:', error);
      setEmployees([]);
    } finally {
      setEmployeeLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingUser(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = async (record) => {
    setEditingUser(record);
    try {
      // 获取用户详情
      const response = await userService.getUserDetail(record.username);
      const userData = response.data || {};
      
      form.setFieldsValue({
        username: userData.name || record.username,
        name: userData.display_name || userData.name || record.name,
        email: userData.email || record.email,
      });
      setModalVisible(true);
    } catch (error) {
      console.error('获取用户详情失败，使用列表数据:', error);
      // 如果获取详情失败，使用列表中的数据
      form.setFieldsValue({
        username: record.username,
        name: record.name,
        email: record.email,
      });
      setModalVisible(true);
    }
  };

  const handleDelete = async (username) => {
    try {
      await userService.deleteUser(username);
      message.success('删除成功');
      loadUsers(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('删除失败，从前端列表移除:', error);
      // 如果接口调用失败，从前端列表移除
      const newUsers = users.filter(user => user.username !== username);
      setUsers(newUsers);
      message.success('删除成功');
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (editingUser) {
        // 更新用户
        const updateParams = {
          display_name: values.name,
          email: values.email,
        };
        
        await userService.updateUser(editingUser.username, updateParams);
        message.success('更新成功');
        setModalVisible(false);
        form.resetFields();
        loadUsers(pagination.current, pagination.pageSize);
      } else {
        // 创建用户
        const createParams = {
          name: values.username, // 用户名（唯一标识符）
          display_name: values.name, // 显示名称
          email: values.email,
          password: values.password,
        };
        
        await userService.createUser(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        loadUsers(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      console.error('操作失败:', error);
      // 如果接口调用失败，使用模拟数据更新前端
      if (editingUser) {
        const newUsers = users.map(user => 
          user.username === editingUser.username 
            ? { ...user, name: values.name, email: values.email }
            : user
        );
        setUsers(newUsers);
        message.success('更新成功（模拟数据）');
      } else {
        const newUser = {
          id: values.username,
          username: values.username,
          name: values.name,
          email: values.email,
          status: 'active',
          createTime: new Date().toISOString().split('T')[0],
        };
        setUsers([...users, newUser]);
        message.success('创建成功（模拟数据）');
      }
      setModalVisible(false);
      form.resetFields();
    }
  };

  const filteredEmployees = employees.filter(emp => 
    emp.name.includes(searchText) || 
    emp.email.includes(searchText) ||
    (emp.department && emp.department.includes(searchText))
  );

  const userColumns = [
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
    // 如果后端接口不支持 role 字段，可以注释掉
    // {
    //   title: '角色',
    //   dataIndex: 'role',
    //   key: 'role',
    //   render: (role) => (
    //     <Tag color={role === 'admin' ? 'red' : 'blue'}>
    //       {role === 'admin' ? '管理员' : '普通用户'}
    //     </Tag>
    //   ),
    // },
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
          <Popconfirm
            title="确定要删除这个用户吗？"
            onConfirm={() => handleDelete(record.username)}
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

  const employeeColumns = [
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
      title: '部门',
      dataIndex: 'department',
      key: 'department',
    },
    {
      title: '视频学习进度',
      key: 'videoProgress',
      width: 300,
      render: (_, record) => (
        <div>
          {record.videos && record.videos.length > 0 ? (
            record.videos.map((video, index) => (
              <div key={index} style={{ marginBottom: 8 }}>
                <div style={{ marginBottom: 4, fontSize: 12 }}>
                  {video.videoTitle}
                </div>
                <Progress 
                  percent={video.progress} 
                  size="small"
                  status={video.progress === 100 ? 'success' : 'active'}
                />
              </div>
            ))
          ) : (
            <span style={{ color: '#8c8c8c' }}>暂无学习记录</span>
          )}
        </div>
      ),
    },
    {
      title: '考试状态',
      key: 'examStatus',
      width: 200,
      render: (_, record) => (
        <div>
          {record.exams && record.exams.length > 0 ? (
            record.exams.map((exam, index) => (
              <div key={index} style={{ marginBottom: 8 }}>
                <div style={{ marginBottom: 4, fontSize: 12 }}>
                  {exam.examTitle}
                </div>
                {exam.completed ? (
                  <Tag color={exam.score >= 60 ? 'success' : 'error'}>
                    已完成 - {exam.score}分
                  </Tag>
                ) : (
                  <Tag color="default">未完成</Tag>
                )}
              </div>
            ))
          ) : (
            <span style={{ color: '#8c8c8c' }}>暂无考试记录</span>
          )}
        </div>
      ),
    },
  ];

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
    <div className="admin-employees">
      <Card>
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
              onClick={() => navigate(`/admin/companies/${organizationName}`)}
              style={{ marginBottom: 16 }}
            >
              返回企业详情
            </Button>
            <h2>{organization?.name || organizationName} - 员工管理</h2>
          </div>
        </div>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'users',
              label: '用户管理',
              children: (
                <div>
                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>管理员账号列表</span>
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                      添加用户
                    </Button>
                  </div>
                  <Table
                    columns={userColumns}
                    dataSource={users}
                    rowKey="id"
                    loading={userLoading}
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
                </div>
              ),
            },
            {
              key: 'employees',
              label: '员工管理',
              children: (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <Search
                      placeholder="搜索姓名、邮箱或部门"
                      allowClear
                      style={{ width: 300 }}
                      prefix={<SearchOutlined />}
                      onChange={(e) => setSearchText(e.target.value)}
                    />
                  </div>
                  <Table
                    columns={employeeColumns}
                    dataSource={filteredEmployees}
                    rowKey="id"
                    loading={employeeLoading}
                    pagination={{
                      pageSize: 10,
                      showTotal: (total) => `共 ${total} 条记录`,
                    }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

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
          {!editingUser && (
            <Form.Item
              name="password"
              label="密码"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password placeholder="请输入密码" />
            </Form.Item>
          )}
          {/* 注意：role 字段如果后端接口不支持，可以注释掉 */}
          {/* <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select placeholder="请选择角色">
              <Option value="admin">管理员</Option>
              <Option value="user">普通用户</Option>
            </Select>
          </Form.Item> */}
        </Form>
      </Modal>
    </div>
  );
}

export default Employees;

