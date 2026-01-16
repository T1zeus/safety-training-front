# 标签服务使用指南

本文档说明如何在前端页面中使用 `tagService` 进行标签的增删改查操作。

## 1. 导入服务

```javascript
import { tagService } from '../../services/tag';
```

## 2. API 响应数据结构

根据后端文档，API 返回的数据结构可能是以下几种格式：

### 列表接口响应格式

```javascript
// 格式1: 标准分页格式
{
  code: 0,
  message: "string",
  data: {
    page_info: {
      page: 1,
      page_size: 10,
      total: 100,
      page_count: 10
    },
    rows: [
      {
        id: "uuid",
        name: "标签名称",
        created_at: "2026-01-12T01:41:04.547103Z",
        updated_at: "2026-01-12T01:41:04.547103Z",
        created_by: "admin",
        updated_by: "admin"
      }
    ]
  }
}

// 格式2: 简化格式
{
  code: 0,
  data: {
    data: [...],
    total: 100
  }
}

// 格式3: 直接数组
{
  code: 0,
  data: [...]
}
```

### 详情接口响应格式

```javascript
{
  code: 0,
  message: "string",
  data: {
    id: "uuid",
    name: "标签名称",
    created_at: "2026-01-12T01:41:04.547103Z",
    updated_at: "2026-01-12T01:41:04.547103Z",
    created_by: "admin",
    updated_by: "admin"
  }
}
```

## 3. 使用示例

### 3.1 获取标签列表（分页）

```javascript
const [tags, setTags] = useState([]);
const [loading, setLoading] = useState(false);
const [pagination, setPagination] = useState({
  current: 1,
  pageSize: 10,
  total: 0,
});

const loadTags = async (page = 1, pageSize = 10) => {
  setLoading(true);
  try {
    const params = {
      page,
      page_size: pageSize,
      sort: '-created_at', // 按创建时间降序，升序去掉负号
      // name: '搜索关键词', // 可选：模糊查询标签名称
      // all: true, // 可选：获取全部，不分页
    };
    
    const response = await tagService.getTagList(params);
    
    // 处理响应数据
    let responseData = [];
    let total = 0;
    
    if (Array.isArray(response.data)) {
      // 直接是数组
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
    
    // 转换数据格式：后端格式 -> 前端格式
    const tagsData = responseData.map(tag => ({
      id: tag.id,
      name: tag.name,
      createTime: tag.created_at || tag.create_time || '-',
      updateTime: tag.updated_at || tag.update_time || '-',
      createdBy: tag.created_by || '-',
      updatedBy: tag.updated_by || '-',
    }));
    
    setTags(tagsData);
    setPagination({
      current: page,
      pageSize,
      total,
    });
  } catch (error) {
    message.error(error.message || '加载标签列表失败');
    setTags([]);
    setPagination({
      current: page,
      pageSize,
      total: 0,
    });
  } finally {
    setLoading(false);
  }
};

// 在 useEffect 中调用
useEffect(() => {
  loadTags(pagination.current, pagination.pageSize);
}, []);
```

### 3.2 获取标签详情

```javascript
const handleViewDetail = async (tagId) => {
  try {
    const response = await tagService.getTagDetail(tagId);
    const tagData = response.data || {};
    
    // 处理标签数据
    const tag = {
      id: tagData.id,
      name: tagData.name,
      createTime: tagData.created_at || tagData.create_time || '-',
      updateTime: tagData.updated_at || tagData.update_time || '-',
      createdBy: tagData.created_by || '-',
      updatedBy: tagData.updated_by || '-',
    };
    
    // 显示详情（例如在 Modal 中）
    setViewingTag(tag);
    setDetailModalVisible(true);
  } catch (error) {
    message.error(error.message || '加载标签详情失败');
  }
};
```

### 3.3 创建标签

```javascript
const [form] = Form.useForm();

const handleSubmit = async (values) => {
  try {
    const params = {
      name: values.name, // 必需，字符串，<=100字符
    };
    
    await tagService.createTag(params);
    message.success('创建成功');
    
    // 关闭弹窗并刷新列表
    setModalVisible(false);
    form.resetFields();
    loadTags(pagination.current, pagination.pageSize);
  } catch (error) {
    message.error(error.message || '创建失败');
  }
};

// 在 Modal 中使用
<Modal
  title={editingTag ? '编辑标签' : '创建标签'}
  open={modalVisible}
  onCancel={() => {
    setModalVisible(false);
    form.resetFields();
  }}
  onOk={() => form.submit()}
>
  <Form form={form} onFinish={handleSubmit}>
    <Form.Item
      label="标签名称"
      name="name"
      rules={[
        { required: true, message: '请输入标签名称' },
        { max: 100, message: '标签名称不能超过100个字符' },
      ]}
    >
      <Input placeholder="请输入标签名称" />
    </Form.Item>
  </Form>
</Modal>
```

### 3.4 更新标签

```javascript
const handleEdit = (record) => {
  setEditingTag(record);
  form.setFieldsValue({
    name: record.name,
  });
  setModalVisible(true);
};

const handleSubmit = async (values) => {
  try {
    if (editingTag) {
      // 更新
      const params = {
        name: values.name, // 可选，字符串，<=100字符
      };
      
      await tagService.updateTag(editingTag.id, params);
      message.success('更新成功');
    } else {
      // 创建（见上面示例）
    }
    
    setModalVisible(false);
    form.resetFields();
    loadTags(pagination.current, pagination.pageSize);
  } catch (error) {
    message.error(error.message || editingTag ? '更新失败' : '创建失败');
  }
};
```

### 3.5 删除标签

```javascript
const handleDelete = async (tagId) => {
  try {
    await tagService.deleteTag(tagId);
    message.success('删除成功');
    loadTags(pagination.current, pagination.pageSize);
  } catch (error) {
    message.error(error.message || '删除失败');
  }
};

// 在表格中使用 Popconfirm
<Popconfirm
  title="确定要删除这个标签吗？"
  onConfirm={() => handleDelete(record.id)}
  okText="确定"
  cancelText="取消"
>
  <Button type="link" danger icon={<DeleteOutlined />}>
    删除
  </Button>
</Popconfirm>
```

## 4. 完整组件示例

```javascript
import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  message,
  Space,
  Popconfirm,
  Card,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { tagService } from '../../services/tag';

function Tags() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    loadTags(pagination.current, pagination.pageSize);
  }, []);

  const loadTags = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await tagService.getTagList({
        page,
        page_size: pageSize,
        sort: '-created_at',
      });
      
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = response.data.total || responseData.length || 0;
        }
      }
      
      const tagsData = responseData.map(tag => ({
        id: tag.id,
        name: tag.name,
        createTime: tag.created_at || tag.create_time || '-',
      }));
      
      setTags(tagsData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载标签列表失败');
      setTags([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingTag(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingTag(record);
    form.setFieldsValue({
      name: record.name,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await tagService.deleteTag(id);
      message.success('删除成功');
      loadTags(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || '删除失败');
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (editingTag) {
        await tagService.updateTag(editingTag.id, { name: values.name });
        message.success('更新成功');
      } else {
        await tagService.createTag({ name: values.name });
        message.success('创建成功');
      }
      setModalVisible(false);
      form.resetFields();
      loadTags(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || (editingTag ? '更新失败' : '创建失败'));
    }
  };

  const columns = [
    {
      title: '标签名称',
      dataIndex: 'name',
      key: 'name',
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
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个标签吗？"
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
    <Card>
      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          创建标签
        </Button>
      </div>
      
      <Table
        columns={columns}
        dataSource={tags}
        rowKey="id"
        loading={loading}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, pageSize) => {
            loadTags(page, pageSize);
          },
        }}
      />
      
      <Modal
        title={editingTag ? '编辑标签' : '创建标签'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
      >
        <Form form={form} onFinish={handleSubmit}>
          <Form.Item
            label="标签名称"
            name="name"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 100, message: '标签名称不能超过100个字符' },
            ]}
          >
            <Input placeholder="请输入标签名称" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

export default Tags;
```

## 5. 注意事项

1. **错误处理**: 所有 API 调用都应该使用 `try-catch` 包裹，并显示友好的错误提示
2. **数据格式转换**: 后端返回的字段名（如 `created_at`）需要转换为前端使用的字段名（如 `createTime`）
3. **分页处理**: 需要同时处理 `page_info` 和直接 `total` 两种格式
4. **UUID 格式**: 标签 ID 是 UUID 格式，正则表达式为：`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
5. **名称长度限制**: 标签名称不能超过 100 个字符
6. **排序参数**: 使用 `-字段名` 表示降序，直接使用字段名表示升序

## 6. 在 Select 下拉框中使用标签

如果需要在其他页面（如题目管理）的下拉框中选择标签：

```javascript
const [tags, setTags] = useState([]);

useEffect(() => {
  loadTags();
}, []);

const loadTags = async () => {
  try {
    const response = await tagService.getTagList({
      all: true, // 获取全部标签，不分页
      sort: 'name', // 按名称排序
    });
    
    let responseData = [];
    if (Array.isArray(response.data)) {
      responseData = response.data;
    } else if (response.data && typeof response.data === 'object') {
      responseData = response.data.rows || response.data.data || response.data.items || [];
    }
    
    setTags(responseData.map(tag => ({
      id: tag.id,
      name: tag.name,
    })));
  } catch (error) {
    message.error('加载标签列表失败');
  }
};

// 在 Select 中使用
<Select placeholder="请选择标签" mode="multiple">
  {tags.map(tag => (
    <Option key={tag.id} value={tag.id}>
      {tag.name}
    </Option>
  ))}
</Select>
```

