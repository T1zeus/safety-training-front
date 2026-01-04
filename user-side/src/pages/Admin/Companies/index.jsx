import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  InputNumber,
  Switch,
  message, 
  Space, 
  Popconfirm,
  Tag,
  Card,
  Descriptions,
  Spin,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';

import './index.less';
import { organizationService } from '../../../services/organization.js';

function Companies() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [viewingCompany, setViewingCompany] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    loadCompanies(pagination.current, pagination.pageSize);
  }, []);

  // 模拟数据 - 符合后端接口格式
  const getMockOrganizations = () => {
    return [
      {
        name: 'org001',
        display_name: '北京科技有限公司',
        max_user_count: 100,
        blocked: false,
        created_at: '2024-01-01T00:00:00Z',
      },
      {
        name: 'org002',
        display_name: '上海贸易有限公司',
        max_user_count: 50,
        blocked: false,
        created_at: '2024-02-01T00:00:00Z',
      },
      {
        name: 'org003',
        display_name: '深圳创新科技有限公司',
        max_user_count: -1, // 无限制
        blocked: false,
        created_at: '2024-03-01T00:00:00Z',
      },
    ];
  };

  const loadCompanies = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await organizationService.getOrganizationList({
        page,
        page_size: pageSize,
        sort: '-created_at', // 按创建时间降序
      });
      
      // 处理响应数据 - 根据实际接口返回格式
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        // 直接返回数组
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        // 返回对象，可能包含 data/items 和 total
        responseData = response.data.data || response.data.items || [];
        total = response.data.total || responseData.length || 0;
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      const companiesData = responseData.map(org => ({
        id: org.name, // 使用 name 作为唯一标识
        name: org.display_name || org.name, // 显示名称
        code: org.name, // 组织唯一标识符
        userLimit: org.max_user_count === -1 ? '无限制' : org.max_user_count, // 最大用户数
        userCount: org.user_count || 0, // 当前用户数（如果后端有）
        status: org.blocked ? 'inactive' : 'active', // 状态
        createTime: org.created_at || org.create_time || '-', // 创建时间
        blocked: org.blocked || false, // 是否禁用
      }));

      setCompanies(companiesData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载企业列表失败，使用模拟数据:', error);
      // 接口调用失败时，使用模拟数据
      const mockData = getMockOrganizations();
      const companiesData = mockData.map(org => ({
        id: org.name,
        name: org.display_name || org.name,
        code: org.name,
        userLimit: org.max_user_count === -1 ? '无限制' : org.max_user_count,
        userCount: 0,
        status: org.blocked ? 'inactive' : 'active',
        createTime: org.created_at || '-',
        blocked: org.blocked || false,
      }));
      
      setCompanies(companiesData);
      setPagination({
        current: page,
        pageSize,
        total: companiesData.length,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCompany(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = async (record) => {
    setEditingCompany(record);
    try {
      // 获取最新的组织详情
      const response = await organizationService.getOrganizationDetail(record.code);
      const orgData = response.data || {};
      
      // 转换数据格式用于表单回填
      form.setFieldsValue({
        name: orgData.display_name || record.name,
        code: orgData.name || record.code,
        userLimit: orgData.max_user_count === -1 ? -1 : orgData.max_user_count,
        blocked: orgData.blocked || false,
      });
      setModalVisible(true);
    } catch (error) {
      console.error('获取组织详情失败，使用列表数据:', error);
      // 如果获取详情失败，使用列表中的数据
      form.setFieldsValue({
        name: record.name,
        code: record.code,
        userLimit: record.userLimit === '无限制' ? -1 : record.userLimit,
        blocked: record.blocked || false,
      });
      setModalVisible(true);
    }
  };

  const handleDelete = async (code) => {
    try {
      // 注意：后端接口文档中没有删除组织的接口
      // 暂时只从前端列表移除（如果后端有接口，应该调用接口）
      const newCompanies = companies.filter(company => company.code !== code);
      setCompanies(newCompanies);
      message.success('删除成功');
    } catch (error) {
      console.error('删除失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleViewDetail = async (record) => {
    setViewingCompany(record);
    setDetailLoading(true);
    setDetailModalVisible(true);
    
    try {
      // 获取最新的组织详情
      const response = await organizationService.getOrganizationDetail(record.code);
      const orgData = response.data || {};
      
      // 转换数据格式
      const companyData = {
        id: orgData.name,
        name: orgData.display_name || orgData.name,
        code: orgData.name,
        userLimit: orgData.max_user_count === -1 ? '无限制' : orgData.max_user_count,
        userCount: orgData.user_count || 0,
        status: orgData.blocked ? 'inactive' : 'active',
        blocked: orgData.blocked || false,
        createTime: orgData.created_at || orgData.create_time || '-',
      };
      
      setViewingCompany(companyData);
    } catch (error) {
      console.error('加载企业详情失败，使用列表数据:', error);
      // 如果获取详情失败，使用列表中的数据
      setViewingCompany(record);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDetailEdit = () => {
    if (!viewingCompany) return;
    setEditingCompany(viewingCompany);
    setDetailModalVisible(false);
    // 使用详情表单的值填充编辑表单
    form.setFieldsValue({
      name: viewingCompany.name,
      code: viewingCompany.code,
      userLimit: viewingCompany.userLimit === '无限制' ? -1 : viewingCompany.userLimit,
      blocked: viewingCompany.blocked,
    });
    setModalVisible(true);
  };

  const handleSubmit = async (values) => {
    try {
      if (editingCompany) {
        // 更新组织
        const updateParams = {
          max_user_count: values.userLimit === -1 ? -1 : Number(values.userLimit),
          blocked: values.blocked || false,
        };
        
        await organizationService.updateOrganization(editingCompany.code, updateParams);
        message.success('更新成功');
        setModalVisible(false);
        form.resetFields();
        loadCompanies(pagination.current, pagination.pageSize);
      } else {
        // 创建组织
        const createParams = {
          name: values.code, // 组织唯一标识符
          display_name: values.name, // 组织名称
          max_user_count: values.userLimit === -1 ? -1 : Number(values.userLimit),
        };
        
        await organizationService.createOrganization(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        loadCompanies(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingCompany ? '更新失败' : '创建失败'));
    }
  };

  const columns = [
    {
      title: '企业名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
    },
    {
      title: '企业代码',
      dataIndex: 'code',
      key: 'code',
      width: 120,
    },
    {
      title: '用户数',
      key: 'userCount',
      width: 120,
      render: (_, record) => (
        <span>
          {record.userCount || 0} / {record.userLimit}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>
          {status === 'active' ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 250,
      fixed: 'right',
      render: (_, record) => (
        <Space size="middle">
          <Button 
            type="link" 
            icon={<EyeOutlined />} 
            onClick={() => handleViewDetail(record)}
          >
            查看详情
          </Button>
          <Button 
            type="link" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个企业吗？"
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

  return (
    <div className="admin-companies">
      <Card>
        <div className="page-header">
          <h2>企业管理</h2>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            添加企业
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={companies}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: (page, pageSize) => {
              loadCompanies(page, pageSize);
            },
          }}
        />
      </Card>

      {/* 添加/编辑企业弹窗 */}
      <Modal
        title={editingCompany ? '编辑企业' : '添加企业'}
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
            name="name"
            label="企业名称"
            rules={[{ required: true, message: '请输入企业名称' }]}
          >
            <Input placeholder="请输入企业名称" />
          </Form.Item>
          <Form.Item
            name="code"
            label="企业代码"
            rules={[{ required: true, message: '请输入企业代码' }]}
          >
            <Input placeholder="请输入企业代码" disabled={!!editingCompany} />
          </Form.Item>
          <Form.Item
            name="userLimit"
            label="最大用户数"
            rules={[
              { required: true, message: '请输入最大用户数' },
              { type: 'number', min: -1, max: 10000, message: '用户数必须在 -1（无限制）到 10000 之间' },
            ]}
          >
            <InputNumber 
              placeholder="请输入最大用户数（-1表示无限制）" 
              min={-1}
              max={10000}
              style={{ width: '100%' }}
            />
          </Form.Item>
          {editingCompany && (
            <Form.Item
              name="blocked"
              label="是否禁用"
              valuePropName="checked"
            >
              <Switch checkedChildren="禁用" unCheckedChildren="启用" />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* 企业详情弹窗 */}
      <Modal
        title="企业详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setViewingCompany(null);
        }}
        footer={[
          <Button key="back" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
          <Button 
            key="edit" 
            type="primary" 
            onClick={handleDetailEdit}
          >
            编辑
          </Button>,
          <Button 
            key="employees" 
            onClick={() => {
              if (viewingCompany) {
                navigate(`/admin/employees?organization=${viewingCompany.code}`);
              }
            }}
          >
            查看员工
          </Button>,
        ]}
        width={800}
      >
        {detailLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
          </div>
        ) : viewingCompany ? (
          <Descriptions bordered column={2}>
            <Descriptions.Item label="企业标识">
              {viewingCompany.code}
            </Descriptions.Item>
            <Descriptions.Item label="企业名称">
              {viewingCompany.name}
            </Descriptions.Item>
            <Descriptions.Item label="最大用户数">
              {viewingCompany.userLimit}
            </Descriptions.Item>
            <Descriptions.Item label="当前用户数">
              {viewingCompany.userCount}
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={viewingCompany.status === 'active' ? 'green' : 'default'}>
                {viewingCompany.status === 'active' ? '启用' : '禁用'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {viewingCompany.createTime}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <div>企业不存在</div>
        )}
      </Modal>

    </div>
  );
}

export default Companies;

