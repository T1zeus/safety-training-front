import { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Form,
  Input,
  Select,
  Button,
  message,
  Space,
  Tag,
  Empty,
  Switch,
  Tooltip,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  DownloadOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { learningRecordService } from '../../services/learningRecord';
import { exportToCSV } from '../../utils/csvExport';

const { Option } = Select;

function LearningRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  // 自动刷新开关（默认启用）
  const [autoRefresh, setAutoRefresh] = useState(true);

  // 筛选条件
  const [filters, setFilters] = useState({
    user: null, // 用户(精确查询)
    course_title: null, // 课程标题(模糊查询)
    chapter_title: null, // 章节标题(模糊查询)
    lesson_title: null, // 课时标题(模糊查询)
    status: null, // 状态筛选
  });

  // 初始加载和筛选变化时加载
  useEffect(() => {
    loadRecords(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // 自动轮询：每10秒刷新一次进度
  useEffect(() => {
    if (!autoRefresh) return;

    const intervalId = setInterval(() => {
      // 静默刷新（不显示 loading）
      loadRecords(pagination.current, pagination.pageSize, null, true);
    }, 10000); // 10秒刷新一次

    return () => clearInterval(intervalId);
  }, [autoRefresh, pagination.current, pagination.pageSize, filters]);

  const loadRecords = async (page = 1, pageSize = 10, customFilters = null, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at', // 按创建时间降序
      };

      const activeFilters = customFilters || filters;

      // 只添加非空的筛选条件
      if (activeFilters.user && activeFilters.user.trim()) {
        params.user = activeFilters.user.trim();
      }
      if (activeFilters.course_title && activeFilters.course_title.trim()) {
        params.course_title = activeFilters.course_title.trim();
      }
      if (activeFilters.chapter_title && activeFilters.chapter_title.trim()) {
        params.chapter_title = activeFilters.chapter_title.trim();
      }
      if (activeFilters.lesson_title && activeFilters.lesson_title.trim()) {
        params.lesson_title = activeFilters.lesson_title.trim();
      }

      const response = await learningRecordService.getLearningRecordList(params);
      
      let responseData = [];
      let total = 0;
      
      // 根据 API 文档，GET /api/v1/learning-record 返回格式为 { code, message, data: { page_info: {...}, rows: [...] } }
      // 优先使用 rows 字段和 page_info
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
      
      setRecords(responseData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      if (!silent) {
        // 如果是500错误，可能是后端问题，但不影响显示空列表
        // 只在非500错误时显示错误提示
        if (error.status !== 500 && error.response?.status !== 500) {
          message.error(error.message || '加载学习记录失败');
        }
      }
      setRecords([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleSearch = (values) => {
    const newFilters = {
      user: values.user?.trim() || null,
      course_title: values.course_title?.trim() || null,
      chapter_title: values.chapter_title?.trim() || null,
      lesson_title: values.lesson_title?.trim() || null,
      status: values.status || null,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize);
  };


  const handleReset = () => {
    form.resetFields();
    setFilters({
      user: null,
      course_title: null,
      chapter_title: null,
      lesson_title: null,
      status: null,
    });
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize);
  };

  const handleExport = async () => {
    // 导出所有筛选后的数据，而不仅仅是当前页
    setLoading(true);
    try {
      // 使用 all: true 来获取所有筛选后的数据
      const params = {
        all: true, // 使用 all 参数获取全部数据
        sort: '-created_at',
      };
      
      // 添加当前筛选条件
      if (filters.user && filters.user.trim()) {
        params.user = filters.user.trim();
      }
      if (filters.course_title && filters.course_title.trim()) {
        params.course_title = filters.course_title.trim();
      }
      if (filters.chapter_title && filters.chapter_title.trim()) {
        params.chapter_title = filters.chapter_title.trim();
      }
      if (filters.lesson_title && filters.lesson_title.trim()) {
        params.lesson_title = filters.lesson_title.trim();
      }

      const response = await learningRecordService.getLearningRecordList(params);
      
      let allRecords = [];
      if (response.data && typeof response.data === 'object') {
        allRecords = response.data.rows || response.data.data || response.data.items || [];
      } else if (Array.isArray(response.data)) {
        allRecords = response.data;
      }

      // 前端状态筛选
      let filteredData = allRecords;
      if (filters.status) {
        filteredData = allRecords.filter(record => {
          if (filters.status === 'completed') {
            return record.completed_at;
          } else if (filters.status === 'learning') {
            return record.heartbeat_at && !record.completed_at;
          } else if (filters.status === 'started') {
            return record.started_at && !record.heartbeat_at && !record.completed_at;
          }
          return true;
        });
      }

      const customRenderers = {
        user_name: (value, record) => {
          // 尝试多种可能的字段名
          const userName = record.user_name || record.username || record.user || record.name || record.userName;
          return userName && String(userName).trim() ? String(userName).trim() : '-';
        },
        course_name: (value, record) => {
          // 直接使用返回数据中的 course 对象
          if (record.course) {
            return record.course.title || record.course.name || '-';
          }
          return '-';
        },
        chapter_name: (value, record) => {
          // 直接使用返回数据中的 chapter 对象
          if (record.chapter) {
            return record.chapter.title || record.chapter.name || '-';
          }
          return '-';
        },
        lesson_name: (value, record) => {
          // 直接使用返回数据中的 lesson 对象
          if (record.lesson) {
            return record.lesson.title || record.lesson.name || '-';
          }
          return record.lesson_id || '-';
        },
        status: (value, record) => {
          // 学习记录的状态判断
          if (record.completed_at) return '已完成';
          if (record.heartbeat_at) return '学习中';
          if (record.started_at) return '已开始';
          return '未开始';
        },
        current_position: (value) => {
          return formatDuration(value);
        },
        max_position: (value) => {
          return formatDuration(value);
        },
        progress: (value, record) => {
          if (record.completed_at) return '100%';
          // 使用 duration（视频总时长）作为分母
          // 使用 max_position（观看最大位置）作为分子
          const duration = record.duration ?? record.duration_seconds ??
                          record.lesson?.duration ?? record.lesson?.duration_seconds ??
                          record.resource?.duration ?? record.resource?.duration_seconds ??
                          record.max_position;
          const maxPosition = record.max_position ?? record.current_position ?? 0;
          if (!duration || duration === 0) return '-';
          const progress = Math.round((maxPosition / duration) * 100);
          return `${progress}%`;
        },
        started_at: (value) => {
          return formatDateTime(value);
        },
        heartbeat_at: (value) => {
          return formatDateTime(value);
        },
        completed_at: (value) => {
          return formatDateTime(value);
        },
      };
      exportToCSV(filteredData, columns, '学习记录', customRenderers);
    } catch (error) {
      message.error(error.message || '导出失败');
    } finally {
      setLoading(false);
    }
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
      render: (value) => value || '-',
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

        // 使用 duration（视频总时长）作为分母
        // 使用 max_position（观看最大位置）作为分子
        const duration = record.duration ?? record.duration_seconds ??
                        record.lesson?.duration ?? record.lesson?.duration_seconds ??
                        record.resource?.duration ?? record.resource?.duration_seconds ??
                        record.max_position;
        const maxPosition = record.max_position ?? record.current_position ?? 0;
        if (!duration || duration === 0) {
          return '-';
        }
        const progress = Math.round((maxPosition / duration) * 100);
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
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div className="filter-section" style={{ flex: 1, marginRight: 16 }}>
            <Form
              form={form}
              layout="inline"
              onFinish={handleSearch}
            >
              <Space wrap size={[0, 16]}>
                <Form.Item name="user" label="用户名">
                  <Input 
                    placeholder="请输入用户名" 
                    allowClear
                    style={{ width: 200 }}
                    onPressEnter={() => form.submit()}
                  />
                </Form.Item>
                <Form.Item name="course_title" label="课程名称">
                  <Input 
                    placeholder="请输入课程名称" 
                    allowClear
                    style={{ width: 200 }}
                    onPressEnter={() => form.submit()}
                  />
                </Form.Item>
                <Form.Item name="chapter_title" label="章节名称">
                  <Input 
                    placeholder="请输入章节名称" 
                    allowClear
                    style={{ width: 200 }}
                    onPressEnter={() => form.submit()}
                  />
                </Form.Item>
                <Form.Item name="lesson_title" label="课时名称">
                  <Input 
                    placeholder="请输入课时名称" 
                    allowClear
                    style={{ width: 200 }}
                    onPressEnter={() => form.submit()}
                  />
                </Form.Item>
                <Form.Item name="status" label="状态">
                  <Select 
                    placeholder="全部状态" 
                    allowClear
                    style={{ width: 120 }}
                  >
                    <Option value="completed">已完成</Option>
                    <Option value="learning">学习中</Option>
                    <Option value="started">已开始</Option>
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
              </Space>
            </Form>
          </div>
          <Space>
            <Tooltip title={autoRefresh ? "已启用自动刷新（每10秒）" : "已禁用自动刷新"}>
              <Switch
                checked={autoRefresh}
                onChange={setAutoRefresh}
                checkedChildren={<SyncOutlined spin={autoRefresh} />}
                unCheckedChildren={<SyncOutlined />}
              />
            </Tooltip>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExport}
            >
              导出CSV
            </Button>
          </Space>
        </div>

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

