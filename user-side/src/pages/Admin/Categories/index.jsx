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
import { categoryService } from '../../../services/category';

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

  useEffect(() => {
    loadCategories(pagination.current, pagination.pageSize);
  }, []);

  // 模拟数据 - 符合后端接口格式
  const getMockCategories = () => {
    return [
      {
        id: '1',
        name: '安全意识培训',
        order: 1,
        created_at: '2024-01-01T00:00:00Z',
      },
      {
        id: '2',
        name: 'WEB知识扫盲',
        order: 2,
        created_at: '2024-01-02T00:00:00Z',
      },
      {
        id: '3',
        name: '信息安全技术沙龙',
        order: 3,
        created_at: '2024-01-03T00:00:00Z',
      },
    ];
  };

  const loadCategories = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await categoryService.getCategoryList({
        page,
        page_size: pageSize,
        sort: 'order', // 按排序顺序排序
      });
      
      // 处理响应数据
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
      const categoriesData = responseData.map(category => ({
        id: category.id || category.name,
        name: category.name,
        order: category.order || 0,
        createTime: category.created_at || category.create_time || '-',
      }));

      // Fallback to mock data if API returns empty or fails
      if (categoriesData.length === 0) {
        const mockCategories = getMockCategories();
        setCategories(mockCategories);
        setPagination(prev => ({ ...prev, total: mockCategories.length }));
        message.info('后端无数据，已加载模拟分类数据。');
      } else {
        setCategories(categoriesData);
        setPagination({
          current: page,
          pageSize,
          total,
        });
      }
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      // Fallback to mock data on API error
      const mockCategories = getMockCategories();
      setCategories(mockCategories);
      setPagination(prev => ({ ...prev, total: mockCategories.length }));
      message.info('API加载失败，已加载模拟分类数据。');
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
      loadCategories(pagination.current, pagination.pageSize);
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
        loadCategories(pagination.current, pagination.pageSize);
      } else {
        // 创建分类
        const createParams = {
          name: values.name,
          order: values.order || 0,
        };
        
        await categoryService.createCategory(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        loadCategories(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingCategory ? '更新失败' : '创建失败'));
    }
  };

  const handleTableChange = (newPagination) => {
    setPagination(newPagination);
    loadCategories(newPagination.current, newPagination.pageSize);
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
      sorter: true,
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

