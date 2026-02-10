import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  message,
  Space,
  Popconfirm,
  Spin,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { categoryService } from '../../../services/category';
import { parseDeleteError } from '../../../utils/errorHandler';

function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [sortInfo, setSortInfo] = useState({
    field: 'order',
    order: 'ascend',
  });

  useEffect(() => {
    loadCategories(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCategories = async (page = 1, pageSize = 10, sortField = 'order', sortOrder = 'ascend') => {
    setLoading(true);
    try {
      const sortParam = sortOrder === 'descend' ? `-${sortField}` : sortField;

      const params = { page, page_size: pageSize, sort: sortParam };
      const response = await categoryService.getCategoryList(params);

      let responseData = [];
      let total = 0;

      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || [];
        total = response.data.page_info?.total ?? responseData.length ?? 0;
      }

      const categoriesData = responseData.map(category => ({
        id: category.id,
        name: category.name,
        order: category.order || 0,
        createTime: category.created_at || '-',
        updatedAt: category.updated_at || '-',
        createdBy: category.created_by || '-',
        updatedBy: category.updated_by || '-',
      }));

      setCategories(categoriesData);
      setPagination({ current: page, pageSize, total });
    } catch {
      message.error('加载分类列表失败');
      setCategories([]);
      setPagination({ current: page, pageSize, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  // 公共函数：设置表单值（延迟执行以等待 Form 挂载）
  const setFormValues = useCallback((values) => {
    setTimeout(() => form.setFieldsValue(values), 0);
  }, [form]);

  // 公共函数：重置模态框
  const resetModal = useCallback(() => {
    setModalVisible(false);
    form.resetFields();
  }, [form]);

  const handleAdd = useCallback(() => {
    setEditingCategory(null);
    setModalVisible(true); // 先打开 Modal
    // 等待 Modal 和 Form 挂载后再重置表单
    setTimeout(() => {
      form.resetFields();
    }, 0);
  }, [form]);

  const handleEdit = useCallback(async (record) => {
    setEditingCategory(record);
    setModalVisible(true);

    try {
      const response = await categoryService.getCategoryDetail(record.id);
      const categoryData = response.data || {};

      setFormValues({
        name: categoryData.name || record.name,
        order: categoryData.order !== undefined ? categoryData.order : (record.order || 0),
      });
    } catch {
      message.warning('获取分类详情失败，使用列表数据');
      setFormValues({
        name: record.name,
        order: record.order || 0,
      });
    }
  }, [setFormValues]);

  const handleDelete = useCallback(async (id) => {
    try {
      await categoryService.deleteCategory(id);
      message.success('删除成功');
      loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
    } catch (error) {
      const errorMsg = parseDeleteError(error, 'category');
      message.error(errorMsg);
    }
  }, [pagination, sortInfo]);

  const handleSubmit = useCallback(async (values) => {
    try {
      if (editingCategory) {
        const updateParams = {};
        if (values.name) updateParams.name = values.name;
        if (values.order !== undefined && values.order !== null) updateParams.order = values.order;

        if (Object.keys(updateParams).length === 0) {
          message.warning('没有需要更新的字段');
          return;
        }

        await categoryService.updateCategory(editingCategory.id, updateParams);
        message.success('更新成功');
        resetModal();
        loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
      } else {
        const createParams = { name: values.name };
        if (values.order !== undefined && values.order !== null) {
          createParams.order = values.order;
        }

        await categoryService.createCategory(createParams);
        message.success('创建成功');
        resetModal();
        loadCategories(1, pagination.pageSize, sortInfo.field, sortInfo.order);
      }
    } catch (error) {
      message.error(error.message || (editingCategory ? '更新失败' : '创建失败'));
    }
  }, [editingCategory, pagination, sortInfo, resetModal]);

  const handleTableChange = useCallback((newPagination, _, sorter) => {
    setPagination({
      current: newPagination.current,
      pageSize: newPagination.pageSize,
      total: pagination.total,
    });

    const sortField = sorter.field || 'order';
    const sortOrder = sorter.order || 'ascend';

    setSortInfo({ field: sortField, order: sortOrder });
    loadCategories(newPagination.current, newPagination.pageSize, sortField, sortOrder);
  }, [pagination]);

  // 使用 useMemo 缓存格式化函数
  const formatDateTime = useMemo(() => (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch {
      return dateTimeStr;
    }
  }, []);

  // 使用 useMemo 缓存 columns 定义
  const columns = useMemo(() => [
    {
      title: '分类名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
    },
    {
      title: '排序顺序',
      dataIndex: 'order',
      key: 'order',
      width: 120,
      sorter: (a, b) => (a.order || 0) - (b.order || 0),
      defaultSortOrder: 'ascend',
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      fixed: 'right',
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
            title="确定要删除这个分类吗？"
            description="删除后无法恢复，请谨慎操作"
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
  ], [formatDateTime, handleEdit, handleDelete]);

  return (
    <div className="admin-categories">
      <div className="page-header">
        <h2>分类管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          添加分类
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={categories}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
        }}
        onChange={handleTableChange}
      />

      <Modal
        title={editingCategory ? '编辑分类' : '添加分类'}
        open={modalVisible}
        onCancel={resetModal}
        onOk={() => form.submit()}
        okText="确定"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="分类名称"
            name="name"
            rules={[
              { required: true, message: '请输入分类名称' },
              { max: 100, message: '分类名称不能超过100个字符' },
            ]}
          >
            <Input placeholder="请输入分类名称" />
          </Form.Item>
          <Form.Item
            label="排序顺序"
            name="order"
            rules={[
              { type: 'number', min: 0, message: '排序顺序必须大于等于0' },
            ]}
          >
            <InputNumber
              placeholder="请输入排序顺序"
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default Categories;
