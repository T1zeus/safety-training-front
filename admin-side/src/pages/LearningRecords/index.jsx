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
} from 'antd';
import { 
  SearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { learningRecordService } from '../../services/learningRecord';

function LearningRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  
  // 筛选条件
  const [filters, setFilters] = useState({
    lesson_id: null,
    resource_id: null,
    course_id: null,
    chapter_id: null,
    user_name: null,
  });

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadRecords = async () => {
    setLoading(true);
    try {
      const params = {};
      
      // 只添加非空的筛选条件
      if (filters.lesson_id && filters.lesson_id.trim()) {
        params.lesson_id = filters.lesson_id.trim();
      }
      if (filters.resource_id && filters.resource_id.trim()) {
        params.resource_id = filters.resource_id.trim();
      }
      if (filters.course_id && filters.course_id.trim()) {
        params.course_id = filters.course_id.trim();
      }
      if (filters.chapter_id && filters.chapter_id.trim()) {
        params.chapter_id = filters.chapter_id.trim();
      }
      if (filters.user_name && filters.user_name.trim()) {
        params.user_name = filters.user_name.trim();
      }

      const response = await learningRecordService.getLearningRecordList(params);
      
      let responseData = [];
      
      // 根据 API 文档，GET /api/v1/learning-record 返回格式为 { code, message, data: { rows: [...] } }
      // 优先使用 rows 字段
      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
      } else if (Array.isArray(response.data)) {
        responseData = response.data;
      }
      
      setRecords(responseData);
    } catch (error) {
      console.error('加载学习记录失败:', error);
      
      // 如果是500错误，可能是后端问题，但不影响显示空列表
      // 只在非500错误时显示错误提示
      if (error.status !== 500 && error.response?.status !== 500) {
        message.error(error.message || '加载学习记录失败');
      } else {
        // 500错误时静默处理，只显示空列表
        console.warn('后端返回500错误，显示空列表');
      }
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (values) => {
    const newFilters = {
      lesson_id: values.lesson_id?.trim() || null,
      resource_id: values.resource_id?.trim() || null,
      course_id: values.course_id?.trim() || null,
      chapter_id: values.chapter_id?.trim() || null,
      user_name: values.user_name?.trim() || null,
    };
    setFilters(newFilters);
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({
      lesson_id: null,
      resource_id: null,
      course_id: null,
      chapter_id: null,
      user_name: null,
    });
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
      dataIndex: 'user_name',
      key: 'user_name',
      width: 120,
    },
    {
      title: '课时ID',
      dataIndex: 'lesson_id',
      key: 'lesson_id',
      width: 200,
      ellipsis: true,
    },
    {
      title: '资源ID',
      dataIndex: 'resource_id',
      key: 'resource_id',
      width: 200,
      ellipsis: true,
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
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="lesson_id" label="课时ID">
            <Input 
              placeholder="请输入课时ID" 
              allowClear
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="resource_id" label="资源ID">
            <Input 
              placeholder="请输入资源ID" 
              allowClear
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="course_id" label="课程ID">
            <Input 
              placeholder="请输入课程ID" 
              allowClear
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="chapter_id" label="章节ID">
            <Input 
              placeholder="请输入章节ID" 
              allowClear
              style={{ width: 200 }}
            />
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
          rowKey={(record) => `${record.lesson_id}_${record.resource_id}_${record.user_name || 'unknown'}`}
          loading={loading}
          scroll={{ x: 1500 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          locale={{
            emptyText: <Empty description="暂无学习记录" />,
          }}
        />
    </Card>
  );
}

export default LearningRecords;

