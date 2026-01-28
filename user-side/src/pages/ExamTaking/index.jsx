import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Radio, Checkbox, Button, Card, message, Modal, Progress, Spin, Tag } from 'antd';
import { ExclamationCircleOutlined, SaveOutlined, EyeOutlined, UpOutlined, DownOutlined } from '@ant-design/icons';

import './index.less';
import { examRecordService } from '../../services/examRecord';
import { questionService } from '../../services/question';
import { examService } from '../../services/exam';
import { examAnswerService } from '../../services/examAnswer';

function ExamTaking() {
  const { recordId, courseId } = useParams();
  const navigate = useNavigate();
  
  const [examRecord, setExamRecord] = useState(null);
  const [examData, setExamData] = useState(null);
  const [shuffledQuestions, setShuffledQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [examResult, setExamResult] = useState(null);
  const [remainingTime, setRemainingTime] = useState(null); // 初始化为 null，避免初始状态误触发
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [isPageVisible, setIsPageVisible] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [savedAnswers, setSavedAnswers] = useState({});
  const [isNavCollapsed, setIsNavCollapsed] = useState(false); // 答题卡收缩状态
  const [isMobile, setIsMobile] = useState(window.innerWidth < 992); // 移动端检测
  
  const questionRefs = useRef({});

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
    
    // 加载已保存的答案
    loadSavedAnswers();
    
    // 检测窗口大小变化
    const handleResize = () => {
      const mobile = window.innerWidth < 992;
      setIsMobile(mobile);
      // 移动端默认收缩答题卡
      if (mobile) {
        setIsNavCollapsed(true);
      } else {
        setIsNavCollapsed(false);
      }
    };
    
    handleResize(); // 初始化
    window.addEventListener('resize', handleResize);
    
    const cleanup = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (tabSwitchTimerRef.current) {
        clearTimeout(tabSwitchTimerRef.current);
      }
      window.removeEventListener('resize', handleResize);
    };
    
    return cleanup;
  }, [recordId, courseId]);

  // 获取考试开始时间的 key
  const getExamStartTimeKey = () => {
    return recordId 
      ? `exam_start_time_${recordId}` 
      : `exam_start_time_${courseId || 'temp'}`;
  };

  // 获取考试答案的 key
  const getExamAnswersKey = () => {
    return recordId 
      ? `exam_answers_${recordId}` 
      : `exam_answers_${courseId || 'temp'}`;
  };

  // 清理考试相关数据
  const clearExamData = () => {
    const startTimeKey = getExamStartTimeKey();
    const answersKey = getExamAnswersKey();
    const tabSwitchKey = `exam_tab_switch_${courseId || recordId}`;
    const resultKey = `exam_result_${courseId || recordId}`;
    
    localStorage.removeItem(startTimeKey);
    localStorage.removeItem(answersKey);
    localStorage.removeItem(tabSwitchKey);
    localStorage.removeItem(resultKey);
  };

  // 保存考试开始时间
  const saveExamStartTime = () => {
    const startTimeKey = getExamStartTimeKey();
    const startTime = Date.now();
    localStorage.setItem(startTimeKey, startTime.toString());
    return startTime;
  };

  // 获取考试开始时间
  const getExamStartTime = () => {
    const startTimeKey = getExamStartTimeKey();
    const saved = localStorage.getItem(startTimeKey);
    if (saved) {
      return parseInt(saved, 10);
    }
    return null;
  };

  // 计算剩余时间
  const calculateRemainingTime = (startTime, timeLimit) => {
    if (!startTime || !timeLimit) return 0;
    const now = Date.now();
    const elapsed = Math.floor((now - startTime) / 1000);
    const remaining = Math.max(0, timeLimit - elapsed);
    return remaining;
  };

  // 加载已保存的答案
  const loadSavedAnswers = () => {
    try {
      const answersKey = getExamAnswersKey();
      const saved = localStorage.getItem(answersKey);
      if (saved) {
        const savedData = JSON.parse(saved);
        if (savedData.answers) {
          setAnswers(savedData.answers);
          message.info('已加载之前保存的答案');
        }
      }
    } catch (error) {
    }
  };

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
    // 只有在时间已初始化且确实小于等于0时才触发
    // 避免在初始状态（remainingTime = null）时误触发
    if (remainingTime !== null && remainingTime <= 0 && !isSubmitted && examData && examData.timeLimit) {
      // 再次验证时间是否真的到了
      const startTime = getExamStartTime();
      if (startTime) {
        const actualRemaining = calculateRemainingTime(startTime, examData.timeLimit);
        if (actualRemaining <= 0) {
          // 时间确实到了，立即自动提交
          handleTimeUp();
        }
      }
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
        message.error('考试记录不存在');
        return;
      }
      
      setExamRecord(recordData);
      setIsSubmitted(recordData.status === 'submitted' || recordData.status === 'completed');
      
      // 如果已提交，加载结果和答题详情
      if (recordData.status === 'submitted' || recordData.status === 'completed' || recordData.status === 1 || recordData.status === 2) {
        try {
          // 获取考试答案列表
          const answersResponse = await examAnswerService.getExamAnswerList({
            record_id: recordId,
            all: true,
          });
          
          let answerList = [];
          if (Array.isArray(answersResponse.data)) {
            answerList = answersResponse.data;
          } else if (answersResponse.data && typeof answersResponse.data === 'object') {
            answerList = answersResponse.data.data || answersResponse.data.items || [];
          }
          
          // 转换为题目结果格式
          const questionResults = answerList.map(answer => ({
            questionId: answer.question_id,
            userAnswer: answer.answer,
            isCorrect: answer.is_correct || false,
            score: answer.score || 0,
          }));
          
          setExamResult({
            totalScore: recordData.score || 0,
            questionResults,
          });
        } catch (error) {
          // 如果加载失败，使用空结果
          setExamResult({
            totalScore: recordData.score || 0,
            questionResults: [],
          });
        }
      }
      
      // 加载考试信息
      let examInfoData = null;
      if (recordData.exam_id) {
        examInfoData = await loadExamInfo(recordData.exam_id);
      }
      
      // 从 /exam/{id}/questions 接口加载题目（这是管理员配置的考试题目）
      if (recordData.exam_id) {
        await loadQuestions(recordData.exam_id, examInfoData);
      }
      
      // 计算剩余时间
      if (examInfoData) {
        const examDuration = (examInfoData.duration_minutes || 60) * 60; // 秒
        
        // 优先使用后端返回的开始时间（支持多种字段名）
        let startTime = null;
        const backendStartTime = recordData.started_at || recordData.start_time || recordData.startTime;
        
        if (backendStartTime) {
          startTime = new Date(backendStartTime).getTime();
          // 保存到 localStorage
          const startTimeKey = getExamStartTimeKey();
          localStorage.setItem(startTimeKey, startTime.toString());
        } else {
          // 如果没有后端开始时间，检查 localStorage
          startTime = getExamStartTime();
          if (!startTime) {
            // 首次进入，记录开始时间
            startTime = saveExamStartTime();
          }
        }
        
        const remaining = calculateRemainingTime(startTime, examDuration);
        
        // 只有在剩余时间确实小于等于0时才处理
        if (remaining <= 0 && !isSubmitted) {
          setRemainingTime(0);
          // 延迟提交，确保题目已加载
          setTimeout(() => {
            if (shuffledQuestions && shuffledQuestions.length > 0) {
              handleTimeUp();
            } else {
              message.warning('题目未加载完成，请刷新页面重试');
            }
          }, 1000);
        } else {
          // 正常情况，设置剩余时间
          setRemainingTime(remaining);
        }
      }
    } catch (error) {
      message.error(error.message || '加载考试记录失败');
      setExamRecord(null);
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
        message.error('考试信息不存在');
        return null;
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
      message.error(error.message || '加载考试信息失败');
      setExamData(null);
      return null;
    }
  };

  // 加载题目
  const loadQuestions = async (examId, examInfo) => {
    try {
      // 使用 /exam/{id}/questions 接口获取考试题目列表（含题目详情）
      const examQuestionsResponse = await examService.getExamQuestions(examId);
      
      let examQuestions = [];
      if (Array.isArray(examQuestionsResponse.data)) {
        examQuestions = examQuestionsResponse.data;
      } else if (examQuestionsResponse.data && typeof examQuestionsResponse.data === 'object') {
        // 根据 API 文档，GET /api/v1/exam/{id}/questions 返回格式为 { code, message, data: { questions: [...] } }
        // 优先使用 questions 字段
        examQuestions = examQuestionsResponse.data.questions || examQuestionsResponse.data.rows || examQuestionsResponse.data.data || examQuestionsResponse.data.items || [];
      }
      
      if (examQuestions.length === 0) {
        message.info('该考试暂无题目');
        setShuffledQuestions([]);
        return;
      }
      
      // 转换题目格式
      // 根据 API 文档，每个题目对象包含：question_id, points, order, Detail（包含 type, content, options, correct_answer, explanation）
      // 题目类型：1=单选，2=多选，3=判断（数字格式）或 'single', 'multiple', 'truefalse'（字符串格式）
      const questions = examQuestions.map((eq, index) => {
        // 根据 API 文档，题目详情在 Detail 字段中（注意是大写 D）
        const questionData = eq.Detail || eq.detail || eq.question || eq;
        
        const questionId = questionData.id || eq.question_id || eq.id;
        const questionType = questionData.type || eq.type;
        const questionTitle = questionData.title || questionData.content || eq.title || eq.content;
        const questionOptions = questionData.options || eq.options || [];
        // 注意：correct_answer 可能为 false（判断题），不能直接用 ||，否则会被当成无值
        let questionCorrectAnswer = 
          questionData.correct_answer !== undefined && questionData.correct_answer !== null
            ? questionData.correct_answer
            : eq.correct_answer;
        const questionPoints = eq.points || eq.score || 0;
        const questionOrder = eq.order || index + 1;
        
        // 处理correct_answer格式：如果是JSON字符串，解析它
        if (typeof questionCorrectAnswer === 'string') {
          try {
            const parsed = JSON.parse(questionCorrectAnswer);
            questionCorrectAnswer = parsed;
          } catch (e) {
            // 不是JSON字符串，保持原值
          }
        }
        
        // 如果correct_answer是选项的label（具体内容），需要转换为对应的value（A、B、C等）
        // 根据API文档，correct_answer应该是选项的value（A、B、C等），但可能后端返回的是label
        if (questionOptions && questionOptions.length > 0 && questionCorrectAnswer !== null && questionCorrectAnswer !== undefined) {
          const convertAnswerToValue = (answer) => {
            // 如果是布尔值（判断题），直接返回
            if (typeof answer === 'boolean') {
              return answer;
            }
            
            // 查找匹配的选项
            const matchedOption = questionOptions.find(opt => {
              // 先尝试匹配value（选项标签A、B、C等）
              if (opt.value !== undefined && opt.value !== null && opt.value !== '') {
                if (String(opt.value) === String(answer)) {
                  return true;
                }
              }
              // 再尝试匹配label（选项内容）
              if (opt.label !== undefined && opt.label !== null && opt.label !== '') {
                if (String(opt.label) === String(answer)) {
                  return true;
                }
              }
              return false;
            });
            
            if (matchedOption) {
              // 如果找到匹配的选项，返回其value（选项标签）
              // 如果value为空，则返回label（兼容旧数据）
              return matchedOption.value !== undefined && matchedOption.value !== null && matchedOption.value !== ''
                ? matchedOption.value
                : matchedOption.label;
            }
            
            // 如果找不到匹配的选项，返回原值（可能是已经是value格式）
            return answer;
          };
          
          if (Array.isArray(questionCorrectAnswer)) {
            questionCorrectAnswer = questionCorrectAnswer.map(convertAnswerToValue);
          } else {
            questionCorrectAnswer = convertAnswerToValue(questionCorrectAnswer);
          }
        }
        
        // 转换题目类型：如果是数字，转换为字符串；如果已经是字符串，保持不变
        let finalQuestionType = questionType;
        if (typeof finalQuestionType === 'number') {
          finalQuestionType = finalQuestionType === 1 ? 'single' : finalQuestionType === 2 ? 'multiple' : 'truefalse';
        } else if (typeof finalQuestionType === 'string') {
          // 如果已经是字符串格式，保持不变
          finalQuestionType = finalQuestionType;
        } else {
          // 默认值
          finalQuestionType = 'single';
        }
        
        return {
          id: questionId,
          examQuestionId: eq.id || questionId,
          type: finalQuestionType,
          title: questionTitle,
          options: questionOptions,
          correctAnswer: questionCorrectAnswer,
          score: questionPoints,
          order: questionOrder,
        };
      });
      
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
      message.error(error.message || '加载题目失败');
      setShuffledQuestions([]);
    }
  };

  // 兼容旧的路由方式（使用 courseId）- 已废弃，不再使用模拟数据
  const loadExamData = () => {
    message.error('请使用新的考试记录路由方式');
    setExamData(null);
    setShuffledQuestions([]);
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
    
    // 获取开始时间（从 localStorage 或后端）
    const startTime = getExamStartTime();
    if (!startTime) {
      // 如果没有开始时间，记录当前时间
      startTimeRef.current = saveExamStartTime();
    } else {
      startTimeRef.current = startTime;
    }
    
    // 基于开始时间重新计算剩余时间
    if (examData && examData.timeLimit) {
      const remaining = calculateRemainingTime(startTimeRef.current, examData.timeLimit);
      setRemainingTime(remaining);
      
      // 如果时间已到，立即处理
      if (remaining <= 0) {
        handleTimeUp();
        return;
      }
    }
    
    timerRef.current = setInterval(() => {
      if (!examData || !examData.timeLimit) return;
      
      const remaining = calculateRemainingTime(startTimeRef.current, examData.timeLimit);
      
      if (remaining <= 0) {
        clearInterval(timerRef.current);
        handleTimeUp();
        setRemainingTime(0);
      } else {
        setRemainingTime(remaining);
      }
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
    if (isSubmitted) return; // 防止重复提交
    
    // 时间到后，直接自动提交，不等待用户确认
    Modal.warning({
      title: '时间到',
      content: '考试时间已到，系统正在自动提交您的答案...',
      okText: '确定',
      closable: false,
      maskClosable: false,
      onOk: () => {
        // 提交已完成，关闭弹窗
      },
    });
    
    // 立即提交，不等待用户操作
    handleSubmit(true);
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

  // 检查题目是否已答
  const isQuestionAnswered = (questionId) => {
    // 预览模式下使用保存的答案
    const answerSource = isPreviewMode ? savedAnswers : answers;
    const answer = answerSource[questionId];
    if (questionId && shuffledQuestions.length > 0) {
      const question = shuffledQuestions.find(q => q.id === questionId);
      if (question && question.type === 'multiple') {
        return answer && Array.isArray(answer) && answer.length > 0;
      }
    }
    return answer !== undefined && answer !== null && answer !== '';
  };

  // 获取答题统计
  const getAnswerStats = () => {
    const total = shuffledQuestions.length;
    const answered = shuffledQuestions.filter(q => isQuestionAnswered(q.id)).length;
    const unanswered = total - answered;
    return { total, answered, unanswered };
  };

  // 跳转到指定题目
  const scrollToQuestion = (questionId) => {
    const questionElement = questionRefs.current[questionId];
    if (questionElement) {
      questionElement.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center' 
      });
      // 高亮显示
      questionElement.style.transition = 'all 0.3s';
      questionElement.style.boxShadow = '0 0 0 3px rgba(24, 144, 255, 0.3)';
      setTimeout(() => {
        questionElement.style.boxShadow = '';
      }, 2000);
    }
  };

  // 保存答案（不提交）
  const handleSave = () => {
    if (recordId) {
      // 如果有recordId，保存到后端
      saveAnswersToBackend();
    } else {
      // 否则保存到localStorage
      const answersKey = getExamAnswersKey();
      localStorage.setItem(answersKey, JSON.stringify({
        answers: { ...answers },
        saveTime: Date.now(),
      }));
      message.success('答案已保存');
    }
  };

  // 保存答案到后端
  const saveAnswersToBackend = async () => {
    try {
      const answerList = shuffledQuestions.map(question => {
        const userAnswer = answers[question.id];
        return {
          exam_question_id: question.examQuestionId,
          answer: userAnswer !== undefined && userAnswer !== null ? userAnswer : '',
        };
      });

      // 这里可以调用保存接口（如果后端支持）
      // await examRecordService.saveExamAnswers(recordId, { answers: answerList });
      
      // 暂时保存到localStorage
      const answersKey = getExamAnswersKey();
      localStorage.setItem(answersKey, JSON.stringify({
        answers: { ...answers },
        saveTime: Date.now(),
      }));
      
      message.success('答案已保存');
    } catch (error) {
      message.error('保存答案失败');
    }
  };

  // 切换预览模式
  const handleTogglePreview = () => {
    if (isPreviewMode) {
      // 退出预览模式
      setIsPreviewMode(false);
      setSavedAnswers({});
      message.info('已退出预览模式');
    } else {
      // 进入预览模式
      if (!checkAllAnswered()) {
        message.warning('请先回答所有题目');
        return;
      }
      setIsPreviewMode(true);
      setSavedAnswers({ ...answers });
      message.success('已进入预览模式，可以查看所有答案');
      
      // 滚动到顶部
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

      // 处理correctAnswer格式：可能是字符串、数组或JSON字符串
      let correctAnswer = question.correctAnswer;
      if (typeof correctAnswer === 'string') {
        // 尝试解析JSON字符串（如 "[\"A\"]"）
        try {
          const parsed = JSON.parse(correctAnswer);
          correctAnswer = parsed;
        } catch (e) {
          // 不是JSON字符串，保持原值
        }
      }

      if (question.type === 'single' || question.type === 'truefalse') {
        // 单选题和判断题：直接比较
        // 确保类型一致（都转为字符串比较）
        isCorrect = String(userAnswer) === String(correctAnswer);
      } else if (question.type === 'multiple') {
        // 多选题：比较数组
        const userAnswers = Array.isArray(userAnswer) 
          ? userAnswer.map(a => String(a)).sort() 
          : [String(userAnswer)].filter(a => a !== 'undefined' && a !== 'null');
        const correctAnswers = Array.isArray(correctAnswer) 
          ? correctAnswer.map(a => String(a)).sort() 
          : [String(correctAnswer)].filter(a => a !== 'undefined' && a !== 'null');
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
        correctAnswer: correctAnswer,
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

      // 清理考试数据（时间到或提交后）
      clearExamData();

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
      
      // 检查是否有题目
      if (!shuffledQuestions || shuffledQuestions.length === 0) {
        message.error('题目未加载完成，无法提交');
        setLoading(false);
        return;
      }
      
      // 构建答案列表
      const answerList = shuffledQuestions.map(question => {
        const userAnswer = answers[question.id];
        return {
          question_id: question.id, // 使用题目的ID，而不是exam_question_id
          answer: userAnswer !== undefined && userAnswer !== null ? userAnswer : '',
        };
      });

      // 提交考试（后端会自动评分和批阅）
      const response = await examRecordService.submitExam(recordId, {
        answers: answerList,
      });

      let submittedRecord = response.data;
      
      // 如果返回的数据结构是嵌套的，提取实际数据
      if (submittedRecord && submittedRecord.data) {
        submittedRecord = submittedRecord.data;
      }
      
      // 提交后，重新获取最新的考试记录详情，确保状态已更新为"已批阅"
      try {
        const updatedRecordResponse = await examRecordService.getExamRecordDetail(recordId);
        const updatedRecord = updatedRecordResponse.data;
        if (updatedRecord) {
          submittedRecord = updatedRecord;
          // 更新 examRecord 状态
          setExamRecord(updatedRecord);
        }
      } catch (error) {
      }
      
      // 计算分数（用于显示，但优先使用后端返回的分数）
      const result = calculateScore(answers, shuffledQuestions);
      
      // 使用后端返回的分数（如果后端已自动评分）
      const finalScore = submittedRecord.score !== null && submittedRecord.score !== undefined 
        ? submittedRecord.score 
        : result.totalScore;
      
      setExamResult({
        ...result,
        totalScore: finalScore, // 使用后端返回的分数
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

      // 清理考试数据（时间到或提交后）
      clearExamData();

      // 根据后端返回的状态判断是否已批阅
      // 状态：0=进行中，1=已提交，2=已批阅
      const isGraded = submittedRecord.status === 2 || submittedRecord.status === 'graded' || submittedRecord.status === 'completed';
      
      if (isGraded) {
        // 已批阅，显示最终成绩
        if (finalScore >= (examData?.passScore || 60)) {
          message.success(`考试通过！得分：${finalScore}分`);
        } else {
          message.warning(`考试未通过，得分：${finalScore}分，请重新考试`);
        }
      } else if (submittedRecord.status === 1 || submittedRecord.status === 'submitted') {
        // 已提交但未批阅（理论上后端应该自动批阅，但以防万一）
        message.info(`考试已提交，系统正在自动批阅...`);
        
        // 等待一下后再次获取记录，确认是否已批阅
        setTimeout(async () => {
          try {
            const checkRecordResponse = await examRecordService.getExamRecordDetail(recordId);
            const checkRecord = checkRecordResponse.data;
            if (checkRecord && (checkRecord.status === 2 || checkRecord.status === 'graded')) {
              // 已批阅，更新状态
              setExamRecord(checkRecord);
              const updatedScore = checkRecord.score || finalScore;
              setExamResult(prev => ({
                ...prev,
                totalScore: updatedScore,
                recordData: checkRecord,
              }));
              
              if (updatedScore >= (examData?.passScore || 60)) {
                message.success(`考试通过！得分：${updatedScore}分`);
              } else {
                message.warning(`考试未通过，得分：${updatedScore}分，请重新考试`);
              }
            }
          } catch (error) {
          }
        }, 2000);
      } else {
        // 其他状态
        message.info(`考试已提交，得分：${finalScore}分`);
      }
      
      // 提交成功后，如果是从考试页面进入的，通知父页面刷新历史记录
      // 通过 window 事件通知（如果考试页面监听了）
      window.dispatchEvent(new CustomEvent('examSubmitted', {
        detail: {
          examId: examData?.id || submittedRecord.exam_id,
          recordId: recordId,
          score: finalScore,
          status: submittedRecord.status,
        }
      }));
    } catch (error) {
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
    const isAnswered = isQuestionAnswered(question.id);
    const currentAnswers = isPreviewMode ? savedAnswers : answers;
    
    if (question.type === 'single') {
      return (
        <div 
          key={question.id} 
          className={`exam-question ${isAnswered ? 'answered' : ''}`}
          ref={(el) => {
            if (el) questionRefs.current[question.id] = el;
          }}
          id={`question-${question.id}`}
        >
          <div className="question-title">
            <Tag color="blue" style={{ marginRight: 8 }}>单选题</Tag>
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Radio.Group
            value={currentAnswers[question.id]}
            onChange={(e) => {
              const newValue = e.target.value;
              const currentValue = currentAnswers[question.id];
              // 如果点击的是已选中的选项，则取消选择
              if (currentValue === newValue) {
                handleAnswerChange(question.id, undefined);
              } else {
                handleAnswerChange(question.id, newValue);
              }
            }}
            disabled={isSubmitted || isPreviewMode}
          >
            {question.options.map((option, optIndex) => {
              // 根据API文档：label是选项内容（如"2021年11月1日"），value是选项标签（如"A"、"B"、"C"、"D"）
              // 如果没有value，则使用label作为标签（兼容旧数据）
              const optionValue = option.value !== undefined && option.value !== null && option.value !== '' 
                ? option.value 
                : (option.label || String.fromCharCode(65 + optIndex)); // 选项标签（A, B, C...）
              const optionText = option.label || option.text || option.value || ''; // 选项内容（如"2021年11月1日"）
              const optionLabel = option.value !== undefined && option.value !== null && option.value !== ''
                ? option.value
                : String.fromCharCode(65 + optIndex); // 显示用的标签（A, B, C...）
              
              return (
                <Radio 
                  key={optIndex} 
                  value={optionValue} 
                  className="question-option"
                  onClick={(e) => {
                    if (isSubmitted || isPreviewMode) return;
                    const currentValue = currentAnswers[question.id];
                    // 如果点击的是已选中的选项，阻止默认行为并在 onChange 之前清除
                    if (currentValue === optionValue) {
                      // 使用 setTimeout 确保在 onChange 之后执行
                      setTimeout(() => {
                        handleAnswerChange(question.id, undefined);
                      }, 0);
                    }
                  }}
                >
                  {optionLabel}. {optionText}
                </Radio>
              );
            })}
          </Radio.Group>
          {isSubmitted && examResult && (
            <div className="question-result">
              <span className={examResult.questionResults[index]?.isCorrect ? 'correct' : 'wrong'}>
                {examResult.questionResults[index]?.isCorrect ? '✓ 正确' : '✗ 错误'}
              </span>
              <span className="answer-info">
                正确答案：{(() => {
                  // correctAnswer应该是选项的value（如"A"、"B"等），需要显示为选项标签
                  const correctAnswer = question.correctAnswer;
                  if (correctAnswer === null || correctAnswer === undefined) return '';
                  // 如果correctAnswer已经是选项标签格式（单个字符或字符串），直接显示
                  return String(correctAnswer);
                })()}
              </span>
            </div>
          )}
        </div>
      );
    }

    if (question.type === 'multiple') {
      return (
        <div 
          key={question.id} 
          className={`exam-question ${isAnswered ? 'answered' : ''}`}
          ref={(el) => {
            if (el) questionRefs.current[question.id] = el;
          }}
          id={`question-${question.id}`}
        >
          <div className="question-title">
            <Tag color="green" style={{ marginRight: 8 }}>多选题</Tag>
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Checkbox.Group
            value={currentAnswers[question.id] || []}
            onChange={(values) => handleAnswerChange(question.id, values)}
            disabled={isSubmitted || isPreviewMode}
            className="multiple-choice-group"
          >
            {question.options.map((option, optIndex) => {
              // 根据API文档：label是选项内容（如"2021年11月1日"），value是选项标签（如"A"、"B"、"C"、"D"）
              // 如果没有value，则使用label作为标签（兼容旧数据）
              const optionValue = option.value !== undefined && option.value !== null && option.value !== '' 
                ? option.value 
                : (option.label || String.fromCharCode(65 + optIndex)); // 选项标签（A, B, C...）
              const optionText = option.label || option.text || option.value || ''; // 选项内容（如"2021年11月1日"）
              const optionLabel = option.value !== undefined && option.value !== null && option.value !== ''
                ? option.value
                : String.fromCharCode(65 + optIndex); // 显示用的标签（A, B, C...）
              
              return (
                <Checkbox key={optIndex} value={optionValue}>
                  {optionLabel}. {optionText}
                </Checkbox>
              );
            })}
          </Checkbox.Group>
          {isSubmitted && examResult && (
            <div className="question-result">
              <span className={examResult.questionResults[index]?.isCorrect ? 'correct' : 'wrong'}>
                {examResult.questionResults[index]?.isCorrect ? '✓ 正确' : '✗ 错误'}
              </span>
              <span className="answer-info">
                正确答案：{(() => {
                  // correctAnswer应该是选项的value数组（如["A", "B"]），需要显示为选项标签
                  const correctAnswer = question.correctAnswer;
                  if (correctAnswer === null || correctAnswer === undefined) return '';
                  const answerArray = Array.isArray(correctAnswer) ? correctAnswer : [correctAnswer];
                  return answerArray.map(ans => String(ans)).join('、');
                })()}
              </span>
            </div>
          )}
        </div>
      );
    }

    if (question.type === 'truefalse') {
      return (
        <div 
          key={question.id} 
          className={`exam-question ${isAnswered ? 'answered' : ''}`}
          ref={(el) => {
            if (el) questionRefs.current[question.id] = el;
          }}
          id={`question-${question.id}`}
        >
          <div className="question-title">
            <Tag color="orange" style={{ marginRight: 8 }}>判断题</Tag>
            {index + 1}. {question.title}（{question.score}分）
          </div>
          <Radio.Group
            value={currentAnswers[question.id]}
            onChange={(e) => {
              const newValue = e.target.value;
              const currentValue = currentAnswers[question.id];
              // 如果点击的是已选中的选项，则取消选择
              if (currentValue === newValue) {
                handleAnswerChange(question.id, undefined);
              } else {
                handleAnswerChange(question.id, newValue);
              }
            }}
            disabled={isSubmitted || isPreviewMode}
          >
            <Radio 
              value={true} 
              className="question-option"
              onClick={(e) => {
                if (isSubmitted || isPreviewMode) return;
                const currentValue = currentAnswers[question.id];
                // 如果点击的是已选中的选项，在 onChange 之后清除
                if (currentValue === true) {
                  setTimeout(() => {
                    handleAnswerChange(question.id, undefined);
                  }, 0);
                }
              }}
            >
              正确
            </Radio>
            <Radio 
              value={false} 
              className="question-option"
              onClick={(e) => {
                if (isSubmitted || isPreviewMode) return;
                const currentValue = currentAnswers[question.id];
                // 如果点击的是已选中的选项，在 onChange 之后清除
                if (currentValue === false) {
                  setTimeout(() => {
                    handleAnswerChange(question.id, undefined);
                  }, 0);
                }
              }}
            >
              错误
            </Radio>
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

  const timePercent = examData.timeLimit > 0 && remainingTime !== null
    ? ((remainingTime / examData.timeLimit) * 100).toFixed(1)
    : 100;

  const answerStats = getAnswerStats();

  return (
    <div className="exam-taking-page">
      {/* 答题情况导航组件 */}
      {!isSubmitted && (
        <div className={`answer-navigation ${isNavCollapsed ? 'collapsed' : ''} ${isMobile ? 'mobile-nav' : ''}`}>
          <div className="nav-header">
            <div className="nav-title-wrapper">
              <div className="nav-title">答题卡</div>
              {isMobile && (
                <Button
                  type="text"
                  icon={isNavCollapsed ? <DownOutlined /> : <UpOutlined />}
                  onClick={() => setIsNavCollapsed(!isNavCollapsed)}
                  className="nav-toggle-btn"
                  size="small"
                />
              )}
            </div>
            <div className="nav-stats">
              <Tag color="blue">已答: {answerStats.answered}</Tag>
              <Tag color="default">未答: {answerStats.unanswered}</Tag>
            </div>
          </div>
          {!isNavCollapsed && (
            <div className="nav-questions">
              {shuffledQuestions && shuffledQuestions.length > 0 ? (
                shuffledQuestions.map((question, index) => {
                  const isAnswered = isQuestionAnswered(question.id);
                  return (
                    <div
                      key={question.id}
                      className={`nav-question-item ${isAnswered ? 'answered' : 'unanswered'}`}
                      onClick={() => {
                        scrollToQuestion(question.id);
                        // 移动端点击后自动收缩
                        if (isMobile) {
                          setIsNavCollapsed(true);
                        }
                      }}
                      title={`第${index + 1}题: ${question.title ? question.title.substring(0, 20) : ''}...`}
                    >
                      {index + 1}
                    </div>
                  );
                })
              ) : (
                <div style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                  暂无题目
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Card>
        {isPreviewMode && (
          <div className="preview-mode-banner">
            <Tag color="orange">预览模式</Tag>
            <span>当前为预览模式，可以查看所有答案</span>
          </div>
        )}
        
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
          {shuffledQuestions && shuffledQuestions.length > 0 ? (
            shuffledQuestions.map((question, index) => renderQuestion(question, index))
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <p>题目加载中...</p>
              {loading ? (
                <Spin size="large" />
              ) : (
                <p style={{ color: '#999', marginTop: 16 }}>
                  如果长时间未加载，请刷新页面重试
                </p>
              )}
            </div>
          )}
        </div>

        <div className="exam-actions">
          {!isSubmitted ? (
            <div className="action-buttons">
              <Button
                type="default"
                size="large"
                icon={<SaveOutlined />}
                onClick={handleSave}
                className="save-button"
              >
                保存答案
              </Button>
              <Button
                type={isPreviewMode ? "default" : "default"}
                size="large"
                icon={isPreviewMode ? <EyeOutlined /> : <EyeOutlined />}
                onClick={handleTogglePreview}
                className={`preview-button ${isPreviewMode ? 'preview-active' : ''}`}
                disabled={!isPreviewMode && !checkAllAnswered()}
              >
                {isPreviewMode ? '退出预览' : '预览试卷'}
              </Button>
              <Button
                type="primary"
                size="large"
                onClick={() => handleSubmit(false)}
                className="submit-button"
              >
                提交考试
              </Button>
            </div>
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

