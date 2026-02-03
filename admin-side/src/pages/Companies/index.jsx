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
  Tag,
  Card,
  Descriptions,
  Spin,
} from 'antd';
import { EditOutlined, EyeOutlined } from '@ant-design/icons';

import './index.less';
import { organizationService } from '../../services/organization.js';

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
    // 只在组件挂载时加载一次
    loadCompanies(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCompanies = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await organizationService.getOrganizationList({
        page,
        page_size: pageSize,
        sort: '-created_at', // 按创建时间降序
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
      // 根据API文档，后端返回：name（组织唯一标识符）、max_user_count、blocked 等
      
      // 直接使用后端返回的数据，不循环请求用户数
      const companiesData = responseData.map((org) => {
        // 尝试从多个可能的字段名获取用户数量，如果后端没有返回则显示 "-"
        const userCount = org.user_count || org.userCount || org.users_count;
        
        return {
          id: org.name, // 使用 name 作为唯一标识
          name: org.display_name || org.name, // 优先使用显示名称，如果没有则使用标识符
          code: org.name, // 组织唯一标识符
          userLimit: org.max_user_count === -1 ? '无限制' : org.max_user_count, // 最大用户数
          userCount: userCount !== undefined && userCount !== null ? userCount : '-', // 当前用户数，如果后端没有返回则显示 "-"
          status: org.blocked ? 'inactive' : 'active', // 状态
          createTime: org.created_at || org.create_time || '-', // 创建时间
          blocked: org.blocked || false, // 是否禁用
        };
      });

      setCompanies(companiesData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载企业列表失败');
      setCompanies([]);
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
    setEditingCompany(record);
    // 先打开 Modal，等 Form 挂载后再设置值
    setModalVisible(true);

    try {
      // 获取最新的组织详情
      const response = await organizationService.getOrganizationDetail(record.code);
      const orgData = response.data || {};

      // 转换数据格式用于表单回填
      // 使用 setTimeout 确保 Modal 和 Form 已经挂载到 DOM
      setTimeout(() => {
        form.setFieldsValue({
          name: orgData.name || record.name || record.code, // 企业名称作为唯一标识符
          userLimit: orgData.max_user_count === -1 ? -1 : orgData.max_user_count,
          blocked: orgData.blocked || false,
        });
      }, 0);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      setTimeout(() => {
        form.setFieldsValue({
          name: record.name || record.code, // 企业名称作为唯一标识符
          userLimit: record.userLimit === '无限制' ? -1 : record.userLimit,
          blocked: record.blocked || false,
        });
      }, 0);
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
      
      // 获取用户数量，直接使用后端返回的数据
      const userCount = orgData.user_count || orgData.userCount || orgData.users_count || record.userCount || '-';
      
      // 转换数据格式
      const companyData = {
        id: orgData.name,
        name: orgData.display_name || orgData.name,
        code: orgData.name,
        userLimit: orgData.max_user_count === -1 ? '无限制' : orgData.max_user_count,
        userCount: userCount !== undefined && userCount !== null && userCount !== '-' ? userCount : '-',
        status: orgData.blocked ? 'inactive' : 'active',
        blocked: orgData.blocked || false,
        createTime: orgData.created_at || orgData.create_time || '-',
      };
      
      setViewingCompany(companyData);
    } catch (error) {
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
      name: viewingCompany.name || viewingCompany.code, // 企业名称作为唯一标识符
      userLimit: viewingCompany.userLimit === '无限制' ? -1 : viewingCompany.userLimit,
      blocked: viewingCompany.blocked,
    });
    setModalVisible(true);
  };

  const handleSubmit = async (values) => {
    if (!editingCompany) {
      message.error('无效操作');
      return;
    }
    
    try {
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
    } catch (error) {
      // 尝试解析后端返回的错误信息
      let errorMessage = '更新失败';
      
      if (error.data) {
        // 如果 data 是字符串，尝试解析为 JSON
        if (typeof error.data === 'string') {
          try {
            const parsed = JSON.parse(error.data);
            errorMessage = parsed.message || parsed.error || error.data;
          } catch (e) {
            errorMessage = error.data;
          }
        } else if (typeof error.data === 'object') {
          // 如果 data 是对象，直接获取 message
          errorMessage = error.data.message || error.data.error || errorMessage;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      message.error(errorMessage);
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
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-companies">
      <Card>
        <div className="page-header">
          <h2>企业管理</h2>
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

      {/* 编辑企业弹窗 */}
      <Modal
        title="编辑企业"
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
          >
            <Input 
              placeholder="企业名称（不可修改）" 
              disabled={true}
            />
          </Form.Item>
          <Form.Item
            name="userLimit"
            label="最大用户数"
            rules={[
              { type: 'number', min: -1, max: 10000, message: '用户数必须在 -1（无限制）到 10000 之间' },
            ]}
            tooltip="可选，-1 表示不限制用户数，最大支持 10000 个用户"
          >
            <InputNumber 
              placeholder="请输入最大用户数（-1表示无限制，可选）" 
              min={-1}
              max={10000}
              style={{ width: '100%' }}
            />
          </Form.Item>
          <Form.Item
            name="blocked"
            label="是否禁用"
            valuePropName="checked"
          >
            <Switch checkedChildren="禁用" unCheckedChildren="启用" />
          </Form.Item>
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
                navigate(`/employees?organization=${viewingCompany.code}`);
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
            <Descriptions.Item label="企业名称">
              {viewingCompany.name || viewingCompany.code}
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

