import { useState, useEffect } from 'react';
import { 
  Table, 
  Card,
  Form, 
  Input, 
  Button,
  message, 
  Space, 
  Spin,
  Tag,
  Empty,
  Select,
} from 'antd';
import { 
  SearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { learningRecordService } from '../../services/learningRecord';
import { organizationService } from '../../services/organization';

function LearningRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [organizations, setOrganizations] = useState([]); // 组织列表
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  
  // 筛选条件
  const [filters, setFilters] = useState({
    user_name: null,
    owner: null, // 所属组织
    status: null, // 状态筛选：'completed' 已完成, 'learning' 学习中, 'started' 已开始
  });

  useEffect(() => {
    loadOrganizations();
    loadRecords(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadOrganizations = async () => {
    try {
      const response = await organizationService.getOrganizationList({
        all: true,
        sort: 'name',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setOrganizations(responseData);
    } catch (error) {
      setOrganizations([]);
    }
  };

  const loadRecords = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      
      // 只添加非空的筛选条件
      if (filters.user_name && filters.user_name.trim()) {
        params.user_name = filters.user_name.trim();
      }
      if (filters.owner) {
        params.owner = filters.owner;
      }
      // 状态筛选在前端处理（因为后端可能不支持状态筛选）

      const response = await learningRecordService.getLearningRecordList(params);
      
      let responseData = [];
      let total = 0;
      
      // 根据 API 文档，GET /api/v1/learning-record 返回格式为 { code, message, data: { rows: [...] } }
      // 优先使用 rows 字段
      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
        
        // 从 page_info 获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = responseData.length || 0;
        }
      } else if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      }
      
      // 前端状态筛选
      let filteredData = responseData;
      if (filters.status) {
        filteredData = responseData.filter(record => {
          if (filters.status === 'completed') {
            return record.completed_at;
          } else if (filters.status === 'learning') {
            return record.heartbeat_at && !record.completed_at;
          } else if (filters.status === 'started') {
            return record.started_at && !record.heartbeat_at && !record.completed_at;
          }
          return true;
        });
        // 如果进行了前端筛选，需要重新计算总数
        if (filters.status) {
          total = filteredData.length;
        }
      }
      
      setRecords(filteredData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      // 如果是500错误，可能是后端问题，但不影响显示空列表
      // 只在非500错误时显示错误提示
      if (error.status !== 500 && error.response?.status !== 500) {
        message.error(error.message || '加载学习记录失败');
      }
      setRecords([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (values) => {
    const newFilters = {
      user_name: values.user_name?.trim() || null,
      owner: values.owner || null,
      status: values.status || null,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize);
  };

  // 处理筛选条件变化，立即触发请求（用于 Select 组件的 onChange）
  const handleFilterChange = (key, value) => {
    const newFilters = {
      ...filters,
      [key]: value,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize);
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({
      user_name: null,
      owner: null,
      status: null,
    });
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize);
  };

  const formatDuration = (seconds) => {
    if (!seconds && seconds !== 0) return '-';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}小时${minutes}分钟${secs}秒`;
    } else if (minutes > 0) {
      return `${minutes}分钟${secs}秒`;
    } else {
      return `${secs}秒`;
    }
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch (error) {
      return dateTimeStr;
    }
  };

  const getStatusTag = (record) => {
    if (record.completed_at) {
      return <Tag color="success">已完成</Tag>;
    } else if (record.heartbeat_at) {
      return <Tag color="processing">学习中</Tag>;
    } else if (record.started_at) {
      return <Tag color="default">已开始</Tag>;
    } else {
      return <Tag color="default">未开始</Tag>;
    }
  };

  const columns = [
    {
      title: '用户名',
      key: 'user_name',
      width: 120,
      render: (_, record) => {
        // 尝试多种可能的字段名
        const userName = record.user_name || record.username || record.user || record.name || record.userName;
        // 如果 user_name 为空或未定义，显示 '-'
        return userName && String(userName).trim() ? String(userName).trim() : '-';
      },
    },
    {
      title: '所属组织',
      dataIndex: 'owner',
      key: 'owner',
      width: 150,
      ellipsis: true,
      render: (value) => {
        // 尝试从组织列表中查找显示名称
        const org = organizations.find(o => o.name === value);
        return org ? (org.display_name || org.name) : (value || '-');
      },
    },
    {
      title: '课程名称',
      key: 'course_name',
      width: 200,
      ellipsis: true,
      render: (_, record) => {
        // 直接使用返回数据中的 course 对象
        if (record.course) {
          return record.course.title || record.course.name || '-';
        }
        return '-';
      },
    },
    {
      title: '章节名称',
      key: 'chapter_name',
      width: 200,
      ellipsis: true,
      render: (_, record) => {
        // 直接使用返回数据中的 chapter 对象
        if (record.chapter) {
          return record.chapter.title || record.chapter.name || '-';
        }
        return '-';
      },
    },
    {
      title: '课时名称',
      key: 'lesson_name',
      width: 200,
      ellipsis: true,
      render: (_, record) => {
        // 直接使用返回数据中的 lesson 对象
        if (record.lesson) {
          return record.lesson.title || record.lesson.name || '-';
        }
        return record.lesson_id || '-';
      },
    },
    {
      title: '当前学习位置',
      dataIndex: 'current_position',
      key: 'current_position',
      width: 150,
      render: (value) => formatDuration(value),
    },
    {
      title: '最大学习位置',
      dataIndex: 'max_position',
      key: 'max_position',
      width: 150,
      render: (value) => formatDuration(value),
    },
    {
      title: '学习进度',
      key: 'progress',
      width: 120,
      render: (_, record) => {
        // 如果已完成，进度固定为100%
        if (record.completed_at) {
          return '100%';
        }
        
        // 未完成时，根据 current_position / max_position 计算
        if (!record.max_position || record.max_position === 0) {
          return '-';
        }
        const progress = Math.round((record.current_position / record.max_position) * 100);
        return `${progress}%`;
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, record) => getStatusTag(record),
    },
    {
      title: '开始时间',
      dataIndex: 'started_at',
      key: 'started_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '最后心跳时间',
      dataIndex: 'heartbeat_at',
      key: 'heartbeat_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '完成时间',
      dataIndex: 'completed_at',
      key: 'completed_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
  ];

  return (
    <Card className="learning-records-card">
        <Form
          form={form}
          layout="inline"
          onFinish={handleSearch}
          style={{ marginBottom: 16 }}
        >
          <Form.Item name="user_name" label="用户名">
            <Input 
              placeholder="请输入用户名" 
              allowClear
              style={{ width: 150 }}
            />
          </Form.Item>
          <Form.Item name="owner" label="所属组织">
            <Select 
              placeholder="全部组织" 
              allowClear
              showSearch
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              style={{ width: 200 }}
              onChange={(value) => {
                form.setFieldsValue({ owner: value });
                handleFilterChange('owner', value || null);
              }}
            >
              {organizations.map(org => (
                <Select.Option key={org.name} value={org.name} label={org.display_name || org.name}>
                  {org.display_name || org.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select 
              placeholder="全部状态" 
              allowClear
              style={{ width: 120 }}
            >
              <Select.Option value="completed">已完成</Select.Option>
              <Select.Option value="learning">学习中</Select.Option>
              <Select.Option value="started">已开始</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Space>
              <Button 
                type="primary" 
                icon={<SearchOutlined />} 
                htmlType="submit"
              >
                查询
              </Button>
              <Button 
                icon={<ReloadOutlined />} 
                onClick={handleReset}
              >
                重置
              </Button>
            </Space>
          </Form.Item>
        </Form>

        <Table
          columns={columns}
          dataSource={records}
          rowKey={(record, index) => {
            // 优先使用 id 字段（如果存在）
            if (record.id) {
              return record.id;
            }
            // 否则使用组合字段，并添加索引确保唯一性
            const user = record.user_name || record.user || record.username || record.name || 'unknown';
            const lessonId = record.lesson_id || 'no-lesson';
            const resourceId = record.resource_id || 'no-resource';
            const owner = record.owner || 'no-owner';
            // 添加 started_at 或索引来确保唯一性
            const timestamp = record.started_at || record.heartbeat_at || record.completed_at || index;
            return `${owner}_${user}_${lessonId}_${resourceId}_${timestamp}_${index}`;
          }}
          loading={loading}
          scroll={{ x: 1500 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: (page, pageSize) => {
              loadRecords(page, pageSize);
            },
            onShowSizeChange: (current, size) => {
              loadRecords(1, size);
            },
          }}
          locale={{
            emptyText: <Empty description="暂无学习记录" />,
          }}
        />
    </Card>
  );
}

export default LearningRecords;

