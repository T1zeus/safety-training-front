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
} from 'antd';
import { 
  SearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { examRecordService } from '../../services/examRecord';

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
    user_name: null,
  });

  useEffect(() => {
    loadRecords(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadRecords = async (page = 1, pageSize = 10, customFilters = null) => {
    setLoading(true);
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
      };
      
      // 只有企业管理员才传递 owner 参数，系统管理员不传 owner 以显示全部记录
      if (isEnterpriseAdmin) {
        params.owner = owner;
      }
      
      // 添加筛选条件
      if (activeFilters.user_name) {
        params.user_name = activeFilters.user_name;
      }

      const response = await examRecordService.getExamRecordList(params);
      
      let responseData = [];
      let total = 0;
      
      // 根据 API 文档，GET /api/v1/exam-record 返回格式为 { code, message, data: { page_info, rows: [...] } }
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
      user_name: values.user_name?.trim() || null,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize, newFilters);
  };

  const handleReset = () => {
    form.resetFields();
    const clearedFilters = {
      user_name: null,
    };
    setFilters(clearedFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecords(1, pagination.pageSize, clearedFilters);
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch (error) {
      return dateTimeStr;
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
      render: (_, record) => {
        const userName = record.user_name || record.username || record.user || record.name || record.userName;
        return userName && String(userName).trim() ? String(userName).trim() : '-';
      },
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
          <Button 
            icon={<ReloadOutlined />} 
            onClick={() => loadRecords(pagination.current, pagination.pageSize)}
          >
            刷新
          </Button>
        }
      >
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
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                查询
              </Button>
              <Button onClick={handleReset}>
                重置
              </Button>
            </Space>
          </Form.Item>
        </Form>
        <Table
          columns={columns}
          dataSource={records}
          rowKey={(record, index) => {
            if (record.id) {
              return record.id;
            }
            const user = record.user_name || record.user || record.username || record.name || 'unknown';
            const examId = record.exam_id || record.examId || 'no-exam';
            const owner = record.owner || 'no-owner';
            const timestamp = record.started_at || record.submitted_at || record.created_at || index;
            return `${owner}_${user}_${examId}_${timestamp}_${index}`;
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

