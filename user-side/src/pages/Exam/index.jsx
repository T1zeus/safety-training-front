import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Collapse, Tag, Alert, Spin, message } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, ExclamationCircleOutlined } from '@ant-design/icons';

import './index.less';
import { examService } from '../../services/exam'; 
import { examRecordService } from '../../services/examRecord';

const { Panel } = Collapse;

function Exam({ courseId: propCourseId }) {
  const { courseId: paramCourseId } = useParams();
  const courseId = propCourseId || paramCourseId;
  const navigate = useNavigate();
  const [examData, setExamData] = useState(null);
  const [historyScore, setHistoryScore] = useState(null);
  const [isExpired, setIsExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attemptsCount, setAttemptsCount] = useState(0);

  useEffect(() => {
    if (courseId) {
      loadExamData();
    }
  }, [courseId]);

  useEffect(() => {
    if (examData && examData.id) {
      loadHistoryScore();
      checkExamStatus();
    }
  }, [examData]);

  const loadExamData = async () => {
    setLoading(true);
    try {
      // 查找关联到该课程的考试
      const response = await examService.getExamList({
        related_type: 'course',
        related_id: courseId,
        all: true,
      });
      
      let exams = [];
      if (Array.isArray(response.data)) {
        exams = response.data;
      } else if (response.data && typeof response.data === 'object') {
        exams = response.data.data || response.data.items || [];
      }

      if (exams.length === 0) {
        // 使用模拟数据
        const mockExam = getMockExam(courseId);
        setExamData(mockExam);
      } else {
        // 使用第一个找到的考试
        const exam = exams[0];
        setExamData({
          id: exam.id,
          title: exam.title,
          description: exam.description,
          totalScore: exam.total_score || 100,
          passScore: exam.pass_score || 60,
          timeLimit: (exam.duration_minutes || 60) * 60, // 转换为秒
          maxAttempts: exam.max_attempts || 1,
          isQuestionRandom: exam.is_question_random || false,
          isOptionRandom: exam.is_option_random || false,
          deadline: exam.deadline,
          resultAnnounceTime: exam.result_announce_time,
        });
      }
    } catch (error) {
      console.error('加载考试信息失败:', error);
      message.error('加载考试信息失败');
      // 使用模拟数据
      const mockExam = getMockExam(courseId);
      setExamData(mockExam);
    } finally {
      setLoading(false);
    }
  };

  const loadHistoryScore = async () => {
    if (!examData || !examData.id) return;
    
    try {
      // 获取我的考试记录
      const response = await examRecordService.getMyExamRecords({
        exam_id: examData.id,
        all: true,
      });
      
      let records = [];
      if (Array.isArray(response.data)) {
        records = response.data;
      } else if (response.data && typeof response.data === 'object') {
        records = response.data.data || response.data.items || [];
      }

      if (records.length > 0) {
        // 找到最高分
        const highestScore = Math.max(...records.map(r => r.score || 0));
        setHistoryScore(highestScore);
        setAttemptsCount(records.length);
      } else {
        // 从 localStorage 读取（兼容旧数据）
        const resultKey = `exam_result_${courseId}`;
        const savedResult = localStorage.getItem(resultKey);
        if (savedResult) {
          try {
            const result = JSON.parse(savedResult);
            setHistoryScore(result.highestScore || null);
          } catch (error) {
            console.error('加载历史成绩失败:', error);
          }
        }
      }
    } catch (error) {
      console.error('加载历史成绩失败:', error);
      // 从 localStorage 读取（兼容旧数据）
      const resultKey = `exam_result_${courseId}`;
      const savedResult = localStorage.getItem(resultKey);
      if (savedResult) {
        try {
          const result = JSON.parse(savedResult);
          setHistoryScore(result.highestScore || null);
        } catch (error) {
          console.error('加载历史成绩失败:', error);
        }
      }
    }
  };

  const checkExamStatus = () => {
    if (!examData) return;
    
    const now = new Date();
    if (examData.deadline) {
      const deadline = new Date(examData.deadline);
      if (now > deadline) {
        setIsExpired(true);
      }
    }
    
    // 检查尝试次数
    if (examData.maxAttempts && attemptsCount >= examData.maxAttempts) {
      setIsExpired(true);
    }
  };

  // 模拟数据
  const getMockExam = (courseId) => {
    const mockExams = {
      1: {
        id: 1,
        title: '安全意识培训考试',
        totalScore: 100,
        passScore: 60,
        timeLimit: 3600,
        maxAttempts: 3,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        resultAnnounceTime: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
      },
      2: {
        id: 2,
        title: 'WEB知识扫盲考试',
        totalScore: 100,
        passScore: 60,
        timeLimit: 1800,
        maxAttempts: 3,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        resultAnnounceTime: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
      },
    };
    return mockExams[parseInt(courseId)] || mockExams[1];
  };

  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}/${month}/${day} ${hours}:${minutes}`;
  };

  const formatTimeLimit = (seconds) => {
    if (!seconds) return '不限';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}小时${minutes}分钟`;
    }
    return `${minutes}分钟`;
  };

  const handleEnterExam = async () => {
    if (!examData || !examData.id) {
      message.error('考试信息不完整');
      return;
    }

    try {
      setLoading(true);
      // 开始考试
      const response = await examRecordService.startExam({
        exam_id: examData.id,
      });
      
      const recordId = response.data?.id || response.data?.data?.id;
      if (recordId) {
        // 跳转到考试答题页面
        navigate(`/exam/record/${recordId}/taking`);
      } else {
        message.error('开始考试失败，请重试');
      }
    } catch (error) {
      console.error('开始考试失败:', error);
      message.error('开始考试失败，请重试');
      // 如果后端接口失败，使用旧的路由方式（兼容）
      navigate(`/exam/${courseId}/taking`);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !examData) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </Card>
    );
  }

  if (!examData) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <p>暂无考试信息</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="exam-info-page">
      <Card>
        <Collapse defaultActiveKey={['1']} ghost>
          <Panel
            header={
              <div className="exam-header-collapse">
                <span className="exam-title-text">{examData.title}</span>
                <span className="exam-total-score">总分: {examData.totalScore}分。</span>
              </div>
            }
            key="1"
          >
            <div className="exam-details">
              <div className="detail-item">
                <span className="detail-label">试卷提交截止时间:</span>
                <span className="detail-value">{formatDateTime(examData.deadline)}</span>
              </div>
              <div className="detail-warning">
                请务必在截止时间前提交,截止时间后提交不再计分
              </div>
              <div className="detail-item">
                <span className="detail-label">成绩公布时间:</span>
                <span className="detail-value">{formatDateTime(examData.resultAnnounceTime)}</span>
              </div>
            </div>
          </Panel>
        </Collapse>

        <div className="exam-info-card">
          <div className="info-item">
            <FileTextOutlined className="info-icon" />
            <span className="info-label">总分:</span>
            <span className="info-value">{examData.totalScore}分。</span>
          </div>
          <div className="info-item">
            <ClockCircleOutlined className="info-icon" />
            <span className="info-label">限定时间:</span>
            <span className="info-value">{formatTimeLimit(examData.timeLimit)}</span>
          </div>
          <div className="info-item">
            <CheckCircleOutlined className="info-icon" />
            <span className="info-label">及格分数:</span>
            <span className="info-value">{examData.passScore}分</span>
          </div>
          {examData.maxAttempts && (
            <div className="info-item">
              <span className="info-label">最大尝试次数:</span>
              <span className="info-value">{examData.maxAttempts}次</span>
            </div>
          )}
          {attemptsCount > 0 && (
            <div className="info-item">
              <span className="info-label">已尝试次数:</span>
              <span className="info-value">{attemptsCount}次</span>
            </div>
          )}
          {historyScore !== null && (
            <div className="info-item">
              <Tag color="blue">历史最高分：{historyScore}分</Tag>
            </div>
          )}
        </div>

        {isExpired && (
          <Alert
            message="考试提交时间已过, 不能再进行考试"
            type="error"
            showIcon
            style={{ marginBottom: 24 }}
          />
        )}

        <div className="exam-actions">
          <Button
            type="primary"
            size="large"
            onClick={handleEnterExam}
            disabled={isExpired}
            className="enter-exam-button"
          >
            进入考试
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default Exam;
