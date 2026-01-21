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
import { PlusOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons';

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
      
      // 批量获取每个组织的用户数量
      const { userService } = await import('../../services/user');
      const companiesData = await Promise.all(responseData.map(async (org) => {
        // 尝试从多个可能的字段名获取用户数量
        let userCount = org.user_count || org.userCount || org.users_count;
        
        // 如果后端没有返回用户数量字段，通过用户列表接口统计
        if (userCount === undefined || userCount === null) {
          try {
            const userResponse = await userService.getUserList({
              organization: org.name,
              page: 1,
              page_size: 1, // 只需要获取总数，不需要实际数据
            });
            
            // 解析用户列表响应获取总数
            // 根据 API 文档，响应格式为 { page_info: {...}, rows: [...] }
            let userTotal = 0;
            if (userResponse.data && typeof userResponse.data === 'object') {
              // 从 page_info 获取总数
              if (userResponse.data.page_info && userResponse.data.page_info.total !== undefined) {
                userTotal = userResponse.data.page_info.total;
              } else if (userResponse.data.rows) {
                // 如果没有 page_info，使用 rows 的长度（兼容处理）
                // 注意：如果使用了 organization 参数筛选，可能需要在前端过滤 rows
                const rows = userResponse.data.rows || [];
                if (org.name) {
                  // 如果后端不支持 organization 参数，在前端过滤
                  const filteredRows = rows.filter(user => user.owner === org.name);
                  userTotal = filteredRows.length;
                } else {
                  userTotal = rows.length;
                }
              }
            }
            userCount = userTotal;
          } catch (error) {
            userCount = 0; // 如果获取失败，默认为 0
          }
        }
        
        return {
          id: org.name, // 使用 name 作为唯一标识
          name: org.display_name || org.name, // 优先使用显示名称，如果没有则使用标识符
          code: org.name, // 组织唯一标识符
          userLimit: org.max_user_count === -1 ? '无限制' : org.max_user_count, // 最大用户数
          userCount: userCount || 0, // 当前用户数
          status: org.blocked ? 'inactive' : 'active', // 状态
          createTime: org.created_at || org.create_time || '-', // 创建时间
          blocked: org.blocked || false, // 是否禁用
        };
      }));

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
        name: orgData.name || record.name || record.code, // 企业名称作为唯一标识符
        userLimit: orgData.max_user_count === -1 ? -1 : orgData.max_user_count,
        blocked: orgData.blocked || false,
      });
      setModalVisible(true);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      form.setFieldsValue({
        name: record.name || record.code, // 企业名称作为唯一标识符
        userLimit: record.userLimit === '无限制' ? -1 : record.userLimit,
        blocked: record.blocked || false,
      });
      setModalVisible(true);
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
      
      // 获取用户数量
      let userCount = orgData.user_count || orgData.userCount || orgData.users_count;
      
      // 如果后端没有返回用户数量字段，通过用户列表接口统计
      if (userCount === undefined || userCount === null) {
        try {
          const { userService } = await import('../../services/user');
          const userResponse = await userService.getUserList({
            organization: orgData.name || record.code,
            page: 1,
            page_size: 1, // 只需要获取总数，不需要实际数据
          });
          
          // 解析用户列表响应获取总数
          // 根据 API 文档，响应格式为 { page_info: {...}, rows: [...] }
          let userTotal = 0;
          if (userResponse.data && typeof userResponse.data === 'object') {
            // 从 page_info 获取总数
            if (userResponse.data.page_info && userResponse.data.page_info.total !== undefined) {
              userTotal = userResponse.data.page_info.total;
            } else if (userResponse.data.rows) {
              // 如果没有 page_info，使用 rows 的长度（兼容处理）
              // 注意：如果使用了 organization 参数筛选，可能需要在前端过滤 rows
              const rows = userResponse.data.rows || [];
              if (orgData.name || record.code) {
                // 如果后端不支持 organization 参数，在前端过滤
                const orgName = orgData.name || record.code;
                const filteredRows = rows.filter(user => user.owner === orgName);
                userTotal = filteredRows.length;
              } else {
                userTotal = rows.length;
              }
            }
          }
          userCount = userTotal;
        } catch (error) {
          // 如果获取失败，使用列表中的用户数量
          userCount = record.userCount || 0;
        }
      }
      
      // 转换数据格式
      const companyData = {
        id: orgData.name,
        name: orgData.display_name || orgData.name,
        code: orgData.name,
        userLimit: orgData.max_user_count === -1 ? '无限制' : orgData.max_user_count,
        userCount: userCount || 0,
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
        // 根据API文档：name 是组织唯一标识符（必需），max_user_count 是最大用户数（可选，-1表示不限制）
        const createParams = {
          name: String(values.name || '').trim(), // 企业名称作为组织唯一标识符，确保是字符串
          ...(values.userLimit !== undefined && values.userLimit !== null && {
            max_user_count: values.userLimit === -1 ? -1 : parseInt(values.userLimit, 10), // 确保是整数
          }),
        };
        
        await organizationService.createOrganization(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        loadCompanies(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      // 尝试解析后端返回的错误信息
      let errorMessage = editingCompany ? '更新失败' : '创建失败';
      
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
      title: '用户数（当前/最大）',
      key: 'userCount',
      width: 180,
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
            rules={[
              { required: true, message: '请输入企业名称' },
              { max: 100, message: '企业名称长度不能超过100个字符' },
            ]}
            tooltip="企业名称作为组织的唯一标识符，创建后不可修改"
          >
            <Input 
              placeholder="请输入企业名称（作为唯一标识符）" 
              disabled={!!editingCompany}
              maxLength={100}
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

