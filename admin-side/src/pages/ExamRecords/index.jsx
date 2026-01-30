import { useState, useEffect, Fragment } from 'react';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select,
  message, 
  Space, 
  Spin,
  Descriptions,
  Tag,
  Card,
} from 'antd';
import { 
  EyeOutlined,
  LeftOutlined,
  RightOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

import './index.less';
import { examRecordService } from '../../services/examRecord';
import { examService } from '../../services/exam';
import { organizationService } from '../../services/organization';
import { exportToCSV } from '../../utils/csvExport';

const { Option } = Select;

function ExamRecords() {
  const [records, setRecords] = useState([]);
  const [exams, setExams] = useState([]);
  const [examMap, setExamMap] = useState({}); // { examId: { title, ... } }
  const [organizations, setOrganizations] = useState([]); // 组织列表
  const [loading, setLoading] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0); // 当前查看的题目索引
  
  const [form] = Form.useForm();
  
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // 筛选条件
  const [filters, setFilters] = useState({
    exam_id: null,
    user_name: null,
    owner: null, // 所属组织
    status: null,
  });

  useEffect(() => {
    loadExams();
    loadOrganizations();
    loadRecords(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadExams = async () => {
    try {
      const response = await examService.getExamList({
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setExams(responseData);
    } catch (error) {
      setExams([]);
    }
  };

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
    loadRecordsWithFilters(page, pageSize);
  };

  const handleFilterChange = (key, value) => {
    const newFilters = {
      ...filters,
      [key]: value,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    // 使用新的筛选条件立即加载
    loadRecordsWithFilters(1, pagination.pageSize, newFilters);
  };

  // 使用指定筛选条件加载记录
  const loadRecordsWithFilters = async (page = 1, pageSize = 10, customFilters = null) => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      const activeFilters = customFilters || filters;
      
      // 添加筛选条件
      if (activeFilters.exam_id) {
        params.exam_id = activeFilters.exam_id;
      }
      if (activeFilters.user_name) {
        params.user_name = activeFilters.user_name;
      }
      if (activeFilters.owner) {
        params.owner = activeFilters.owner;
      }
      // 状态筛选：0 是有效值，需要明确判断
      if (activeFilters.status !== null && activeFilters.status !== undefined && activeFilters.status !== '') {
        params.status = activeFilters.status;
      }

      const response = await examRecordService.getExamRecordList(params);
      
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        // 根据 API 文档，GET /api/v1/exam-record 返回格式为 { code, message, data: { page_info, rows: [...] } }
        // 优先使用 rows 字段
        responseData = response.data.rows || response.data.data || response.data.items || [];
        
        // 优先使用 page_info.total
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = response.data.total || responseData.length || 0;
        }
      }

      setRecords(responseData);
      
      // 从返回的数据中提取exam信息，构建examMap
      const examMapData = {};
      responseData.forEach(record => {
        // 如果记录中包含exam对象，直接使用
        if (record.exam && record.exam.id) {
          examMapData[record.exam.id] = record.exam;
        }
      });
      
      setExamMap(examMapData);
      
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载考试记录列表失败');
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

  const handleClearFilters = () => {
    const clearedFilters = {
      exam_id: null,
      user_name: null,
      owner: null,
      status: null,
    };
    setFilters(clearedFilters);
    form.resetFields();
    setPagination(prev => ({ ...prev, current: 1 }));
    loadRecordsWithFilters(1, pagination.pageSize, clearedFilters);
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
      if (filters.exam_id) {
        params.exam_id = filters.exam_id;
      }
      if (filters.user_name) {
        params.user_name = filters.user_name;
      }
      if (filters.owner) {
        params.owner = filters.owner;
      }
      if (filters.status !== null && filters.status !== undefined && filters.status !== '') {
        params.status = filters.status;
      }

      const response = await examRecordService.getExamRecordList(params);
      
      let allRecords = [];
      if (Array.isArray(response.data)) {
        allRecords = response.data;
      } else if (response.data && typeof response.data === 'object') {
        allRecords = response.data.rows || response.data.data || response.data.items || [];
      }

      // 定义自定义渲染器，处理状态等复杂字段
      const customRenderers = {
        user_name: (value, record) => {
          // 尝试多种可能的字段名
          const userName = record.user_name || record.username || record.user || record.name || record.userName;
          return userName && String(userName).trim() ? String(userName).trim() : '-';
        },
        owner: (value, record) => {
          // 尝试从组织列表中查找显示名称
          const org = organizations.find(o => o.name === value);
          return org ? (org.display_name || org.name) : (value || '-');
        },
        exam: (value, record) => {
          // 优先使用记录中直接返回的exam对象
          if (record.exam && record.exam.title) {
            return record.exam.title;
          }
          // 如果没有exam对象，尝试通过exam_id查找（兼容处理）
          const examId = record.exam_id || record.examId || record.exam;
          return getExamName(examId, record);
        },
        status: (value) => {
          const statusMap = { 0: '进行中', 1: '已提交', 2: '已批阅' };
          return statusMap[value] || value || '';
        },
        score: (value) => {
          return value !== null && value !== undefined ? `${value} 分` : '-';
        },
        started_at: (value) => {
          return formatDateTime(value);
        },
        submitted_at: (value) => {
          return formatDateTime(value);
        },
        created_at: (value) => {
          return formatDateTime(value);
        },
      };
      exportToCSV(allRecords, columns, '考试记录', customRenderers);
    } catch (error) {
      message.error(error.message || '导出失败');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = async (record) => {
    setViewingRecord(null);
    setCurrentQuestionIndex(0); // 重置到第一题
    setDetailModalVisible(true);
    setDetailLoading(true);
    
    try {
      const response = await examRecordService.getExamRecordDetail(record.id);
      let recordData = response.data;
      
      // 如果 paper_snapshot 中的题目没有正确答案，从考试题目接口重新加载
      if (recordData.exam_id && recordData.paper_snapshot && recordData.paper_snapshot.questions) {
        const hasNullCorrectAnswer = recordData.paper_snapshot.questions.some(
          q => q.correct_answer === null || q.correct_answer === undefined
        );
        
        if (hasNullCorrectAnswer) {
          try {
            // 从考试题目接口获取正确答案
            const questionsResponse = await examService.getExamQuestions(recordData.exam_id);
            let examQuestions = [];
            
            if (Array.isArray(questionsResponse.data)) {
              examQuestions = questionsResponse.data;
            } else if (questionsResponse.data && typeof questionsResponse.data === 'object') {
              // 根据 API 文档，GET /api/v1/exam/{id}/questions 返回格式为 { code, message, data: { questions: [...] } }
              // 优先使用 questions 字段
              examQuestions = questionsResponse.data.questions || questionsResponse.data.rows || questionsResponse.data.data || questionsResponse.data.items || [];
            }
            
            // 将正确答案合并到 paper_snapshot.questions 中
            if (examQuestions.length > 0) {
              recordData.paper_snapshot.questions = recordData.paper_snapshot.questions.map(snapshotQuestion => {
                // 查找对应的题目详情
                const examQuestion = examQuestions.find(eq => {
                  // 尝试多种可能的ID字段
                  const eqId = eq.Detail?.id || eq.detail?.id || eq.question?.id || eq.id || eq.question_id;
                  return eqId === snapshotQuestion.id;
                });
                
                if (examQuestion) {
                  // 提取正确答案
                  const questionData = examQuestion.Detail || examQuestion.detail || examQuestion.question || examQuestion;
                  const correctAnswer = questionData.correct_answer;
                  
                  // 如果找到了正确答案，更新 snapshot 中的题目
                  if (correctAnswer !== null && correctAnswer !== undefined) {
                    return {
                      ...snapshotQuestion,
                      correct_answer: correctAnswer,
                    };
                  }
                }
                
                return snapshotQuestion;
              });
            }
          } catch (questionsError) {
            // 如果加载失败，继续使用原始数据
          }
        }
      }
      
      setViewingRecord(recordData);
    } catch (error) {
      message.error(error.message || '加载考试记录详情失败');
      setViewingRecord(record);
    } finally {
      setDetailLoading(false);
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

  const getExamName = (examId, record) => {
    // 优先使用记录中直接返回的exam对象
    if (record && record.exam && record.exam.title) {
      return record.exam.title;
    }
    // 再检查 examMap
    if (examId && examMap[examId]) {
      return examMap[examId].title || '-';
    }
    // 最后检查 exams 列表
    const exam = exams.find(e => e.id === examId);
    if (exam) {
      return exam.title;
    }
    return examId || '-';
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch (error) {
      return dateTimeStr;
    }
  };

  const columns = [
    {
      title: '用户名',
      key: 'user_name',
      width: 150,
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
        return getExamName(examId, record);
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
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            查看
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Fragment>
      <Card className="exam-records-card">
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>考试记录管理</h2>
          <Button 
            icon={<DownloadOutlined />}
            onClick={handleExport}
          >
            导出CSV
          </Button>
        </div>

        {/* 筛选区域 */}
        <div className="filter-section" style={{ marginBottom: 16 }}>
          <Form form={form} layout="inline">
            <Space wrap size={[0, 16]}>
              <Form.Item label="考试">
                <Select
                  placeholder="全部考试"
                  allowClear
                  style={{ width: 200 }}
                  value={filters.exam_id}
                  onChange={(value) => handleFilterChange('exam_id', value)}
                >
                  {exams.map(exam => (
                    <Option key={exam.id} value={exam.id}>
                      {exam.title}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item label="用户名">
                <Input
                  placeholder="请输入用户名"
                  style={{ width: 150 }}
                  value={filters.user_name}
                  onChange={(e) => handleFilterChange('user_name', e.target.value || null)}
                  allowClear
                />
              </Form.Item>
              <Form.Item label="所属组织">
                <Select
                  placeholder="全部组织"
                  allowClear
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  style={{ width: 200 }}
                  value={filters.owner}
                  onChange={(value) => handleFilterChange('owner', value || null)}
                >
                  {organizations.map(org => (
                    <Option key={org.name} value={org.name} label={org.display_name || org.name}>
                      {org.display_name || org.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item label="状态">
                <Select
                  placeholder="全部状态"
                  allowClear
                  style={{ width: 120 }}
                  value={filters.status}
                  onChange={(value) => handleFilterChange('status', value)}
                >
                  <Option value={0}>进行中</Option>
                  <Option value={1}>已提交</Option>
                  <Option value={2}>已批阅</Option>
                </Select>
              </Form.Item>
              <Form.Item>
                <Button onClick={handleClearFilters}>
                  清除筛选
                </Button>
              </Form.Item>
            </Space>
          </Form>
        </div>

        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showTotal: (total) => `共 ${total} 条`,
            showSizeChanger: true,
            showQuickJumper: true,
            onChange: (page, pageSize) => {
              loadRecords(page, pageSize);
            },
            onShowSizeChange: (current, size) => {
              loadRecords(1, size);
            },
          }}
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* 详情弹窗 */}
      <Modal
        title="考试记录详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setViewingRecord(null);
          setCurrentQuestionIndex(0);
        }}
        footer={null}
        width={1200}
      >
        <Spin spinning={detailLoading}>
          {viewingRecord && (
            <div>
              <Descriptions column={1} bordered style={{ marginBottom: 24 }}>
                <Descriptions.Item label="记录ID">
                  {viewingRecord.id}
                </Descriptions.Item>
                <Descriptions.Item label="考试">
                  {(() => {
                    // 优先使用记录中直接返回的exam对象
                    if (viewingRecord.exam && viewingRecord.exam.title) {
                      return viewingRecord.exam.title;
                    }
                    // 如果没有exam对象，尝试通过exam_id查找（兼容处理）
                    const examId = viewingRecord.exam_id || viewingRecord.examId || viewingRecord.exam;
                    return getExamName(examId, viewingRecord);
                  })()}
                </Descriptions.Item>
                <Descriptions.Item label="用户名">
                  {(() => {
                    const userName = viewingRecord.user_name || viewingRecord.username || viewingRecord.user || viewingRecord.name || viewingRecord.userName;
                    return userName && String(userName).trim() ? String(userName).trim() : '-';
                  })()}
                </Descriptions.Item>
                <Descriptions.Item label="得分">
                  {viewingRecord.score !== null && viewingRecord.score !== undefined 
                    ? `${viewingRecord.score} 分` 
                    : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="是否通过">
                  {viewingRecord.passed !== undefined ? (
                    <Tag color={viewingRecord.passed ? 'success' : 'error'}>
                      {viewingRecord.passed ? '通过' : '未通过'}
                    </Tag>
                  ) : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={getStatusColor(viewingRecord.status)}>
                    {getStatusName(viewingRecord.status)}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="开始时间">
                  {formatDateTime(viewingRecord.started_at)}
                </Descriptions.Item>
                <Descriptions.Item label="提交时间">
                  {formatDateTime(viewingRecord.submitted_at)}
                </Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {formatDateTime(viewingRecord.created_at)}
                </Descriptions.Item>
              </Descriptions>

              {/* 试卷快照 */}
              {viewingRecord.paper_snapshot && (
                <Card title="试卷快照" style={{ marginBottom: 24 }}>
                  {viewingRecord.paper_snapshot.exam && (
                    <Descriptions column={2} bordered style={{ marginBottom: 16 }}>
                      <Descriptions.Item label="考试标题">
                        {viewingRecord.paper_snapshot.exam.title}
                      </Descriptions.Item>
                      <Descriptions.Item label="总分">
                        {viewingRecord.paper_snapshot.exam.total_score} 分
                      </Descriptions.Item>
                      <Descriptions.Item label="及格分数">
                        {viewingRecord.paper_snapshot.exam.pass_score} 分
                      </Descriptions.Item>
                      <Descriptions.Item label="考试时长">
                        {viewingRecord.paper_snapshot.exam.duration_minutes} 分钟
                      </Descriptions.Item>
                    </Descriptions>
                  )}

                  {/* 题目列表 - 使用左右分栏布局 */}
                  {viewingRecord.paper_snapshot.questions && viewingRecord.paper_snapshot.questions.length > 0 && (
                    <div style={{ display: 'flex', gap: 24, marginTop: 24 }}>
                      {/* 左侧：题目导航 */}
                      <div style={{ width: 280, flexShrink: 0 }}>
                        <div style={{ 
                          background: '#fff', 
                          border: '1px solid #e8e8e8', 
                          borderRadius: 8, 
                          padding: 16,
                          position: 'sticky',
                          top: 20,
                        }}>
                          <div style={{ marginBottom: 12, fontSize: 16, fontWeight: 600 }}>
                            题目导航
                          </div>
                          <div style={{ marginBottom: 12 }}>
                            <Tag color="blue">共 {viewingRecord.paper_snapshot.questions.length} 题</Tag>
                          </div>
                          <div style={{ 
                            display: 'grid', 
                            gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', 
                            gap: 8,
                            maxWidth: '100%'
                          }}>
                            {viewingRecord.paper_snapshot.questions.map((question, index) => {
                              const answer = viewingRecord.paper_snapshot.answers?.find(
                                a => a.question_id === question.id
                              );
                              const isCorrect = answer?.is_correct;
                              const isCurrent = index === currentQuestionIndex;
                              
                              return (
                                <div
                                  key={question.id || index}
                                  onClick={() => setCurrentQuestionIndex(index)}
                                  style={{
                                    width: '100%',
                                    paddingTop: '100%',
                                    position: 'relative',
                                    border: `2px solid ${
                                      isCurrent 
                                        ? '#1890ff' 
                                        : isCorrect 
                                        ? '#52c41a' 
                                        : '#ff4d4f'
                                    }`,
                                    borderRadius: 8,
                                    cursor: 'pointer',
                                    fontWeight: isCurrent ? 600 : 500,
                                    color: isCurrent 
                                      ? '#1890ff' 
                                      : isCorrect 
                                      ? '#52c41a' 
                                      : '#ff4d4f',
                                    background: isCurrent 
                                      ? '#e6f7ff' 
                                      : isCorrect 
                                      ? '#f6ffed' 
                                      : '#fff1f0',
                                    transition: 'all 0.3s ease',
                                    userSelect: 'none',
                                    boxSizing: 'border-box',
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isCurrent) {
                                      e.currentTarget.style.transform = 'translateY(-2px)';
                                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.15)';
                                    }
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isCurrent) {
                                      e.currentTarget.style.transform = 'translateY(0)';
                                      e.currentTarget.style.boxShadow = 'none';
                                    }
                                  }}
                                  title={`题目 ${index + 1} - ${isCorrect ? '正确' : '错误'}`}
                                >
                                  <span style={{
                                    position: 'absolute',
                                    top: '50%',
                                    left: '50%',
                                    transform: 'translate(-50%, -50%)',
                                    fontSize: 14,
                                    lineHeight: 1,
                                  }}>
                                    {index + 1}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* 右侧：当前题目详情 */}
                      <div style={{ flex: 1 }}>
                        {(() => {
                          const question = viewingRecord.paper_snapshot.questions[currentQuestionIndex];
                          if (!question) return null;
                          
                          const answer = viewingRecord.paper_snapshot.answers?.find(
                            a => a.question_id === question.id
                          );
                          const isCorrect = answer?.is_correct;
                          const score = answer?.score || 0;
                          
                          // 将答案值转换为选项标签（A、B、C...）
                          // 根据API文档：label是选项内容，value是选项标签（A、B、C等）
                          // 答案值应该是选项的value（A、B、C等），显示时也应该显示value
                          const formatAnswerToLabels = (answerValue, options) => {
                            if (!options || !Array.isArray(options)) return '';
                            
                            if (answerValue === null || answerValue === undefined) return '';
                            
                            // 判断题：布尔值
                            if (typeof answerValue === 'boolean') {
                              return answerValue ? '正确' : '错误';
                            }
                            
                            // 处理JSON字符串格式
                            let processedAnswer = answerValue;
                            if (typeof answerValue === 'string') {
                              try {
                                const parsed = JSON.parse(answerValue);
                                processedAnswer = parsed;
                              } catch (e) {
                                // 不是JSON字符串，保持原值
                              }
                            }
                            
                            // 单选题或多选题：数组或单个值
                            const answerArray = Array.isArray(processedAnswer) ? processedAnswer : [processedAnswer];
                            
                            const labels = answerArray
                              .map(ans => {
                                // 查找匹配的选项
                                // 先尝试匹配value（选项标签A、B、C等）
                                let matchedOption = options.find(opt => {
                                  const optValue = opt.value !== undefined && opt.value !== null && opt.value !== ''
                                    ? opt.value
                                    : null;
                                  return optValue !== null && (String(optValue) === String(ans) || optValue === ans);
                                });
                                
                                // 如果没找到，再尝试匹配label（选项内容，兼容旧数据）
                                if (!matchedOption) {
                                  matchedOption = options.find(opt => {
                                    const optLabel = opt.label !== undefined && opt.label !== null && opt.label !== ''
                                      ? opt.label
                                      : null;
                                    return optLabel !== null && String(optLabel) === String(ans);
                                  });
                                  
                                  // 如果通过label找到，返回其value（选项标签）
                                  if (matchedOption) {
                                    return matchedOption.value !== undefined && matchedOption.value !== null && matchedOption.value !== ''
                                      ? matchedOption.value
                                      : matchedOption.label;
                                  }
                                }
                                
                                // 如果找到匹配的选项，返回其value（选项标签）
                                // 如果value为空，返回label（兼容旧数据）
                                if (matchedOption) {
                                  return matchedOption.value !== undefined && matchedOption.value !== null && matchedOption.value !== ''
                                    ? matchedOption.value
                                    : matchedOption.label;
                                }
                                
                                // 如果找不到匹配的选项，返回原值（可能已经是value格式）
                                return String(ans);
                              })
                              .filter(label => label !== null && label !== undefined);
                            
                            return labels.length > 0 ? labels.join('、') : '';
                          };
                          
                          const userAnswerLabels = answer ? formatAnswerToLabels(answer.answer, question.options) : '';
                          const correctAnswerLabels = question.correct_answer !== undefined && question.correct_answer !== null
                            ? formatAnswerToLabels(question.correct_answer, question.options)
                            : '';
                          
                          return (
                            <>
                              <Card 
                                key={question.id || currentQuestionIndex} 
                                style={{ marginBottom: 16 }}
                                title={
                                  <Space wrap>
                                    <span>第 {currentQuestionIndex + 1} 题</span>
                                    <Tag color={question.type === 1 ? 'blue' : question.type === 2 ? 'green' : 'orange'}>
                                      {question.type === 1 ? '单选题' : question.type === 2 ? '多选题' : '判断题'}
                                    </Tag>
                                    <Tag color={isCorrect ? 'success' : 'error'}>
                                      {isCorrect ? '正确' : '错误'}
                                    </Tag>
                                    <span>得分: {score} / {question.points || 0} 分</span>
                                  </Space>
                                }
                              >
                                <div style={{ marginBottom: 12 }}>
                                  <strong>题目内容：</strong>
                                  <div>{question.content}</div>
                                </div>
                                
                                {question.options && question.options.length > 0 && (
                                  <div style={{ marginBottom: 12 }}>
                                    <strong>选项：</strong>
                                    <div style={{ marginTop: 8 }}>
                                      {question.options.map((option, optIndex) => (
                                        <div key={optIndex} style={{ marginBottom: 4 }}>
                                          {/* 显示顺序：value 在前（A/B/C...），label 在后（内容） */}
                                          {option.value !== undefined && option.value !== null
                                            ? String(option.value)
                                            : String.fromCharCode(65 + optIndex)
                                          }
                                          ：{option.label}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                
                                {/* 同时显示用户答案和正确答案 */}
                                <div style={{ marginBottom: 12 }}>
                                  <strong>用户答案：</strong>
                                  <div style={{ color: isCorrect ? '#52c41a' : '#ff4d4f' }}>
                                    {userAnswerLabels || (answer ? JSON.stringify(answer.answer) : '未作答')}
                                  </div>
                                </div>
                                
                                {question.correct_answer !== undefined && question.correct_answer !== null && (
                                  <div style={{ marginBottom: 12 }}>
                                    <strong>正确答案：</strong>
                                    <div style={{ color: '#52c41a', fontWeight: 'bold' }}>
                                      {correctAnswerLabels || (
                                        Array.isArray(question.correct_answer) 
                                          ? question.correct_answer.join('、')
                                          : typeof question.correct_answer === 'boolean'
                                          ? (question.correct_answer ? '正确' : '错误')
                                          : String(question.correct_answer)
                                      )}
                                    </div>
                                  </div>
                                )}
                                
                                {question.explanation && (
                                  <div style={{ marginTop: 12, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                                    <strong>解析：</strong>
                                    <div>{question.explanation}</div>
                                  </div>
                                )}
                              </Card>
                              
                              {/* 题目导航按钮 */}
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center',
                                marginTop: 16
                              }}>
                                <Button
                                  icon={<LeftOutlined />}
                                  disabled={currentQuestionIndex === 0}
                                  onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                                >
                                  上一题
                                </Button>
                                <span>
                                  {currentQuestionIndex + 1} / {viewingRecord.paper_snapshot.questions.length}
                                </span>
                                <Button
                                  icon={<RightOutlined />}
                                  disabled={currentQuestionIndex >= viewingRecord.paper_snapshot.questions.length - 1}
                                  onClick={() => setCurrentQuestionIndex(Math.min(
                                    viewingRecord.paper_snapshot.questions.length - 1, 
                                    currentQuestionIndex + 1
                                  ))}
                                >
                                  下一题
                                </Button>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </Spin>
      </Modal>
    </Fragment>
  );
}

export default ExamRecords;

