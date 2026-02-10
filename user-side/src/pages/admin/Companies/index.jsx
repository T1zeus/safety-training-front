import { useState, useEffect, useMemo, useCallback } from 'react';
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 公共函数：获取用户数量
  const getUserCount = useCallback((org) => {
    return org.user_count ?? org.userCount ?? org.users_count ?? '-';
  }, []);

  // 公共函数：转换企业数据
  const transformCompanyData = useCallback((org) => {
    const userCount = getUserCount(org);
    return {
      id: org.name,
      name: org.display_name || org.name,
      code: org.name,
      userLimit: org.max_user_count === -1 ? '无限制' : org.max_user_count,
      userCount,
      status: org.blocked ? 'inactive' : 'active',
      createTime: org.created_at ?? org.create_time ?? '-',
      blocked: org.blocked || false,
    };
  }, [getUserCount]);

  const loadCompanies = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await organizationService.getOrganizationList({
        page,
        page_size: pageSize,
        sort: '-created_at',
      });

      let responseData = [];
      let total = 0;

      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || [];
        total = response.data.page_info?.total ?? responseData.length ?? 0;
      }

      const companiesData = responseData.map(transformCompanyData);
      setCompanies(companiesData);
      setPagination({ current: page, pageSize, total });
    } catch {
      message.error('加载企业列表失败');
      setCompanies([]);
      setPagination({ current: page, pageSize, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [transformCompanyData]);

  // 公共函数：设置表单值（延迟执行）
  const setFormValues = useCallback((values) => {
    setTimeout(() => form.setFieldsValue(values), 0);
  }, [form]);

  // 公共函数：重置编辑模态框
  const resetEditModal = useCallback(() => {
    setModalVisible(false);
    form.resetFields();
  }, [form]);

  // 公共函数：重置详情模态框
  const resetDetailModal = useCallback(() => {
    setDetailModalVisible(false);
    setViewingCompany(null);
  }, []);

  const handleEdit = useCallback(async (record) => {
    setEditingCompany(record);
    setModalVisible(true);

    try {
      const response = await organizationService.getOrganizationDetail(record.code);
      const orgData = response.data || {};

      setFormValues({
        name: orgData.name || record.name || record.code,
        userLimit: orgData.max_user_count === -1 ? -1 : orgData.max_user_count,
        blocked: orgData.blocked || false,
      });
    } catch {
      setFormValues({
        name: record.name || record.code,
        userLimit: record.userLimit === '无限制' ? -1 : record.userLimit,
        blocked: record.blocked || false,
      });
    }
  }, [setFormValues]);

  const handleViewDetail = useCallback(async (record) => {
    setViewingCompany(record);
    setDetailLoading(true);
    setDetailModalVisible(true);

    try {
      const response = await organizationService.getOrganizationDetail(record.code);
      const orgData = response.data || {};
      const companyData = transformCompanyData(orgData);
      setViewingCompany(companyData);
    } catch {
      setViewingCompany(record);
    } finally {
      setDetailLoading(false);
    }
  }, [transformCompanyData]);

  const handleDetailEdit = useCallback(() => {
    if (!viewingCompany) return;

    setEditingCompany(viewingCompany);
    setDetailModalVisible(false);
    form.setFieldsValue({
      name: viewingCompany.name || viewingCompany.code,
      userLimit: viewingCompany.userLimit === '无限制' ? -1 : viewingCompany.userLimit,
      blocked: viewingCompany.blocked,
    });
    setModalVisible(true);
  }, [viewingCompany, form]);

  const handleSubmit = useCallback(async (values) => {
    if (!editingCompany) {
      message.error('无效操作');
      return;
    }

    try {
      const updateParams = {
        max_user_count: values.userLimit === -1 ? -1 : Number(values.userLimit),
        blocked: values.blocked || false,
      };

      await organizationService.updateOrganization(editingCompany.code, updateParams);
      message.success('更新成功');
      resetEditModal();
      loadCompanies(pagination.current, pagination.pageSize);
    } catch (error) {
      let errorMessage = '更新失败';

      if (error.data) {
        if (typeof error.data === 'string') {
          try {
            const parsed = JSON.parse(error.data);
            errorMessage = parsed.message ?? parsed.error ?? error.data;
          } catch {
            errorMessage = error.data;
          }
        } else if (typeof error.data === 'object') {
          errorMessage = error.data.message ?? error.data.error ?? errorMessage;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }

      message.error(errorMessage);
    }
  }, [editingCompany, pagination, resetEditModal, loadCompanies]);

  const handleNavigateToEmployees = useCallback(() => {
    if (viewingCompany) {
      navigate(`/admin/employees?organization=${viewingCompany.code}`);
    }
  }, [viewingCompany, navigate]);

  // 使用 useMemo 缓存 columns 定义
  const columns = useMemo(() => [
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
  ], [handleViewDetail, handleEdit]);

  // 使用 useMemo 缓存详情页 footer 按钮
  const detailModalFooter = useMemo(() => [
    <Button key="back" onClick={resetDetailModal}>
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
      onClick={handleNavigateToEmployees}
    >
      查看员工
    </Button>,
  ], [resetDetailModal, handleDetailEdit, handleNavigateToEmployees]);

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
        onCancel={resetEditModal}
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
              disabled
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
        onCancel={resetDetailModal}
        footer={detailModalFooter}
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
