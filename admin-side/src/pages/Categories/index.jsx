import { useState, useEffect } from 'react';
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
import { categoryService } from '../../services/category';
import { parseDeleteError } from '../../utils/errorHandler';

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
    // 只在组件挂载时加载一次
    loadCategories(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCategories = async (page = 1, pageSize = 10, sortField = 'order', sortOrder = 'ascend') => {
    setLoading(true);
    try {
      // 构建排序参数
      let sortParam = sortField;
      if (sortOrder === 'descend') {
        sortParam = `-${sortField}`; // 降序加负号
      }
      
      // 根据 API 文档：GET /api/v1/category
      // Query参数：page, page_size, sort, name（模糊查询）, all（是否获取全部）
      const params = {
        page,
        page_size: pageSize,
        sort: sortParam,
      };
      const response = await categoryService.getCategoryList(params);
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      let total = 0;
      
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
        
        // 从 page_info 获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = responseData.length || 0;
        }
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      // 根据 API 文档，rows 中的字段：id, name, order, created_at, updated_at, created_by, updated_by
      const categoriesData = responseData.map(category => ({
        id: category.id, // 分类ID（UUID格式）
        name: category.name, // 分类名称
        order: category.order || 0, // 排序顺序
        createTime: category.created_at || '-', // 创建时间
        updatedAt: category.updated_at || '-', // 更新时间
        createdBy: category.created_by || '-', // 创建人
        updatedBy: category.updated_by || '-', // 更新人
      }));
      setCategories(categoriesData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载分类列表失败');
      setCategories([]);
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
    setEditingCategory(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = async (record) => {
    setEditingCategory(record);
    // 先打开 Modal，等 Form 挂载后再设置值
    setModalVisible(true);

    try {
      // 根据 API 文档：GET /api/v1/category/{id}
      // 获取分类详情以确保数据是最新的
      const response = await categoryService.getCategoryDetail(record.id);
      const categoryData = response.data || {};

      // 使用 setTimeout 确保 Modal 和 Form 已经挂载到 DOM
      setTimeout(() => {
        form.setFieldsValue({
          name: categoryData.name || record.name,
          order: categoryData.order !== undefined ? categoryData.order : (record.order || 0),
        });
      }, 0);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      message.warning('获取分类详情失败，使用列表数据');
      setTimeout(() => {
        form.setFieldsValue({
          name: record.name,
          order: record.order || 0,
        });
      }, 0);
    }
  };

  const handleDelete = async (id) => {
    try {
      await categoryService.deleteCategory(id);
      message.success('删除成功');
      loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
    } catch (error) {
      const errorMsg = parseDeleteError(error, 'category');
      message.error(errorMsg);
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (editingCategory) {
        // 根据 API 文档：PATCH /api/v1/category/{id}
        // Body参数：name（可选，<=100字符）, order（可选）
        // 只发送有值的字段
        const updateParams = {};
        if (values.name !== undefined && values.name !== null && values.name !== '') {
          updateParams.name = values.name;
        }
        if (values.order !== undefined && values.order !== null) {
          updateParams.order = values.order;
        }
        
        // 如果没有需要更新的字段，提示用户
        if (Object.keys(updateParams).length === 0) {
          message.warning('没有需要更新的字段');
          return;
        }
        
        await categoryService.updateCategory(editingCategory.id, updateParams);
        message.success('更新成功');
        setModalVisible(false);
        form.resetFields();
        loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
      } else {
        // 根据 API 文档：POST /api/v1/category
        // Body参数：name（必需，<=100字符）, order（可选）
        const createParams = {
          name: values.name, // 必需字段
        };
        
        // order 是可选的，只有在有值时才添加
        if (values.order !== undefined && values.order !== null) {
          createParams.order = values.order;
        }
        
        await categoryService.createCategory(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        // 创建成功后，重新加载第一页数据，保持当前排序
        loadCategories(1, pagination.pageSize, sortInfo.field, sortInfo.order);
      }
    } catch (error) {
      message.error(error.message || (editingCategory ? '更新失败' : '创建失败'));
    }
  };

  const handleTableChange = (newPagination, filters, sorter) => {
    // 处理分页变化
    setPagination({
      current: newPagination.current,
      pageSize: newPagination.pageSize,
      total: pagination.total,
    });
    
    // 处理排序变化
    let sortField = 'order'; // 默认排序字段
    let sortOrder = 'ascend'; // 默认排序顺序
    
    if (sorter && sorter.field) {
      sortField = sorter.field;
      sortOrder = sorter.order || 'ascend';
    } else if (sorter && sorter.order) {
      // 如果只有 order 没有 field，说明是清除排序
      sortField = 'order';
      sortOrder = 'ascend';
    }
    
    // 保存排序信息
    setSortInfo({ field: sortField, order: sortOrder });
    
    loadCategories(newPagination.current, newPagination.pageSize, sortField, sortOrder);
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch (error) {
      return dateTimeStr;
    }
  };

  const columns = [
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
      sorter: (a, b) => {
        // 前端排序（作为备用，主要依赖后端排序）
        return (a.order || 0) - (b.order || 0);
      },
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
  ];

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
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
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

