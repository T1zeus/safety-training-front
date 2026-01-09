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

import './index.less';
import { categoryService } from '../../services/category';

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
  }, []);

  const loadCategories = async (page = 1, pageSize = 10, sortField = 'order', sortOrder = 'ascend') => {
    setLoading(true);
    try {
      // 构建排序参数
      let sortParam = sortField;
      if (sortOrder === 'descend') {
        sortParam = `-${sortField}`; // 降序加负号
      }
      
      const params = {
        page,
        page_size: pageSize,
        sort: sortParam,
      };
      console.log('加载分类列表参数:', params);
      const response = await categoryService.getCategoryList(params);
      console.log('加载分类列表响应:', response);
      
      // 处理响应数据
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        // 1. {rows: [...], page_info: {total: ...}}
        // 2. {data: [...], total: ...}
        // 3. {items: [...], total: ...}
        responseData = response.data.rows || response.data.data || response.data.items || [];
        
        // 从 page_info 或直接获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = response.data.total || responseData.length || 0;
        }
      }
      
      console.log('解析后的分类数据:', responseData);
      console.log('总数:', total);
      
      // 转换数据格式：后端格式 -> 前端格式
      const categoriesData = responseData.map(category => ({
        id: category.id || category.name,
        name: category.name,
        order: category.order || 0,
        createTime: category.created_at || category.create_time || '-',
      }));

      console.log('转换后的分类数据:', categoriesData);
      setCategories(categoriesData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载分类列表失败:', error);
      console.error('错误详情:', {
        message: error.message,
        response: error.response,
        data: error.data,
        status: error.status,
      });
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

  const handleEdit = (record) => {
    setEditingCategory(record);
    form.setFieldsValue({
      name: record.name,
      order: record.order || 0,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await categoryService.deleteCategory(id);
      message.success('删除成功');
      loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
    } catch (error) {
      console.error('删除分类失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (editingCategory) {
        // 更新分类
        const updateParams = {
          name: values.name,
          order: values.order || 0,
        };
        
        await categoryService.updateCategory(editingCategory.id, updateParams);
        message.success('更新成功');
        setModalVisible(false);
        form.resetFields();
        loadCategories(pagination.current, pagination.pageSize, sortInfo.field, sortInfo.order);
      } else {
        // 创建分类
        const createParams = {
          name: values.name,
          order: values.order || 0,
        };
        
        console.log('创建分类参数:', createParams);
        const response = await categoryService.createCategory(createParams);
        console.log('创建分类响应:', response);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        // 创建成功后，重新加载第一页数据，保持当前排序
        loadCategories(1, pagination.pageSize, sortInfo.field, sortInfo.order);
      }
    } catch (error) {
      console.error('操作失败:', error);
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

