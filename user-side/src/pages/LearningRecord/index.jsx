import { useState, useEffect } from 'react';
import { 
  Table, 
  Card,
  Tag,
  Empty,
  Spin,
} from 'antd';
import dayjs from 'dayjs';

import './index.less';
import { learningRecordService } from '../../services/learningRecord';

function LearningRecord() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    handleResize(); // 初始化
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const loadRecords = async () => {
    setLoading(true);
    try {
      // 获取当前登录用户信息
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      const userName = userInfo.name || userInfo.username || '';
      
      if (!userName) {
        console.warn('无法获取当前用户名');
        setRecords([]);
        return;
      }

      // 自动使用当前用户名查询
      const params = {
        user_name: userName,
      };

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
        console.error('加载学习记录失败:', error.message);
      } else {
        // 500错误时静默处理，只显示空列表
        console.warn('后端返回500错误，显示空列表');
      }
      setRecords([]);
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
      title: '完成时间',
      dataIndex: 'completed_at',
      key: 'completed_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
  ];

  return (
    <div className="learning-record-page">
      <Card title="我的学习记录">
        <Table
          columns={columns}
          dataSource={records}
          rowKey={(record) => `${record.lesson_id}_${record.resource_id}_${record.user_name || 'unknown'}`}
          loading={loading}
          scroll={{ 
            x: 'max-content',
            y: isMobile ? undefined : 'calc(100vh - 300px)',
          }}
          pagination={{
            pageSize: 10,
            showSizeChanger: !isMobile,
            showTotal: (total) => `共 ${total} 条记录`,
            showQuickJumper: !isMobile,
            responsive: true,
          }}
          locale={{
            emptyText: <Empty description="暂无学习记录" />,
          }}
          size={isMobile ? 'small' : 'middle'}
        />
      </Card>
    </div>
  );
}

export default LearningRecord;

