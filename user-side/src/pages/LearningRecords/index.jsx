import { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Tag,
  Empty,
  Spin,
  Form,
  Input,
  Select,
  Button,
  Space,
  message,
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
      // 获取当前登录用户信息
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      const owner = userInfo.owner;
      const isAdmin = userInfo.is_admin === true || userInfo.is_admin === 1 || userInfo.is_admin === 'true' || userInfo.is_admin === '1';
      
      // 判断用户类型：
      // 1. 系统管理员：owner === 'built-in' && is_admin === true → 显示全部记录（不传 owner）
      // 2. 企业管理员：owner !== 'built-in' && is_admin === true → 只显示本企业记录（传 owner）
      // 3. 员工：其他情况 → 只显示自己的记录（传 user_name）
      const isSystemAdmin = owner === 'built-in' && isAdmin;
      const isEnterpriseAdmin = owner && owner !== 'built-in' && isAdmin;
      
      if (!isSystemAdmin && !isEnterpriseAdmin) {
        message.error('您没有权限查看此页面');
        setRecords([]);
        return;
      }

      const activeFilters = customFilters || filters;

      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at', // 按创建时间降序
      };
      
      // 只有企业管理员才传递 owner 参数，系统管理员不传 owner 以显示全部记录
      if (isEnterpriseAdmin) {
        params.owner = owner;
      }
      
      // 添加筛选条件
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
      
      // 根据 API 文档，GET /api/v1/learning-record 返回格式为 { code, message, data: { rows: [...] } }
      if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
        
        // 优先使用 page_info.total
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = response.data.total || responseData.length || 0;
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
        message.error(error.message || '加载学习记录失败');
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
    loadRecords(1, pagination.pageSize, newFilters);
  };

  const handleReset = () => {
    form.resetFields();
    const clearedFilters = {
      user: null,
      course_title: null,
      chapter_title: null,
      lesson_title: null,
      status: null,
    };
    setFilters(clearedFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize, clearedFilters);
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
          const userName = record.user_name || record.username || record.user || record.name || record.userName;
          return userName && String(userName).trim() ? String(userName).trim() : '-';
        },
        course_name: (value, record) => {
          if (record.course) {
            return record.course.title || record.course.name || '-';
          }
          return '-';
        },
        chapter_name: (value, record) => {
          if (record.chapter) {
            return record.chapter.title || record.chapter.name || '-';
          }
          return '-';
        },
        lesson_name: (value, record) => {
          if (record.lesson) {
            return record.lesson.title || record.lesson.name || '-';
          }
          return '-';
        },
        status: (value, record) => {
          if (record.completed_at) return '已完成';
          if (record.heartbeat_at) return '学习中';
          if (record.started_at) return '已开始';
          return '未开始';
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
        const userName = record.user_name || record.username || record.user || record.name || record.userName;
        return userName && String(userName).trim() ? String(userName).trim() : '-';
      },
    },
    {
      title: '课程名称',
      key: 'course_name',
      width: 200,
      ellipsis: true,
      render: (_, record) => {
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
        if (record.lesson) {
          return record.lesson.title || record.lesson.name || '-';
        }
        return '-';
      },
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
      title: '完成时间',
      dataIndex: 'completed_at',
      key: 'completed_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
  ];

  return (
    <div className="learning-records-page">
      <Card
        title="学习记录"
        extra={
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
            <Button
              icon={<ReloadOutlined />}
              onClick={() => loadRecords(pagination.current, pagination.pageSize)}
            >
              刷新
            </Button>
          </Space>
        }
      >
        <div className="filter-section" style={{ marginBottom: 16 }}>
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
                  <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                    查询
                  </Button>
                  <Button onClick={handleReset} icon={<ReloadOutlined />}>
                    重置
                  </Button>
                </Space>
              </Form.Item>
            </Space>
          </Form>
        </div>
        <Table
          columns={columns}
          dataSource={records}
          rowKey={(record, index) => {
            if (record.id) {
              return record.id;
            }
            const user = record.user_name || record.user || record.username || record.name || 'unknown';
            const lessonId = record.lesson_id || 'no-lesson';
            const resourceId = record.resource_id || 'no-resource';
            const owner = record.owner || 'no-owner';
            const timestamp = record.started_at || record.heartbeat_at || record.completed_at || index;
            return `${owner}_${user}_${lessonId}_${resourceId}_${timestamp}_${index}`;
          }}
          loading={loading}
          scroll={{ 
            x: 'max-content',
          }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`,
            showQuickJumper: true,
            onChange: (page, pageSize) => {
              setPagination(prev => ({ ...prev, current: page, pageSize }));
              loadRecords(page, pageSize);
            },
            onShowSizeChange: (current, size) => {
              setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
              loadRecords(1, size);
            },
          }}
          locale={{
            emptyText: <Empty description="暂无学习记录" />,
          }}
        />
      </Card>
    </div>
  );
}

export default LearningRecords;

