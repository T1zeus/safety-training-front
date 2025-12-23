import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Collapse, Tag, Alert } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, ExclamationCircleOutlined } from '@ant-design/icons';

import './index.less';

const { Panel } = Collapse;

function Exam({ courseId }) {
  const navigate = useNavigate();
  const [examData, setExamData] = useState(null);
  const [historyScore, setHistoryScore] = useState(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    loadExamData();
    loadHistoryScore();
    checkExamStatus();
  }, [courseId]);

  useEffect(() => {
    if (examData) {
      checkExamStatus();
    }
  }, [examData]);

  const loadExamData = () => {
    const mockExams = {
      1: {
        id: 1,
        courseId: 1,
        title: '安全意识培训考试',
        totalScore: 100,
        timeLimit: 3600,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        resultAnnounceTime: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
        gradingMethod: '自动批改',
      },
      2: {
        id: 2,
        courseId: 2,
        title: 'WEB知识扫盲考试',
        totalScore: 100,
        timeLimit: 1800,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        resultAnnounceTime: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
        gradingMethod: '自动批改',
      },
    };

    const exam = mockExams[parseInt(courseId)] || mockExams[1];
    setExamData(exam);
  };

  const loadHistoryScore = () => {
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
  };

  const checkExamStatus = () => {
    if (!examData) return;
    
    const now = new Date();
    const deadline = new Date(examData.deadline);
    
    if (now > deadline) {
      setIsExpired(true);
    }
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

  const handleEnterExam = () => {
    navigate(`/exam/${courseId}/taking`);
  };

  if (!examData) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <p>加载中...</p>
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
            <span className="info-label">批改方式:</span>
            <span className="info-value">{examData.gradingMethod}</span>
          </div>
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
