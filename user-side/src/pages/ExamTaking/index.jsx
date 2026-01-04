import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Radio, Checkbox, Button, Card, message, Modal, Progress, Spin } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';

import './index.less';
import { examRecordService } from '../../services/examRecord';
import { examQuestionService } from '../../services/examQuestion';
import { questionService } from '../../services/question';
import { examService } from '../../services/exam';

function ExamTaking() {
  const { recordId, courseId } = useParams();
  const navigate = useNavigate();
  
  const [examRecord, setExamRecord] = useState(null);
  const [examData, setExamData] = useState(null);
  const [shuffledQuestions, setShuffledQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [examResult, setExamResult] = useState(null);
  const [remainingTime, setRemainingTime] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [isPageVisible, setIsPageVisible] = useState(true);
  const [loading, setLoading] = useState(false);

  const timerRef = useRef(null);
  const tabSwitchTimerRef = useRef(null);
  const startTimeRef = useRef(null);
  const lastTabSwitchTimeRef = useRef(0);
  const isWarningModalOpenRef = useRef(false);
  const tabSwitchCountRef = useRef(0);

  useEffect(() => {
    clearAllTabSwitchData();
    if (recordId) {
      loadExamRecord();
    } else if (courseId) {
      // 兼容旧的路由方式
      loadExamData();
    }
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
  }, [recordId, courseId]);

  useEffect(() => {
    if (examData && shuffledQuestions.length > 0 && !isSubmitted) {
      startTimer();
      setupTabSwitchDetection();
    }
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [examData, shuffledQuestions, isSubmitted]);

  useEffect(() => {
    if (remainingTime <= 0 && !isSubmitted && examData) {
      handleTimeUp();
    }
  }, [remainingTime, isSubmitted, examData]);

  // 加载考试记录（新方式）
  const loadExamRecord = async () => {
    setLoading(true);
    try {
      // 获取考试记录详情
      const recordResponse = await examRecordService.getExamRecordDetail(recordId);
      let recordData = recordResponse.data;
      
      if (!recordData) {
        // 使用模拟数据
        recordData = getMockExamRecord(recordId);
      }
      
      setExamRecord(recordData);
      setIsSubmitted(recordData.status === 'submitted' || recordData.status === 'completed');
      
      // 如果已提交，加载结果
      if (recordData.status === 'submitted' || recordData.status === 'completed') {
        setExamResult({
          totalScore: recordData.score || 0,
          questionResults: [],
        });
      }
      
      // 加载考试信息
      let examInfoData = null;
      if (recordData.exam_id) {
        examInfoData = await loadExamInfo(recordData.exam_id);
      }
      
      // 加载题目（需要考试信息来确定是否随机）
      if (recordData.exam_id) {
        await loadQuestions(recordData.exam_id, examInfoData);
      }
      
      // 计算剩余时间
      if (recordData.start_time && examInfoData) {
        const examDuration = (examInfoData.duration_minutes || 60) * 60; // 秒
        const startTime = new Date(recordData.start_time).getTime();
        const now = Date.now();
        const elapsed = Math.floor((now - startTime) / 1000);
        const remaining = Math.max(0, examDuration - elapsed);
        setRemainingTime(remaining);
      }
    } catch (error) {
      console.error('加载考试记录失败:', error);
      message.error('加载考试记录失败');
      // 使用模拟数据
      const mockRecord = getMockExamRecord(recordId);
      setExamRecord(mockRecord);
      await loadExamData(); // 回退到旧方式
    } finally {
      setLoading(false);
    }
  };

  // 加载考试信息
  const loadExamInfo = async (examId) => {
    try {
      const response = await examService.getExamDetail(examId);
      let examInfo = response.data;
      
      if (!examInfo) {
        examInfo = getMockExamInfo(examId);
      }
      
      const examDataObj = {
        id: examInfo.id,
        title: examInfo.title,
        totalScore: examInfo.total_score || 100,
        passScore: examInfo.pass_score || 60,
        timeLimit: (examInfo.duration_minutes || 60) * 60,
        isQuestionRandom: examInfo.is_question_random || false,
        isOptionRandom: examInfo.is_option_random || false,
      };
      
      setExamData(examDataObj);
      return examInfo; // 返回原始数据用于计算剩余时间
    } catch (error) {
      console.error('加载考试信息失败:', error);
      const mockInfo = getMockExamInfo(examId);
      const examDataObj = {
        id: mockInfo.id,
        title: mockInfo.title,
        totalScore: mockInfo.total_score || 100,
        passScore: mockInfo.pass_score || 60,
        timeLimit: (mockInfo.duration_minutes || 60) * 60,
        isQuestionRandom: mockInfo.is_question_random || false,
        isOptionRandom: mockInfo.is_option_random || false,
      };
      setExamData(examDataObj);
      return mockInfo;
    }
  };

  // 加载题目
  const loadQuestions = async (examId, examInfo) => {
    try {
      // 获取考试题目列表
      const examQuestionsResponse = await examQuestionService.getExamQuestionList({
        exam_id: examId,
        all: true,
      });
      
      let examQuestions = [];
      if (Array.isArray(examQuestionsResponse.data)) {
        examQuestions = examQuestionsResponse.data;
      } else if (examQuestionsResponse.data && typeof examQuestionsResponse.data === 'object') {
        examQuestions = examQuestionsResponse.data.data || examQuestionsResponse.data.items || [];
      }
      
      if (examQuestions.length === 0) {
        // 使用模拟数据
        const mockQuestions = getMockQuestions(examId);
        setShuffledQuestions(mockQuestions);
        return;
      }
      
      // 获取每个题目的详情
      const questions = [];
      for (const eq of examQuestions) {
        try {
          const questionResponse = await questionService.getQuestionDetail(eq.question_id);
          let questionData = questionResponse.data;
          
          if (!questionData) {
            continue;
          }
          
          // 转换题目格式
          const question = {
            id: questionData.id,
            examQuestionId: eq.id,
            type: questionData.type, // single, multiple, truefalse
            title: questionData.title,
            options: questionData.options || [],
            correctAnswer: questionData.correct_answer,
            score: eq.points || questionData.score || 0,
            order: eq.order || 0,
          };
          
          questions.push(question);
        } catch (error) {
          console.error(`加载题目 ${eq.question_id} 失败:`, error);
        }
      }
      
      // 按顺序排序
      questions.sort((a, b) => (a.order || 0) - (b.order || 0));
      
      // 如果考试设置了随机选项顺序，先打乱每个题目的选项
      let finalQuestions = questions;
      if (examInfo?.is_option_random) {
        finalQuestions = questions.map(q => {
          if (q.options && q.options.length > 0) {
            return {
              ...q,
              options: shuffleArray([...q.options]),
            };
          }
          return q;
        });
      }
      
      // 如果考试设置了随机题目顺序，打乱题目
      if (examInfo?.is_question_random) {
        shuffleQuestions(finalQuestions);
      } else {
        setShuffledQuestions(finalQuestions);
      }
    } catch (error) {
      console.error('加载题目失败:', error);
      message.error('加载题目失败');
      // 使用模拟数据
      const mockQuestions = getMockQuestions(examId);
      setShuffledQuestions(mockQuestions);
    }
  };

  // 兼容旧的路由方式（使用 courseId）
  const loadExamData = () => {
    const mockExams = getMockExamData(courseId);
    setExamData(mockExams);
    setRemainingTime(mockExams.timeLimit || 3600);
    const mockQuestions = getMockQuestions(1);
    setShuffledQuestions(mockQuestions);
  };

  // 模拟数据
  const getMockExamRecord = (recordId) => {
    return {
      id: recordId,
      exam_id: 1,
      user_id: 1,
      status: 'in_progress',
      start_time: new Date().toISOString(),
      score: null,
    };
  };

  const getMockExamInfo = (examId) => {
    return {
      id: examId,
      title: '安全意识培训考试',
      total_score: 100,
      pass_score: 60,
      duration_minutes: 60,
      is_question_random: false,
      is_option_random: false,
    };
  };

  const getMockExamData = (courseId) => {
    const mockExams = {
      1: {
        id: 1,
        title: '安全意识培训考试',
        totalScore: 100,
        timeLimit: 3600,
      },
      2: {
        id: 2,
        title: 'WEB知识扫盲考试',
        totalScore: 100,
        timeLimit: 1800,
      },
    };
    return mockExams[parseInt(courseId)] || mockExams[1];
  };

  const getMockQuestions = (examId) => {
    return [
      {
        id: 1,
        examQuestionId: 1,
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
        examQuestionId: 2,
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
        examQuestionId: 3,
        type: 'truefalse',
        title: '个人信息可以随意泄露给第三方。',
        correctAnswer: false,
        score: 20,
      },
    ];
  };

  const shuffleArray = (array) => {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
  };

  const shuffleQuestions = (questions) => {
    if (!questions || questions.length === 0) return;
    setShuffledQuestions(shuffleArray([...questions]));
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
          handleTimeUp();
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

  const calculateScore = (submittedAnswers, questions) => {
    let totalScore = 0;
    const questionResults = [];

    questions.forEach(question => {
      const userAnswer = submittedAnswers[question.id];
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
        examQuestionId: question.examQuestionId,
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

  const handleSubmit = async (isAutoSubmit = false) => {
    if (!isAutoSubmit && !checkAllAnswered()) {
      message.warning('请回答所有题目后再提交');
      return;
    }

    if (!recordId) {
      // 兼容旧方式，使用本地计算
      const result = calculateScore(answers, shuffledQuestions);
      const finalResult = {
        ...result,
        answers: { ...answers },
        submitTime: Date.now(),
        isSubmitted: true,
        isAutoSubmit,
        tabSwitchCount,
        timeUsed: examData?.timeLimit ? examData.timeLimit - remainingTime : 0,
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

      if (result.totalScore >= (examData?.passScore || 60)) {
        message.success(`考试通过！得分：${result.totalScore}分`);
      } else {
        message.warning(`考试未通过，得分：${result.totalScore}分，请重新考试`);
      }
      return;
    }

    // 新方式：提交到后端
    try {
      setLoading(true);
      
      // 构建答案列表
      const answerList = shuffledQuestions.map(question => {
        const userAnswer = answers[question.id];
        return {
          exam_question_id: question.examQuestionId,
          answer: userAnswer !== undefined && userAnswer !== null ? userAnswer : '',
        };
      });

      // 提交考试
      const response = await examRecordService.submitExam(recordId, {
        answers: answerList,
      });

      const submittedRecord = response.data;
      
      // 计算分数（用于显示）
      const result = calculateScore(answers, shuffledQuestions);
      
      setExamResult({
        ...result,
        answers: { ...answers },
        submitTime: Date.now(),
        isSubmitted: true,
        isAutoSubmit,
        tabSwitchCount,
        timeUsed: examData?.timeLimit ? examData.timeLimit - remainingTime : 0,
        recordData: submittedRecord,
      });
      
      setIsSubmitted(true);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      if (submittedRecord.score >= (examData?.passScore || 60)) {
        message.success(`考试通过！得分：${submittedRecord.score}分`);
      } else {
        message.warning(`考试未通过，得分：${submittedRecord.score}分，请重新考试`);
      }
    } catch (error) {
      console.error('提交考试失败:', error);
      message.error('提交考试失败，请重试');
    } finally {
      setLoading(false);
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
              onClick={() => {
                if (examRecord?.related_type === 'course' && examRecord?.related_id) {
                  navigate(`/course/${examRecord.related_id}`);
                } else if (courseId) {
                  navigate(`/course/${courseId}`);
                } else {
                  navigate('/');
                }
              }}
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

