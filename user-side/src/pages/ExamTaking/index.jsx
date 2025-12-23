import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Radio, Checkbox, Button, Card, message, Modal, Progress } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';

import './index.less';

function ExamTaking() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  
  const [examData, setExamData] = useState(null);
  const [shuffledQuestions, setShuffledQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [examResult, setExamResult] = useState(null);
  const [remainingTime, setRemainingTime] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [isPageVisible, setIsPageVisible] = useState(true);

  const timerRef = useRef(null);
  const tabSwitchTimerRef = useRef(null);
  const startTimeRef = useRef(null);
  const lastTabSwitchTimeRef = useRef(0);
  const isWarningModalOpenRef = useRef(false);
  const tabSwitchCountRef = useRef(0);

  useEffect(() => {
    clearAllTabSwitchData();
    loadExamData();
    resetTabSwitchCount();
    
    const cleanup = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (tabSwitchTimerRef.current) {
        clearTimeout(tabSwitchTimerRef.current);
      }
    };
    
    return cleanup;
  }, [courseId]);

  useEffect(() => {
    if (examData && examData.questions && !isSubmitted) {
      shuffleQuestions();
      startTimer();
      setupTabSwitchDetection();
    }
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [examData, isSubmitted]);

  useEffect(() => {
    if (remainingTime <= 0 && !isSubmitted && examData) {
      handleTimeUp();
    }
  }, [remainingTime, isSubmitted, examData]);

  const loadExamData = () => {
    const mockExams = {
      1: {
        id: 1,
        courseId: 1,
        title: '安全意识培训考试',
        totalScore: 100,
        timeLimit: 3600,
        questions: [
          {
            id: 1,
            type: 'single',
            title: '个人信息保护的基本原则是什么？',
            options: [
              { id: 'A', text: '合法、正当、必要' },
              { id: 'B', text: '公开、透明' },
              { id: 'C', text: '最小化原则' },
              { id: 'D', text: '以上都是' },
            ],
            correctAnswer: 'D',
            score: 20,
          },
          {
            id: 2,
            type: 'multiple',
            title: '以下哪些属于个人信息？',
            options: [
              { id: 'A', text: '姓名' },
              { id: 'B', text: '身份证号' },
              { id: 'C', text: '手机号' },
              { id: 'D', text: 'IP地址' },
            ],
            correctAnswer: ['A', 'B', 'C', 'D'],
            score: 20,
          },
          {
            id: 3,
            type: 'truefalse',
            title: '个人信息可以随意泄露给第三方。',
            correctAnswer: false,
            score: 20,
          },
          {
            id: 4,
            type: 'single',
            title: '处理个人信息应当遵循什么原则？',
            options: [
              { id: 'A', text: '合法、正当、必要和诚信原则' },
              { id: 'B', text: '公开、透明原则' },
              { id: 'C', text: '目的明确和最小化原则' },
              { id: 'D', text: '以上都是' },
            ],
            correctAnswer: 'D',
            score: 20,
          },
          {
            id: 5,
            type: 'multiple',
            title: '个人信息处理者应当采取哪些措施保护个人信息安全？',
            options: [
              { id: 'A', text: '制定内部管理制度和操作规程' },
              { id: 'B', text: '对个人信息实行分类管理' },
              { id: 'C', text: '采取相应的加密、去标识化等安全技术措施' },
              { id: 'D', text: '以上都是' },
            ],
            correctAnswer: ['A', 'B', 'C', 'D'],
            score: 20,
          },
        ],
      },
      2: {
        id: 2,
        courseId: 2,
        title: 'WEB知识扫盲考试',
        totalScore: 100,
        timeLimit: 1800,
        questions: [
          {
            id: 1,
            type: 'single',
            title: '以下哪个是常见的Web安全漏洞？',
            options: [
              { id: 'A', text: 'SQL注入' },
              { id: 'B', text: 'XSS跨站脚本' },
              { id: 'C', text: 'CSRF跨站请求伪造' },
              { id: 'D', text: '以上都是' },
            ],
            correctAnswer: 'D',
            score: 25,
          },
          {
            id: 2,
            type: 'multiple',
            title: 'Web应用安全防护措施包括哪些？',
            options: [
              { id: 'A', text: '输入验证和过滤' },
              { id: 'B', text: '输出编码' },
              { id: 'C', text: '使用HTTPS' },
              { id: 'D', text: '定期安全审计' },
            ],
            correctAnswer: ['A', 'B', 'C', 'D'],
            score: 25,
          },
          {
            id: 3,
            type: 'truefalse',
            title: 'HTTPS可以完全防止中间人攻击。',
            correctAnswer: false,
            score: 25,
          },
          {
            id: 4,
            type: 'single',
            title: '密码应该使用什么方式存储？',
            options: [
              { id: 'A', text: '明文存储' },
              { id: 'B', text: 'MD5加密' },
              { id: 'C', text: 'SHA256加密' },
              { id: 'D', text: '使用加盐哈希算法' },
            ],
            correctAnswer: 'D',
            score: 25,
          },
        ],
      },
    };

    const exam = mockExams[parseInt(courseId)] || mockExams[1];
    setExamData(exam);
    setRemainingTime(exam.timeLimit || 3600);
  };

  const shuffleArray = (array) => {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
  };

  const shuffleQuestions = () => {
    if (!examData || !examData.questions) return;

    const questions = examData.questions.map(question => {
      const shuffledQuestion = { ...question };
      
      if (shuffledQuestion.options) {
        shuffledQuestion.options = shuffleArray([...shuffledQuestion.options]);
      }
      
      return shuffledQuestion;
    });

    setShuffledQuestions(shuffleArray(questions));
  };

  const startTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    startTimeRef.current = Date.now();
    
    timerRef.current = setInterval(() => {
      setRemainingTime(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const resetTabSwitchCount = () => {
    tabSwitchCountRef.current = 0;
    setTabSwitchCount(0);
    lastTabSwitchTimeRef.current = 0;
    isWarningModalOpenRef.current = false;
    const countKey = `exam_tab_switch_${courseId}`;
    localStorage.removeItem(countKey);
  };

  const clearAllTabSwitchData = () => {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('exam_tab_switch_') || key.startsWith('exam_result_')) {
        localStorage.removeItem(key);
      }
    });
  };

  const saveTabSwitchCount = (count) => {
    const countKey = `exam_tab_switch_${courseId}`;
    localStorage.setItem(countKey, count.toString());
  };

  const setupTabSwitchDetection = () => {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      handleTabSwitch();
    } else {
      setIsPageVisible(true);
    }
  };

  const handleTabSwitch = () => {
    if (isSubmitted) return;
    
    if (isWarningModalOpenRef.current) {
      return;
    }
    
    const now = Date.now();
    if (now - lastTabSwitchTimeRef.current < 3000) {
      return;
    }
    
    lastTabSwitchTimeRef.current = now;
    isWarningModalOpenRef.current = true;

    const newCount = tabSwitchCountRef.current + 1;
    tabSwitchCountRef.current = newCount;
    setTabSwitchCount(newCount);
    saveTabSwitchCount(newCount);

    if (newCount >= 5) {
      Modal.error({
        title: '考试已结束',
        content: '检测到您多次切换窗口，考试已自动结束。',
        onOk: () => {
          isWarningModalOpenRef.current = false;
          handleAutoSubmit();
        },
        onCancel: () => {
          isWarningModalOpenRef.current = false;
          handleAutoSubmit();
        },
      });
    } else {
      Modal.warning({
        title: '警告',
        icon: <ExclamationCircleOutlined />,
        content: `检测到您切换了窗口。警告次数：${newCount}/5。超过5次将自动结束考试。`,
        okText: '我知道了',
        onOk: () => {
          isWarningModalOpenRef.current = false;
        },
        onCancel: () => {
          isWarningModalOpenRef.current = false;
        },
      });
    }
  };

  const handleTimeUp = () => {
    Modal.warning({
      title: '时间到',
      content: '考试时间已到，系统将自动提交您的答案。',
      onOk: () => {
        handleSubmit(true);
      },
    });
  };

  const handleAutoSubmit = () => {
    handleSubmit(true);
  };

  const handleAnswerChange = (questionId, value) => {
    if (isSubmitted) return;
    
    setAnswers({
      ...answers,
      [questionId]: value,
    });
  };

  const checkAllAnswered = () => {
    return shuffledQuestions.every(q => {
      if (q.type === 'multiple') {
        return answers[q.id] && answers[q.id].length > 0;
      }
      return answers[q.id] !== undefined && answers[q.id] !== null;
    });
  };

  const calculateScore = () => {
    let totalScore = 0;
    const questionResults = [];

    shuffledQuestions.forEach(question => {
      const userAnswer = answers[question.id];
      let isCorrect = false;
      let score = 0;

      if (question.type === 'single' || question.type === 'truefalse') {
        isCorrect = userAnswer === question.correctAnswer;
      } else if (question.type === 'multiple') {
        const userAnswers = Array.isArray(userAnswer) ? userAnswer.sort() : [];
        const correctAnswers = Array.isArray(question.correctAnswer) 
          ? question.correctAnswer.sort() 
          : [question.correctAnswer];
        isCorrect = JSON.stringify(userAnswers) === JSON.stringify(correctAnswers);
      }

      if (isCorrect) {
        score = question.score;
        totalScore += score;
      }

      questionResults.push({
        questionId: question.id,
        questionTitle: question.title,
        userAnswer,
        correctAnswer: question.correctAnswer,
        isCorrect,
        score,
        totalScore: question.score,
      });
    });

    return {
      totalScore,
      questionResults,
    };
  };

  const handleSubmit = (isAutoSubmit = false) => {
    if (!isAutoSubmit && !checkAllAnswered()) {
      message.warning('请回答所有题目后再提交');
      return;
    }

    const result = calculateScore();
    const finalResult = {
      ...result,
      answers: { ...answers },
      submitTime: Date.now(),
      isSubmitted: true,
      isAutoSubmit,
      tabSwitchCount,
      timeUsed: examData.timeLimit - remainingTime,
    };

    setExamResult(finalResult);
    setIsSubmitted(true);

    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    const resultKey = `exam_result_${courseId}`;
    const savedResult = localStorage.getItem(resultKey);
    let highestScore = result.totalScore;
    
    if (savedResult) {
      try {
        const saved = JSON.parse(savedResult);
        if (saved.highestScore && saved.highestScore > result.totalScore) {
          highestScore = saved.highestScore;
        }
      } catch (error) {
        console.error('读取历史成绩失败:', error);
      }
    }

    localStorage.setItem(resultKey, JSON.stringify({
      ...finalResult,
      highestScore,
    }));

    if (result.totalScore >= 60) {
      message.success(`考试通过！得分：${result.totalScore}分`);
    } else {
      message.warning(`考试未通过，得分：${result.totalScore}分，请重新考试`);
    }
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const renderQuestion = (question, index) => {
    if (question.type === 'single') {
      return (
        <div key={question.id} className="exam-question">
          <div className="question-title">
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Radio.Group
            value={answers[question.id]}
            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
            disabled={isSubmitted}
          >
            {question.options.map(option => (
              <Radio key={option.id} value={option.id} className="question-option">
                {option.id}. {option.text}
              </Radio>
            ))}
          </Radio.Group>
          {isSubmitted && examResult && (
            <div className="question-result">
              <span className={examResult.questionResults[index]?.isCorrect ? 'correct' : 'wrong'}>
                {examResult.questionResults[index]?.isCorrect ? '✓ 正确' : '✗ 错误'}
              </span>
              <span className="answer-info">
                正确答案：{question.correctAnswer}
              </span>
            </div>
          )}
        </div>
      );
    }

    if (question.type === 'multiple') {
      return (
        <div key={question.id} className="exam-question">
          <div className="question-title">
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Checkbox.Group
            value={answers[question.id] || []}
            onChange={(values) => handleAnswerChange(question.id, values)}
            disabled={isSubmitted}
          >
            {question.options.map(option => (
              <Checkbox key={option.id} value={option.id} className="question-option">
                {option.id}. {option.text}
              </Checkbox>
            ))}
          </Checkbox.Group>
          {isSubmitted && examResult && (
            <div className="question-result">
              <span className={examResult.questionResults[index]?.isCorrect ? 'correct' : 'wrong'}>
                {examResult.questionResults[index]?.isCorrect ? '✓ 正确' : '✗ 错误'}
              </span>
              <span className="answer-info">
                正确答案：{Array.isArray(question.correctAnswer) ? question.correctAnswer.join('、') : question.correctAnswer}
              </span>
            </div>
          )}
        </div>
      );
    }

    if (question.type === 'truefalse') {
      return (
        <div key={question.id} className="exam-question">
          <div className="question-title">
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Radio.Group
            value={answers[question.id]}
            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
            disabled={isSubmitted}
          >
            <Radio value={true} className="question-option">正确</Radio>
            <Radio value={false} className="question-option">错误</Radio>
          </Radio.Group>
          {isSubmitted && examResult && (
            <div className="question-result">
              <span className={examResult.questionResults[index]?.isCorrect ? 'correct' : 'wrong'}>
                {examResult.questionResults[index]?.isCorrect ? '✓ 正确' : '✗ 错误'}
              </span>
              <span className="answer-info">
                正确答案：{question.correctAnswer ? '正确' : '错误'}
              </span>
            </div>
          )}
        </div>
      );
    }

    return null;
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

  const timePercent = examData.timeLimit > 0 
    ? ((remainingTime / examData.timeLimit) * 100).toFixed(1)
    : 100;

  return (
    <div className="exam-taking-page">
      <Card>
        <div className="exam-header-bar">
          <div className="exam-title">{examData.title}</div>
          <div className="exam-timer">
            <span className="timer-label">剩余时间：</span>
            <span className={`timer-value ${remainingTime < 300 ? 'warning' : ''}`}>
              {formatTime(remainingTime)}
            </span>
          </div>
        </div>
        <Progress 
          percent={parseFloat(timePercent)} 
          status={remainingTime < 300 ? 'exception' : 'active'}
          showInfo={false}
          style={{ marginBottom: 24 }}
        />
        {tabSwitchCount > 0 && (
          <div className="tab-switch-warning">
            <ExclamationCircleOutlined /> 警告次数：{tabSwitchCount}/5
          </div>
        )}

        {isSubmitted && examResult && (
          <div className="exam-result-summary">
            <div className="result-score">
              <span className="score-label">本次得分：</span>
              <span className={`score-value ${examResult.totalScore >= 60 ? 'pass' : 'fail'}`}>
                {examResult.totalScore}分
              </span>
            </div>
            {examResult.totalScore >= 60 ? (
              <div className="result-status pass">考试通过</div>
            ) : (
              <div className="result-status fail">考试未通过（60分及格）</div>
            )}
            {examResult.isAutoSubmit && (
              <div className="auto-submit-notice">
                考试因时间到或切屏次数过多而自动提交
              </div>
            )}
          </div>
        )}

        <div className="exam-questions">
          {shuffledQuestions.map((question, index) => renderQuestion(question, index))}
        </div>

        <div className="exam-actions">
          {!isSubmitted ? (
            <Button
              type="primary"
              size="large"
              onClick={() => handleSubmit(false)}
              className="submit-button"
            >
              提交考试
            </Button>
          ) : (
            <Button
              type="primary"
              size="large"
              onClick={() => navigate(`/player/${courseId}`)}
              className="back-button"
            >
              返回课程
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

export default ExamTaking;

