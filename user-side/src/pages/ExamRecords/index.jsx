import { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Tag,
  Empty,
  Spin,
  Form,
  Input,
  Button,
  Space,
  message,
  Select,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  DownloadOutlined,
} from '@ant-design/icons';

import './index.less';
import { examRecordService } from '../../services/examRecord';
import { exportToCSV } from '../../utils/csvExport';
import { getUserInfo, isSystemAdmin, isEnterpriseAdmin } from '../../utils/authHelpers';
import { PAGE_SIZE, EXAM_STATUS } from '../../utils/constants';
import { formatDateTime, extractDataList, extractPageInfo, getUserName } from '../../utils/dataHelpers';

function ExamRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  
  // 筛选条件
  const [filters, setFilters] = useState({
    user: null, // 用户(精确查询)
    exam_title: null, // 考试标题(模糊查询)
    status: null, // 状态筛选：0=进行中, 1=已提交, 2=已批阅
  });

  useEffect(() => {
    loadRecords(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadRecords = async (page = 1, pageSize = 10, customFilters = null) => {
    setLoading(true);
    try {
      // 获取当前登录用户信息
      const userInfo = getUserInfo();
      const owner = userInfo?.owner;

      // 判断用户类型
      const isSystemAdminValue = isSystemAdmin();
      const isEnterpriseAdminValue = isEnterpriseAdmin();

      if (!isSystemAdminValue && !isEnterpriseAdminValue) {
        message.error('您没有权限查看此页面');
        setRecords([]);
        return;
      }

      const activeFilters = customFilters || filters;

      const params = {
        page,
        page_size: pageSize,
      };

      // 只有企业管理员才传递 owner 参数，系统管理员不传 owner 以显示全部记录
      if (isEnterpriseAdminValue) {
        params.owner = owner;
      }
      
      // 添加筛选条件
      if (activeFilters.user && activeFilters.user.trim()) {
        params.user = activeFilters.user.trim();
      }
      if (activeFilters.exam_title && activeFilters.exam_title.trim()) {
        params.exam_title = activeFilters.exam_title.trim();
      }

      const response = await examRecordService.getExamRecordList(params);

      // 使用工具函数提取数据
      let responseData = extractDataList(response);
      const pageInfo = extractPageInfo(response);
      let total = pageInfo.total;
      
      // 前端状态筛选（如果后端不支持状态筛选）
      let filteredData = responseData;
      if (activeFilters.status !== null && activeFilters.status !== undefined && activeFilters.status !== '') {
        filteredData = responseData.filter(record => {
          const recordStatus = record.status;
          // status: 0=进行中, 1=已提交, 2=已批阅
          return recordStatus === activeFilters.status || 
                 (typeof recordStatus === 'string' && String(recordStatus) === String(activeFilters.status));
        });
        // 如果进行了前端筛选，需要重新计算总数
        total = filteredData.length;
      }
      
      setRecords(filteredData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载考试记录失败');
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
      user: values.user?.trim() || null,
      exam_title: values.exam_title?.trim() || null,
      status: values.status !== undefined && values.status !== null && values.status !== '' ? values.status : null,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize, newFilters);
  };

  const handleReset = () => {
    form.resetFields();
    const clearedFilters = {
      user: null,
      exam_title: null,
      status: null,
    };
    setFilters(clearedFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize, clearedFilters);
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
      if (filters.exam_title && filters.exam_title.trim()) {
        params.exam_title = filters.exam_title.trim();
      }

      const response = await examRecordService.getExamRecordList(params);

      let allRecords = extractDataList(response);

      // 前端状态筛选
      let filteredData = allRecords;
      if (filters.status !== null && filters.status !== undefined && filters.status !== '') {
        filteredData = allRecords.filter(record => {
          return String(record.status) === String(filters.status);
        });
      }

      const customRenderers = {
        user_name: (value, record) => getUserName(record),
        exam: (value, record) => {
          if (record.exam && record.exam.title) {
            return record.exam.title;
          }
          const examId = record.exam_id || record.examId || record.exam;
          return examId || '-';
        },
        status: (value) => {
          const statusMap = { 0: '进行中', 1: '已提交', 2: '已批阅' };
          return statusMap[value] || value || '';
        },
        score: (value) => {
          return value !== null && value !== undefined ? `${value} 分` : '-';
        },
        started_at: (value) => formatDateTime(value),
        submitted_at: (value) => formatDateTime(value),
      };
      exportToCSV(filteredData, columns, '考试记录', customRenderers);
    } catch (error) {
      message.error(error.message || '导出失败');
    } finally {
      setLoading(false);
    }
  };

  const getStatusName = (status) => {
    const statusMap = {
      0: '进行中',
      1: '已提交',
      2: '已批阅',
    };
    return statusMap[status] || '未知';
  };

  const getStatusColor = (status) => {
    const colorMap = {
      0: 'processing',
      1: 'warning',
      2: 'success',
    };
    return colorMap[status] || 'default';
  };

  const columns = [
    {
      title: '用户名',
      key: 'user_name',
      width: 150,
      render: (_, record) => getUserName(record),
    },
    {
      title: '考试名称',
      key: 'exam',
      width: 200,
      ellipsis: true,
      render: (_, record) => {
        // 优先使用记录中直接返回的exam对象
        if (record.exam && record.exam.title) {
          return record.exam.title;
        }
        // 如果没有exam对象，尝试通过exam_id查找（兼容处理）
        const examId = record.exam_id || record.examId || record.exam;
        return examId || '-';
      },
    },
    {
      title: '得分',
      dataIndex: 'score',
      key: 'score',
      width: 100,
      render: (score) => score !== null && score !== undefined ? `${score} 分` : '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={getStatusColor(status)}>
          {getStatusName(status)}
        </Tag>
      ),
    },
    {
      title: '开始时间',
      dataIndex: 'started_at',
      key: 'started_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '提交时间',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
  ];

  return (
    <div className="exam-records-page">
      <Card 
        title="考试记录"
        extra={
          <Space>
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
              <Form.Item name="exam_title" label="考试名称">
                <Input 
                  placeholder="请输入考试名称" 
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
                  <Select.Option value={0}>进行中</Select.Option>
                  <Select.Option value={1}>已提交</Select.Option>
                  <Select.Option value={2}>已批阅</Select.Option>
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
          rowKey={(record) => {
            if (record.id) {
              return record.id;
            }
            const user = record.user_name || record.user || record.username || record.name || 'unknown';
            const examId = record.exam_id || record.examId || 'no-exam';
            const owner = record.owner || 'no-owner';
            const timestamp = record.started_at || record.submitted_at || record.created_at || 'no-time';
            return `${owner}_${user}_${examId}_${timestamp}`;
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
            emptyText: <Empty description="暂无考试记录" />,
          }}
        />
      </Card>
    </div>
  );
}

export default ExamRecords;

