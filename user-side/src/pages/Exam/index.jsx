import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Collapse, Tag, Alert, Spin, message, Modal, Descriptions, Table, Space } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, ExclamationCircleOutlined, EyeOutlined, HistoryOutlined, LeftOutlined, RightOutlined, CalendarOutlined } from '@ant-design/icons';

import './index.less';
import { examService } from '../../services/exam';
import { examRecordService } from '../../services/examRecord';

function Exam({ courseId: propCourseId }) {
  const { courseId: paramCourseId } = useParams();
  const courseId = propCourseId || paramCourseId;
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [examHistoryScores, setExamHistoryScores] = useState({}); // { examId: { score, records, attemptsCount } }
  const [examExpiredStatus, setExamExpiredStatus] = useState({}); // { examId: { isExpired: boolean, reason: string } }
  const [loading, setLoading] = useState(false);
  const [recordDetailVisible, setRecordDetailVisible] = useState(false);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [recordDetailLoading, setRecordDetailLoading] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0); // 当前查看的题目索引
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isSmallMobile, setIsSmallMobile] = useState(window.innerWidth < 480);
  const loadingRef = useRef(false); // 防止重复加载

  useEffect(() => {
    if (loadingRef.current || !courseId) {
      return;
    }
    loadingRef.current = true;
    loadExamData();

    // 清理函数
    return () => {
      loadingRef.current = false;
    };
  }, [courseId]);

  useEffect(() => {
    if (exams.length > 0) {
      // 加载所有考试的历史记录和状态
      exams.forEach(exam => {
        loadHistoryScore(exam.id);
        checkExamStatus(exam);
      });
      // 默认选择第一个考试
      if (!selectedExamId && exams[0]) {
        setSelectedExamId(exams[0].id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams]);

  // 监听考试提交事件，自动刷新历史记录
  useEffect(() => {
    const handleExamSubmitted = (event) => {
      const { examId } = event.detail;
      if (examId) {
        // 刷新该考试的历史记录
        loadHistoryScore(examId);
        // 刷新该考试的状态
        const exam = exams.find(e => e.id === examId);
        if (exam) {
          checkExamStatus(exam);
        }
      }
    };
    
    window.addEventListener('examSubmitted', handleExamSubmitted);
    
    return () => {
      window.removeEventListener('examSubmitted', handleExamSubmitted);
    };
  }, [exams]);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      setIsSmallMobile(window.innerWidth < 480);
    };
    
    handleResize(); // 初始化
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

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
        // 支持多种后端数据结构
        exams = response.data.rows || response.data.data || response.data.items || [];
      }

      // 过滤掉未发布的考试（published_at 为 null）
      const publishedExams = exams.filter(exam => exam.published_at !== null && exam.published_at !== undefined);

      if (publishedExams.length === 0) {
        message.info('该课程暂无已发布的考试');
        setExams([]);
      } else {
        // 保存所有已发布的考试
        const formattedExams = publishedExams.map(exam => ({
          id: exam.id,
          title: exam.title,
          description: exam.description,
          totalScore: exam.total_score || 100,
          passScore: exam.pass_score || 60,
          timeLimit: exam.duration_minutes !== undefined && exam.duration_minutes !== null ? exam.duration_minutes * 60 : null, // 转换为秒，0表示不限制
          maxAttempts: exam.max_attempts !== undefined && exam.max_attempts !== null ? exam.max_attempts : null, // 0表示不限制
          isQuestionRandom: exam.is_question_random || false,
          isOptionRandom: exam.is_option_random || false,
          deadline: exam.deadline,
          resultAnnounceTime: exam.result_announce_time,
          publishedAt: exam.published_at, // 保存发布时间
        }));
        setExams(formattedExams);
        // 默认选择第一个考试
        if (formattedExams.length > 0) {
          setSelectedExamId(formattedExams[0].id);
        }
      }
    } catch (error) {
      message.error(error.message || '加载考试信息失败');
      setExams([]);
    } finally {
      setLoading(false);
    }
  };

  const loadHistoryScore = async (examId) => {
    if (!examId) return;
    
    try {
      // 获取我的考试记录
      const response = await examRecordService.getMyExamRecords({
        exam_id: examId,
        all: true,
      });
      
      let records = [];
      if (Array.isArray(response.data)) {
        records = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 根据 API 文档，GET /api/v1/exam-record 返回格式为 { code, message, data: { page_info, rows: [...] } }
        // 优先使用 rows 字段
        records = response.data.rows || response.data.data || response.data.items || [];
      }

      if (records.length > 0) {
        // 检查是否有进行中但时间已用完的记录，自动提交
        const exam = exams.find(e => e.id === examId);
        if (exam) {
          const now = new Date();
          for (const record of records) {
            const status = record.status;
            // 检查是否是进行中的记录
            if (status === 0 || status === 'ongoing' || status === 'in_progress') {
              let shouldAutoSubmit = false;
              
              // 检查截止时间
              if (exam.deadline) {
                const deadline = new Date(exam.deadline);
                if (now > deadline) {
                  shouldAutoSubmit = true;
                }
              }
              
              // 检查考试时长限制
              if (!shouldAutoSubmit && exam.timeLimit && record.started_at) {
                const startTime = new Date(record.started_at);
                const elapsedSeconds = Math.floor((now - startTime) / 1000);
                if (elapsedSeconds >= exam.timeLimit) {
                  shouldAutoSubmit = true;
                }
              }
              
              // 如果时间已用完，自动提交
              if (shouldAutoSubmit) {
                try {
                  // 先尝试从 localStorage 获取已保存的答案
                  let savedAnswers = {};
                  try {
                    const answersKey = `exam_answers_${record.id}`;
                    const saved = localStorage.getItem(answersKey);
                    if (saved) {
                      const savedData = JSON.parse(saved);
                      if (savedData.answers) {
                        savedAnswers = savedData.answers;
                      }
                    }
                  } catch (error) {
                    console.warn('读取已保存答案失败:', error);
                  }
                  
                  // 获取考试记录详情，构建答案数组（只包含有答案的题目）
                  let answerList = [];
                  try {
                    const recordDetailResponse = await examRecordService.getExamRecordDetail(record.id);
                    const recordDetail = recordDetailResponse.data;
                    
                    // 优先从paper_snapshot获取题目列表
                    if (recordDetail?.paper_snapshot?.questions && Array.isArray(recordDetail.paper_snapshot.questions)) {
                      answerList = recordDetail.paper_snapshot.questions
                        .map(question => {
                          const questionId = question.id;
                          const userAnswer = savedAnswers[questionId];
                          
                          // 检查答案是否有效（不为空）
                          const hasAnswer = userAnswer !== undefined && 
                                           userAnswer !== null && 
                                           userAnswer !== '' &&
                                           !(Array.isArray(userAnswer) && userAnswer.length === 0);
                          
                          if (hasAnswer) {
                            return {
                              question_id: questionId,
                              answer: userAnswer,
                            };
                          }
                          return null; // 没有答案的题目返回 null
                        })
                        .filter(item => item !== null); // 过滤掉没有答案的题目
                    } else if (recordDetail?.exam_id) {
                      // 如果没有paper_snapshot，从exam_id获取题目列表
                      const questionsResponse = await examService.getExamQuestions(recordDetail.exam_id);
                      let examQuestions = [];
                      if (Array.isArray(questionsResponse.data)) {
                        examQuestions = questionsResponse.data;
                      } else if (questionsResponse.data && typeof questionsResponse.data === 'object') {
                        examQuestions = questionsResponse.data.questions || questionsResponse.data.rows || questionsResponse.data.data || questionsResponse.data.items || [];
                      }
                      
                      // 构建答案数组（只包含有答案的题目）
                      answerList = examQuestions
                        .map(eq => {
                          const questionData = eq.Detail || eq.detail || eq.question || eq;
                          const questionId = questionData.id || eq.question_id || eq.id;
                          const userAnswer = savedAnswers[questionId];
                          
                          // 检查答案是否有效（不为空）
                          const hasAnswer = userAnswer !== undefined && 
                                           userAnswer !== null && 
                                           userAnswer !== '' &&
                                           !(Array.isArray(userAnswer) && userAnswer.length === 0);
                          
                          if (hasAnswer) {
                            return {
                              question_id: questionId,
                              answer: userAnswer,
                            };
                          }
                          return null; // 没有答案的题目返回 null
                        })
                        .filter(item => item !== null); // 过滤掉没有答案的题目
                    }
                  } catch (detailError) {
                    console.warn('获取考试详情失败:', detailError);
                  }
                  
                  // 提交答案（时间到期自动提交，只传有答案的题目）
                  // 如果用户完全没有答题，提交空数组（后端现在允许空数组）
                  await examRecordService.submitExam(record.id, {
                    answers: answerList,
                  });
                  
                  // 提交成功后，清理 localStorage 中的答案
                  try {
                    const answersKey = `exam_answers_${record.id}`;
                    localStorage.removeItem(answersKey);
                  } catch {
                    // 忽略清理错误
                  }
                  
                  // 提交成功后，重新加载记录
                  await loadHistoryScore(examId);
                  return; // 重新加载后会重新执行，避免重复处理
                } catch (submitError) {
                  console.error('自动提交考试失败:', submitError);
                  // 即使提交失败，也继续处理其他记录
                }
              }
            }
          }
        }
        
        // 找到最高分（只计算已提交或已批阅的记录）
        const completedRecords = records.filter(r => {
          const status = r.status;
          // status: 0=进行中, 1=已提交, 2=已批阅
          // 只计算已提交(1)或已批阅(2)的记录
          return status === 1 || status === 2 || status === 'submitted' || status === 'graded' || status === 'completed';
        });
        
        const scores = completedRecords.map(r => r.score || 0).filter(s => s !== null && s !== undefined);
        let highestScore = null;
        if (scores.length > 0) {
          highestScore = Math.max(...scores);
        }
        
        // 尝试次数只计算已提交或已批阅的记录，不包括进行中的记录
        const attemptsCount = completedRecords.length;
        
        // 检查是否有进行中的记录
        const ongoingRecords = records.filter(r => {
          const status = r.status;
          return status === 0 || status === 'ongoing' || status === 'in_progress';
        });
        
        setExamHistoryScores(prev => ({
          ...prev,
          [examId]: {
            score: highestScore,
            records: records,
            attemptsCount: attemptsCount, // 只计算已提交/已批阅的记录数
            ongoingCount: ongoingRecords.length, // 进行中的记录数
          },
        }));
      } else {
        setExamHistoryScores(prev => ({
          ...prev,
          [examId]: {
            score: null,
            records: [],
            attemptsCount: 0,
            ongoingCount: 0,
          },
        }));
      }
    } catch {
      setExamHistoryScores(prev => ({
        ...prev,
        [examId]: {
          score: null,
          records: [],
          attemptsCount: 0,
          ongoingCount: 0,
        },
      }));
    }
  };

  const checkExamStatus = (exam) => {
    if (!exam) return;
    
    const now = new Date();
    let isExpired = false;
    let expiredReason = '';
    
    // 只检查截止时间，不限制尝试次数
    // 允许用户多次尝试，只取最高分
    if (exam.deadline) {
      const deadline = new Date(exam.deadline);
      if (now > deadline) {
        isExpired = true;
        expiredReason = '考试已超过截止时间';
      }
    }
    
    setExamExpiredStatus(prev => ({
      ...prev,
      [exam.id]: {
        isExpired,
        reason: expiredReason,
      },
    }));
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

  const handleEnterExam = async (examId) => {
    if (!examId) {
      message.error('考试信息不完整');
      return;
    }

    try {
      setLoading(true);
      
      // 查找当前考试信息
      const exam = exams.find(e => e.id === examId);
      if (!exam) {
        message.error('考试信息不存在');
        return;
      }

      // 检查考试是否已发布
      if (!exam.publishedAt) {
        message.error('该考试尚未发布，无法进行考试');
        setLoading(false);
        return;
      }

      // 先刷新历史记录，确保获取最新的考试记录状态
      await loadHistoryScore(examId);
      
      // 等待状态更新
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // 检查是否有进行中的考试记录（status = 0）
      const historyData = examHistoryScores[examId];
      if (historyData && historyData.records && historyData.records.length > 0) {
        // 查找进行中的考试记录
        const ongoingRecord = historyData.records.find(record => record.status === 0);
        
        if (ongoingRecord) {
          // 检查考试时间是否还在有效期内
          let canContinue = true;
          let shouldAutoSubmit = false;
          const now = new Date();
          
          // 检查截止时间
          if (exam.deadline) {
            const deadline = new Date(exam.deadline);
            if (now > deadline) {
              canContinue = false;
              shouldAutoSubmit = true;
            }
          }
          
          // 检查考试时长限制（如果考试有时长限制）
          if (canContinue && exam.timeLimit && ongoingRecord.started_at) {
            const startTime = new Date(ongoingRecord.started_at);
            const elapsedSeconds = Math.floor((now - startTime) / 1000);
            
            if (elapsedSeconds >= exam.timeLimit) {
              canContinue = false;
              shouldAutoSubmit = true;
            }
          }
          
          // 如果时间已用完，自动提交
          if (shouldAutoSubmit) {
            try {
              message.info('考试时间已用完，正在自动提交...');
              
              // 先尝试从 localStorage 获取已保存的答案
              let savedAnswers = {};
              try {
                const answersKey = `exam_answers_${ongoingRecord.id}`;
                const saved = localStorage.getItem(answersKey);
                if (saved) {
                  const savedData = JSON.parse(saved);
                  if (savedData.answers) {
                    savedAnswers = savedData.answers;
                  }
                }
              } catch (error) {
                console.warn('读取已保存答案失败:', error);
              }
              
              // 获取考试记录详情，构建答案数组（只包含有答案的题目）
              let answerList = [];
              try {
                const recordDetailResponse = await examRecordService.getExamRecordDetail(ongoingRecord.id);
                const recordDetail = recordDetailResponse.data;
                
                // 优先从paper_snapshot获取题目列表
                if (recordDetail?.paper_snapshot?.questions && Array.isArray(recordDetail.paper_snapshot.questions)) {
                  answerList = recordDetail.paper_snapshot.questions
                    .map(question => {
                      const questionId = question.id;
                      const userAnswer = savedAnswers[questionId];
                      
                      // 检查答案是否有效（不为空）
                      const hasAnswer = userAnswer !== undefined && 
                                       userAnswer !== null && 
                                       userAnswer !== '' &&
                                       !(Array.isArray(userAnswer) && userAnswer.length === 0);
                      
                      if (hasAnswer) {
                        return {
                          question_id: questionId,
                          answer: userAnswer,
                        };
                      }
                      return null; // 没有答案的题目返回 null
                    })
                    .filter(item => item !== null); // 过滤掉没有答案的题目
                } else if (recordDetail?.exam_id) {
                  // 如果没有paper_snapshot，从exam_id获取题目列表
                  const questionsResponse = await examService.getExamQuestions(recordDetail.exam_id);
                  let examQuestions = [];
                  if (Array.isArray(questionsResponse.data)) {
                    examQuestions = questionsResponse.data;
                  } else if (questionsResponse.data && typeof questionsResponse.data === 'object') {
                    examQuestions = questionsResponse.data.questions || questionsResponse.data.rows || questionsResponse.data.data || questionsResponse.data.items || [];
                  }
                  
                  // 构建答案数组（只包含有答案的题目）
                  answerList = examQuestions
                    .map(eq => {
                      const questionData = eq.Detail || eq.detail || eq.question || eq;
                      const questionId = questionData.id || eq.question_id || eq.id;
                      const userAnswer = savedAnswers[questionId];
                      
                      // 检查答案是否有效（不为空）
                      const hasAnswer = userAnswer !== undefined && 
                                       userAnswer !== null && 
                                       userAnswer !== '' &&
                                       !(Array.isArray(userAnswer) && userAnswer.length === 0);
                      
                      if (hasAnswer) {
                        return {
                          question_id: questionId,
                          answer: userAnswer,
                        };
                      }
                      return null; // 没有答案的题目返回 null
                    })
                    .filter(item => item !== null); // 过滤掉没有答案的题目
                }
              } catch (detailError) {
                console.warn('获取考试详情失败:', detailError);
              }
              
              // 提交答案（时间到期自动提交，只传有答案的题目）
              // 如果用户完全没有答题，提交空数组（后端现在允许空数组）
              await examRecordService.submitExam(ongoingRecord.id, {
                answers: answerList,
              });
              
              // 提交成功后，清理 localStorage 中的答案
              try {
                const answersKey = `exam_answers_${ongoingRecord.id}`;
                localStorage.removeItem(answersKey);
              } catch {
                // 忽略清理错误
              }
              
              message.success('考试已自动提交');
              // 重新加载历史记录
              await loadHistoryScore(examId);
              return; // 重新加载后会刷新状态
            } catch (submitError) {
              message.error('自动提交失败，请稍后重试');
              console.error('自动提交考试失败:', submitError);
            }
            return;
          }
          
          // 如果时间有效，直接跳转到该考试记录
          if (canContinue) {
            navigate(`/exam/record/${ongoingRecord.id}/taking`);
            return;
          }
        }
      }

      // 允许用户多次尝试，不限制尝试次数
      // 如果没有进行中的记录或时间已过期，创建新的考试记录
      const response = await examRecordService.startExam({
        exam_id: examId,
      });
      
      // 根据 API 文档，POST /api/v1/exam-record/start 返回格式为：
      // { code: 0, message: "string", data: { id: "string", paper_snapshot: { exam, questions } } }
      let recordId = null;
      
      // 根据 API 文档，直接使用 response.data.id
      if (response && response.data) {
        if (response.data.id) {
          recordId = response.data.id;
        } else if (response.data.data && response.data.data.id) {
          // 兼容嵌套的 data 结构
          recordId = response.data.data.id;
        } else if (typeof response.data === 'string') {
          // 兼容字符串ID的情况
          recordId = response.data;
        }
      }
      
      if (recordId) {
        // 跳转到考试答题页面
        navigate(`/exam/record/${recordId}/taking`);
      } else {
        message.error('开始考试失败：无法获取考试记录ID');
      }
    } catch (error) {
      
      // 检查是否是"存在进行中的考试"的错误
      let errorMessage = '开始考试失败，请重试';
      let isOngoingExamError = false;
      
      // 情况1: error.data 包含错误信息（API拦截器处理后的格式）
      if (error.data) {
        if (typeof error.data === 'string') {
          errorMessage = error.data;
          if (error.data.includes('进行中') || error.data.includes('完成') || error.data.includes('提交')) {
            isOngoingExamError = true;
          }
        } else if (error.data.message) {
          errorMessage = error.data.message;
          if (error.data.message.includes('进行中') || error.data.message.includes('完成') || error.data.message.includes('提交')) {
            isOngoingExamError = true;
          }
        } else if (error.data.error) {
          errorMessage = error.data.error;
        }
      }
      
      // 情况2: error.response.data 包含错误信息
      if (error.response && error.response.data) {
        const responseData = error.response.data;
        if (typeof responseData === 'string') {
          errorMessage = responseData;
          if (responseData.includes('进行中') || responseData.includes('完成') || responseData.includes('提交')) {
            isOngoingExamError = true;
          }
        } else if (responseData.message) {
          errorMessage = responseData.message;
          if (responseData.message.includes('进行中') || responseData.message.includes('完成') || responseData.message.includes('提交')) {
            isOngoingExamError = true;
          }
        } else if (responseData.error) {
          errorMessage = responseData.error;
        }
      }
      
      // 情况3: error.message
      if (error.message && errorMessage === '开始考试失败，请重试') {
        errorMessage = error.message;
        if (error.message.includes('进行中') || error.message.includes('完成') || error.message.includes('提交')) {
          isOngoingExamError = true;
        }
      }
      
      // 如果是"存在进行中的考试"错误，尝试查找并跳转
      if (isOngoingExamError) {
        // 先检查错误响应中是否包含进行中的考试记录ID
        let ongoingRecordId = null;
        if (error.data && error.data.data) {
          // 检查错误响应的 data 字段中是否包含记录ID
          const errorData = error.data.data;
          if (errorData.id) {
            ongoingRecordId = errorData.id;
          } else if (errorData.record_id) {
            ongoingRecordId = errorData.record_id;
          } else if (errorData.exam_record_id) {
            ongoingRecordId = errorData.exam_record_id;
          }
        }
        
        // 如果从错误响应中找到了记录ID，直接跳转
        if (ongoingRecordId) {
          navigate(`/exam/record/${ongoingRecordId}/taking`);
          return;
        }
        
        // 如果没有，尝试从API获取最新的考试记录列表
        try {
          const myRecordsResponse = await examRecordService.getMyExamRecords({
            exam_id: examId,
            status: 0, // 只查询进行中的记录
            all: true,
          });
          
          let records = [];
          if (Array.isArray(myRecordsResponse.data)) {
            records = myRecordsResponse.data;
          } else if (myRecordsResponse.data && typeof myRecordsResponse.data === 'object') {
            records = myRecordsResponse.data.rows || myRecordsResponse.data.data || myRecordsResponse.data.items || [];
          }
          
          // 查找进行中的考试记录（status = 0）
          const ongoingRecord = records.find(record => record.status === 0);
          
          if (ongoingRecord) {
            // 检查考试时间是否还在有效期内
            const exam = exams.find(e => e.id === examId);
            if (exam) {
              let canContinue = true;
              let shouldAutoSubmit = false;
              const now = new Date();
              
              // 检查截止时间
              if (exam.deadline) {
                const deadline = new Date(exam.deadline);
                if (now > deadline) {
                  canContinue = false;
                  shouldAutoSubmit = true;
                }
              }
              
              // 检查考试时长限制
              if (canContinue && exam.timeLimit && ongoingRecord.started_at) {
                const startTime = new Date(ongoingRecord.started_at);
                const elapsedSeconds = Math.floor((now - startTime) / 1000);
                
                if (elapsedSeconds >= exam.timeLimit) {
                  canContinue = false;
                  shouldAutoSubmit = true;
                }
              }
              
              // 如果时间已用完，自动提交
              if (shouldAutoSubmit) {
                try {
                  message.info('考试时间已用完，正在自动提交...');
                  
                  // 先尝试从 localStorage 获取已保存的答案
                  let savedAnswers = {};
                  try {
                    const answersKey = `exam_answers_${ongoingRecord.id}`;
                    const saved = localStorage.getItem(answersKey);
                    if (saved) {
                      const savedData = JSON.parse(saved);
                      if (savedData.answers) {
                        savedAnswers = savedData.answers;
                      }
                    }
                  } catch (error) {
                    console.warn('读取已保存答案失败:', error);
                  }
                  
                  // 获取考试记录详情，构建答案数组（只包含有答案的题目）
                  let answerList = [];
                  try {
                    const recordDetailResponse = await examRecordService.getExamRecordDetail(ongoingRecord.id);
                    const recordDetail = recordDetailResponse.data;
                    
                    // 优先从paper_snapshot获取题目列表
                    if (recordDetail?.paper_snapshot?.questions && Array.isArray(recordDetail.paper_snapshot.questions)) {
                      answerList = recordDetail.paper_snapshot.questions
                        .map(question => {
                          const questionId = question.id;
                          const userAnswer = savedAnswers[questionId];
                          
                          // 检查答案是否有效（不为空）
                          const hasAnswer = userAnswer !== undefined && 
                                           userAnswer !== null && 
                                           userAnswer !== '' &&
                                           !(Array.isArray(userAnswer) && userAnswer.length === 0);
                          
                          if (hasAnswer) {
                            return {
                              question_id: questionId,
                              answer: userAnswer,
                            };
                          }
                          return null; // 没有答案的题目返回 null
                        })
                        .filter(item => item !== null); // 过滤掉没有答案的题目
                    } else if (recordDetail?.exam_id) {
                      // 如果没有paper_snapshot，从exam_id获取题目列表
                      const questionsResponse = await examService.getExamQuestions(recordDetail.exam_id);
                      let examQuestions = [];
                      if (Array.isArray(questionsResponse.data)) {
                        examQuestions = questionsResponse.data;
                      } else if (questionsResponse.data && typeof questionsResponse.data === 'object') {
                        examQuestions = questionsResponse.data.questions || questionsResponse.data.rows || questionsResponse.data.data || questionsResponse.data.items || [];
                      }
                      
                      // 构建答案数组（只包含有答案的题目）
                      answerList = examQuestions
                        .map(eq => {
                          const questionData = eq.Detail || eq.detail || eq.question || eq;
                          const questionId = questionData.id || eq.question_id || eq.id;
                          const userAnswer = savedAnswers[questionId];
                          
                          // 检查答案是否有效（不为空）
                          const hasAnswer = userAnswer !== undefined && 
                                           userAnswer !== null && 
                                           userAnswer !== '' &&
                                           !(Array.isArray(userAnswer) && userAnswer.length === 0);
                          
                          if (hasAnswer) {
                            return {
                              question_id: questionId,
                              answer: userAnswer,
                            };
                          }
                          return null; // 没有答案的题目返回 null
                        })
                        .filter(item => item !== null); // 过滤掉没有答案的题目
                    }
                  } catch (detailError) {
                    console.warn('获取考试详情失败:', detailError);
                  }
                  
                  // 提交答案（时间到期自动提交，只传有答案的题目）
                  // 如果用户完全没有答题，提交空数组（后端现在允许空数组）
                  await examRecordService.submitExam(ongoingRecord.id, {
                    answers: answerList,
                  });
                  
                  // 提交成功后，清理 localStorage 中的答案
                  try {
                    const answersKey = `exam_answers_${ongoingRecord.id}`;
                    localStorage.removeItem(answersKey);
                  } catch {
                    // 忽略清理错误
                  }
                  
                  message.success('考试已自动提交');
                  // 重新加载历史记录
                  await loadHistoryScore(examId);
                  return; // 重新加载后会刷新状态
                } catch (submitError) {
                  message.error('自动提交失败，请稍后重试');
                  console.error('自动提交考试失败:', submitError);
                }
                return;
              }
              
              if (canContinue) {
                navigate(`/exam/record/${ongoingRecord.id}/taking`);
                return;
              }
            } else {
              // 即使找不到考试信息，也尝试跳转（让考试页面自己处理）
              navigate(`/exam/record/${ongoingRecord.id}/taking`);
              return;
            }
          } else {
            message.error('未找到进行中的考试记录，请稍后重试');
          }
        } catch {
          // 如果API调用失败，仍然显示原始错误信息
          message.error(errorMessage);
        }
        return;
      }
      
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleViewRecordDetail = async (record) => {
    setViewingRecord(null);
    setCurrentQuestionIndex(0); // 重置到第一题
    setRecordDetailVisible(true);
    setRecordDetailLoading(true);
    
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
          } catch {
            // 如果加载失败，继续使用原始数据
          }
        }
      }
      
      setViewingRecord(recordData);
    } catch (error) {
      message.error(error.message || '加载考试记录详情失败');
      setViewingRecord(record);
    } finally {
      setRecordDetailLoading(false);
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

  if (loading && exams.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </Card>
    );
  }

  if (exams.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          暂无考试信息
        </div>
      </Card>
    );
  }

  // 渲染单个考试卡片
  const renderExamCard = (exam) => {
    const historyData = examHistoryScores[exam.id] || { score: null, records: [], attemptsCount: 0, ongoingCount: 0 };
    const expiredStatus = examExpiredStatus[exam.id] || { isExpired: false, reason: '' };
    const isExpired = expiredStatus.isExpired || false;
    const isSelected = selectedExamId === exam.id;

    return (
      <Card
        key={exam.id}
        className="exam-card"
        style={{ 
          border: isSelected ? '2px solid #1890ff' : '1px solid #d9d9d9',
          height: '100%',
        }}
      >
        {/* 只显示考试标题，不需要描述和折叠展开 */}
        <div className="exam-header-collapse" style={{ marginBottom: 12 }}>
          <span className="exam-title-text">{exam.title}</span>
        </div>

        <div className="exam-info-card">
          <div className="info-item">
            <FileTextOutlined className="info-icon" />
            <span className="info-label">总分:</span>
            <span className="info-value">{exam.totalScore}分。</span>
          </div>
          <div className="info-item">
            <ClockCircleOutlined className="info-icon" />
            <span className="info-label">限定时间:</span>
            <span className="info-value">{formatTimeLimit(exam.timeLimit)}</span>
          </div>
          <div className="info-item">
            <CheckCircleOutlined className="info-icon" />
            <span className="info-label">及格分数:</span>
            <span className="info-value">{exam.passScore}分</span>
          </div>
          {exam.publishedAt && (
            <div className="info-item">
              <CalendarOutlined className="info-icon" />
              <span className="info-label">发布时间:</span>
              <span className="info-value">{formatDateTime(exam.publishedAt)}</span>
            </div>
          )}
          {exam.maxAttempts !== null && exam.maxAttempts !== undefined && (
            <div className="info-item">
              <span className="info-label">最大尝试次数:</span>
              <span className="info-value">{exam.maxAttempts === 0 ? '不限制' : `${exam.maxAttempts}次`}</span>
            </div>
          )}
          {historyData.attemptsCount > 0 && (
            <div className="info-item">
              <span className="info-label">已尝试次数:</span>
              <span className="info-value">
                {historyData.attemptsCount}次
                {historyData.ongoingCount > 0 && (
                  <span style={{ color: '#1890ff', marginLeft: 8 }}>
                    (进行中: {historyData.ongoingCount}次)
                  </span>
                )}
              </span>
            </div>
          )}
          {historyData.ongoingCount > 0 && historyData.attemptsCount === 0 && (
            <div className="info-item">
              <span className="info-label">进行中:</span>
              <span className="info-value" style={{ color: '#1890ff' }}>
                {historyData.ongoingCount}次
              </span>
            </div>
          )}
          {historyData.score !== null && (
            <div className="info-item">
              <Tag color="blue">历史最高分：{historyData.score}分</Tag>
            </div>
          )}
        </div>

        {isExpired && (
          <Alert
            message={expiredStatus.reason || "考试已过期，不能再进行考试"}
            type="error"
            showIcon
            style={{ marginBottom: 24 }}
          />
        )}

        <div className="exam-actions">
          <Button
            type="primary"
            size="large"
            onClick={(e) => {
              e.stopPropagation();
              handleEnterExam(exam.id);
            }}
            disabled={isExpired}
            className="enter-exam-button"
            block
          >
            进入考试
          </Button>
        </div>

        {/* 历史记录 */}
        {historyData.records.length > 0 && (
          <Collapse
            style={{ marginTop: 16 }}
            ghost
            items={[
              {
                key: '1',
                label: (
                  <Space>
                    <HistoryOutlined />
                    <span>历史记录</span>
                    <Tag color="blue" style={{ marginLeft: 8 }}>
                      {historyData.records.length} 条
                    </Tag>
                  </Space>
                ),
                children: (
                  <Table
                    dataSource={historyData.records}
                    rowKey="id"
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    size={isMobile ? 'small' : 'middle'}
                    columns={[
                      {
                        title: '得分',
                        dataIndex: 'score',
                        key: 'score',
                        width: isMobile ? 80 : 100,
                        render: (score) => (
                          <Tag color={score !== null && score !== undefined && score >= exam.passScore ? 'success' : 'error'}>
                            {score !== null && score !== undefined ? `${score} 分` : '-'}
                          </Tag>
                        ),
                      },
                      {
                        title: '状态',
                        dataIndex: 'status',
                        key: 'status',
                        width: isMobile ? 80 : 100,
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
                        width: isMobile ? 140 : 180,
                        render: (time) => time ? formatDateTime(time) : '-',
                      },
                      {
                        title: '提交时间',
                        dataIndex: 'submitted_at',
                        key: 'submitted_at',
                        width: isMobile ? 140 : 180,
                        render: (time) => time ? formatDateTime(time) : '-',
                      },
                      {
                        title: '操作',
                        key: 'action',
                        width: isMobile ? 60 : 100,
                        fixed: isMobile ? 'right' : false,
                        render: (_, record) => (
                          <Button
                            type="link"
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => handleViewRecordDetail(record)}
                          >
                            {isSmallMobile ? '' : '查看详情'}
                          </Button>
                        ),
                      },
                    ]}
                  />
                ),
              },
            ]}
            defaultActiveKey={historyData.records.length <= 3 ? ['1'] : []}
          />
        )}
      </Card>
    );
  };

  return (
    <div className="exam-info-page">
      <div className="exam-cards-container">
        {exams.map(exam => renderExamCard(exam))}
      </div>

      {/* 考试记录详情弹窗 */}
      <Modal
        title="考试记录详情"
        open={recordDetailVisible}
        onCancel={() => {
          setRecordDetailVisible(false);
          setViewingRecord(null);
          setCurrentQuestionIndex(0);
        }}
        footer={null}
        width={isMobile ? '95%' : isSmallMobile ? '98%' : window.innerWidth < 992 ? '90%' : 1200}
        style={{ top: isMobile ? 20 : undefined }}
        styles={{
          body: {
            maxHeight: isMobile ? 'calc(100vh - 120px)' : undefined,
            overflowY: isMobile ? 'auto' : undefined,
            padding: isMobile ? '16px' : '24px',
          },
        }}
      >
        <Spin spinning={recordDetailLoading}>
          {viewingRecord && (
            <div>
              <Descriptions 
                column={isMobile ? 1 : 2} 
                bordered 
                style={{ marginBottom: 24 }}
                size={isMobile ? 'small' : 'default'}
              >
                <Descriptions.Item label="得分">
                  {viewingRecord.score !== null && viewingRecord.score !== undefined
                    ? (() => {
                        const exam = exams.find(e => e.id === viewingRecord.exam_id);
                        const passScore = exam ? exam.passScore : 60;
                        return (
                          <Tag color={viewingRecord.score >= passScore ? 'success' : 'error'}>
                            {viewingRecord.score} 分
                          </Tag>
                        );
                      })()
                    : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={getStatusColor(viewingRecord.status)}>
                    {getStatusName(viewingRecord.status)}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="开始时间">
                  {viewingRecord.started_at ? formatDateTime(viewingRecord.started_at) : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="提交时间">
                  {viewingRecord.submitted_at ? formatDateTime(viewingRecord.submitted_at) : '-'}
                </Descriptions.Item>
              </Descriptions>

              {/* 试卷快照 */}
              {viewingRecord.paper_snapshot && (
                <Card title="试卷详情" style={{ marginBottom: 24 }}>
                  {viewingRecord.paper_snapshot.exam && (
                    <Descriptions 
                      column={isMobile ? 1 : 2} 
                      bordered 
                      style={{ marginBottom: 16 }}
                      size={isMobile ? 'small' : 'default'}
                    >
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
                        {viewingRecord.paper_snapshot.exam.duration_minutes === 0 || viewingRecord.paper_snapshot.exam.duration_minutes === null || viewingRecord.paper_snapshot.exam.duration_minutes === undefined ? '不限时' : `${viewingRecord.paper_snapshot.exam.duration_minutes} 分钟`}
                      </Descriptions.Item>
                    </Descriptions>
                  )}

                  {/* 题目列表 - 使用左右分栏布局 */}
                  {viewingRecord.paper_snapshot.questions && viewingRecord.paper_snapshot.questions.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 24, marginTop: 24 }}>
                      {/* 左侧：题目导航 */}
                      <div style={{ width: isMobile ? '100%' : 280, flexShrink: 0 }}>
                        <div style={{ 
                          background: '#fff', 
                          border: '1px solid #e8e8e8', 
                          borderRadius: 8, 
                          padding: 16,
                          position: isMobile ? 'relative' : 'sticky',
                          top: isMobile ? 0 : 20,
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
                              } catch {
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
                                size={isMobile ? 'small' : 'default'}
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
                                          {option.value !== undefined && option.value !== null
                                            ? String(option.value)
                                            : String.fromCharCode(65 + optIndex)
                                          }：{option.label}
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
    </div>
  );
}

export default Exam;
