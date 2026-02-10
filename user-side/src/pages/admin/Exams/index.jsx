import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Switch,
  message,
  Space,
  Popconfirm,
  Spin,
  Card,
  Descriptions,
  Tabs,
  Tag,
  Radio,
  DatePicker,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  SettingOutlined,
} from '@ant-design/icons';

import './index.less';
import dayjs from 'dayjs';
import { examService } from '../../../services/exam';
import { questionService } from '../../../services/question';
import { tagService } from '../../../services/tag';
import { courseService } from '../../../services/course';
import { chapterService } from '../../../services/chapter';
import { lessonService } from '../../../services/lesson';
import { parseDeleteError } from '../../../utils/errorHandler';

const { Option } = Select;
const { TextArea } = Input;

function Exams() {
  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [examQuestions, setExamQuestions] = useState({}); // { examId: [examQuestions] }

  const [loading, setLoading] = useState(false);
  const [questionLoading, setQuestionLoading] = useState(false);

  // 搜索相关状态
  const [searchForm] = Form.useForm();
  const [filters, setFilters] = useState({
    title: null,      // 考试标题
    related_title: null, // 关联对象标题（课程/章节/课时）
  });

  // 题目筛选相关状态
  const [questionTypeFilter, setQuestionTypeFilter] = useState(null);
  const [questionTagFilter, setQuestionTagFilter] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagLoading, setTagLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [questionModalVisible, setQuestionModalVisible] = useState(false);
  
  const [editingExam, setEditingExam] = useState(null);
  const [viewingExam, setViewingExam] = useState(null);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [selectedExamTotalScore, setSelectedExamTotalScore] = useState(100); // 当前管理的考试总分
  
  // 分值输入弹窗相关状态
  const [pointsModalVisible, setPointsModalVisible] = useState(false);
  const [pendingQuestionId, setPendingQuestionId] = useState(null); // 单个添加时待添加的题目ID
  const [pendingQuestionIds, setPendingQuestionIds] = useState([]); // 批量添加时待添加的题目ID数组
  
  const [form] = Form.useForm();
  const [questionForm] = Form.useForm();
  const [pointsForm] = Form.useForm();
  
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    // 只在组件挂载时加载一次
    loadCourses();
    loadExams(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCourses = async () => {
    try {
      const response = await courseService.getCourseList({
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setCourses(responseData.map(course => ({
        id: course.id,
        title: course.title,
      })));
    } catch (error) {
      // 如果是404错误，可能是后端在没有数据时返回404，视为空数据
      if (error.status === 404) {
        setCourses([]);
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
      message.error(error.message || '加载课程列表失败');
      setCourses([]);
      }
    }
  };

  const loadChapters = async (courseId) => {
    try {
      const response = await chapterService.getChapterList({
        course_id: courseId,
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setChapters(responseData.map(chapter => ({
        id: chapter.id,
        title: chapter.title,
        course_id: courseId,
      })));
    } catch {
      setChapters([]);
    }
  };

  const loadLessons = async (chapterId) => {
    try {
      const response = await lessonService.getLessonList({
        chapter_id: chapterId,
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setLessons(responseData.map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        chapter_id: chapterId,
      })));
    } catch {
      setLessons([]);
    }
  };

  const loadTags = async (searchName = '') => {
    setTagLoading(true);
    try {
      const params = {
        all: true,
        sort: 'name',
      };
      
      if (searchName) {
        params.name = searchName;
      }
      
      const response = await tagService.getTagList(params);
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      const tagsData = responseData.map(tag => ({
        id: tag.id,
        name: tag.name,
      }));
      
      setTags(tagsData);
    } catch (error) {
      message.error(error.message || '加载标签列表失败');
      setTags([]);
    } finally {
      setTagLoading(false);
    }
  };

  const loadQuestions = async (typeFilter = null, tagFilter = null) => {
    setQuestionLoading(true);
    try {
      const params = {
        all: true,
        sort: '-created_at',
      };
      
      // 使用传入的筛选参数，如果没有传入则使用 state
      const type = typeFilter !== undefined ? typeFilter : questionTypeFilter;
      const tags = tagFilter !== undefined ? tagFilter : questionTagFilter;
      
      if (type !== null && type !== undefined) {
        params.type = type;
      }
      
      // 支持多标签筛选
      // 根据 API 文档，GET /api/v1/question 的查询参数是 tag (string)，不是 tag_ids
      // 由于后端只支持单个标签筛选，多标签筛选需要在前端进行过滤
      // 注意：这里不传递 tag 参数，而是在前端过滤
      
      const response = await questionService.getQuestionList(params);
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 如果有多标签筛选，在前端进行子集匹配过滤
      if (tags && Array.isArray(tags) && tags.length > 0) {
        responseData = responseData.filter(question => {
          let questionTagIds = [];
          if (question.tags && Array.isArray(question.tags)) {
            questionTagIds = question.tags.map(tag => tag.id || tag.tag_id).filter(Boolean);
          } else if (question.tag_ids && Array.isArray(question.tag_ids)) {
            questionTagIds = question.tag_ids;
          }
          return tags.every(filterTagId => questionTagIds.includes(filterTagId));
        });
      }
      
      setQuestions(responseData);
    } catch (error) {
      message.error(error.message || '加载题目列表失败');
      setQuestions([]);
    } finally {
      setQuestionLoading(false);
    }
  };

  const handleQuestionTypeFilter = (type) => {
    const newType = type || null;
    setQuestionTypeFilter(newType);
    loadQuestions(newType, questionTagFilter);
  };

  const handleQuestionTagFilter = (tagIds) => {
    const newTagIds = tagIds || [];
    setQuestionTagFilter(newTagIds);
    loadQuestions(questionTypeFilter, newTagIds);
  };

  const handleClearQuestionFilters = () => {
    setQuestionTypeFilter(null);
    setQuestionTagFilter([]);
    loadQuestions(null, []);
  };

  const loadExamQuestions = async (examId) => {
    try {
      // 根据后端文档，使用 GET /exam/{id}/questions 获取考试题目列表
      const response = await examService.getExamQuestions(examId);
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 根据 API 文档，GET /api/v1/exam/{id}/questions 返回格式为 { code, message, data: { questions: [...] } }
        // 优先使用 questions 字段
        responseData = response.data.questions || response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 根据 API 文档，每个题目对象包含：question_id, points, order, Detail（包含 type, content, options, correct_answer, explanation）
      // 确保每个题目都有 id 字段（用于表格的 rowKey）
      responseData = responseData.map((item, index) => {
        // 根据 API 文档，题目详情在 Detail 字段中（注意是大写 D）
        const questionDetail = item.Detail || item.detail || item.question || {};
        
        return {
          ...item,
          id: item.id || item.question_id || `exam-question-${index}`,
          question_id: item.question_id || questionDetail.id || item.id,
          points: item.points || 0,
          order: item.order || index + 1,
          // 保留题目详情，方便后续使用（使用 Detail 字段中的内容）
          question: questionDetail,
        };
      });
      
      setExamQuestions(prev => ({
        ...prev,
        [examId]: responseData,
      }));
    } catch {
      setExamQuestions(prev => ({
        ...prev,
        [examId]: [],
      }));
    }
  };

  const loadExams = async (page = 1, pageSize = 10, customFilters = null) => {
    setLoading(true);
    try {
      // 使用传入的筛选条件，否则使用当前 filters
      const activeFilters = customFilters || filters;

      let responseData = [];
      let total = 0;

      // 如果有关联对象标题搜索，需要分三次请求（课程、章节、课时）
      if (activeFilters.related_title && activeFilters.related_title.trim()) {
        const searchTerm = activeFilters.related_title.trim();

        // 构建基础参数
        const baseParams = {
          page,
          page_size: pageSize,
          sort: '-created_at',
        };

        // 添加考试标题搜索
        if (activeFilters.title && activeFilters.title.trim()) {
          baseParams.title = activeFilters.title.trim();
        }

        // 同时发起三个请求
        const [courseRes, chapterRes, lessonRes] = await Promise.allSettled([
          examService.getExamList({ ...baseParams, course_title: searchTerm }),
          examService.getExamList({ ...baseParams, chapter_title: searchTerm }),
          examService.getExamList({ ...baseParams, lesson_title: searchTerm }),
        ]);

        // 收集所有结果
        const examMap = new Map(); // 用于去重

        const processResponse = (res) => {
          if (res.status === 'fulfilled' && res.value) {
            let data = [];
            if (Array.isArray(res.value.data)) {
              data = res.value.data;
            } else if (res.value.data && typeof res.value.data === 'object') {
              data = res.value.data.rows || res.value.data.data || res.value.data.items || [];
            }
            // 去重并添加到结果中
            data.forEach(exam => {
              if (!examMap.has(exam.id)) {
                examMap.set(exam.id, exam);
              }
            });
          }
        };

        processResponse(courseRes);
        processResponse(chapterRes);
        processResponse(lessonRes);

        // 转换为数组并手动分页
        const allExams = Array.from(examMap.values());
        total = allExams.length;
        const startIndex = (page - 1) * pageSize;
        responseData = allExams.slice(startIndex, startIndex + pageSize);
      } else {
        // 正常的单次请求
        const params = {
          page,
          page_size: pageSize,
          sort: '-created_at',
        };

        // 添加搜索参数
        if (activeFilters.title && activeFilters.title.trim()) {
          params.title = activeFilters.title.trim();
        }

        const response = await examService.getExamList(params);

        if (Array.isArray(response.data)) {
          responseData = response.data;
          total = response.data.length;
        } else if (response.data && typeof response.data === 'object') {
          // 支持多种后端数据结构
          // 1. {rows: [...], page_info: {total: ...}}
          // 2. {data: [...], total: ...}
          // 3. {items: [...], total: ...}
          responseData = response.data.rows || response.data.data || response.data.items || [];

          // 从 page_info 或直接获取总数
          if (response.data.page_info && response.data.page_info.total !== undefined) {
            total = response.data.page_info.total;
          } else {
            total = response.data.total || responseData.length || 0;
          }
        }
      }

      // 先映射基本数据
      // 注意：使用 ?? 而不是 ||，因为 0 是有效值（表示不限制）
      // 根据后端返回的 course、chapter、lesson 对象来显示关联对象的类型和标题
      const examsData = responseData.map(exam => {
        let relatedObject = null;
        const relatedType = exam.related_type;

        // 根据关联类型获取对应的关联对象
        if (relatedType === 'course' && exam.course) {
          relatedObject = exam.course;
        } else if (relatedType === 'chapter' && exam.chapter) {
          relatedObject = exam.chapter;
        } else if (relatedType === 'lesson' && exam.lesson) {
          relatedObject = exam.lesson;
        }

        return {
          id: exam.id,
          title: exam.title,
          description: exam.description || '-',
          totalScore: exam.total_score ?? 100,
          passScore: exam.pass_score ?? 60,
          durationMinutes: exam.duration_minutes !== undefined && exam.duration_minutes !== null ? exam.duration_minutes : 60,
          maxAttempts: exam.max_attempts !== undefined && exam.max_attempts !== null ? exam.max_attempts : 1,
          isQuestionRandom: exam.is_question_random ?? false,
          isOptionRandom: exam.is_option_random ?? false,
          relatedType: exam.related_type,
          relatedId: exam.related_id,
          // 保存完整的关联对象信息
          relatedObject: relatedObject,
          // 关联对象显示：类型 + title
          relatedName: relatedObject?.title || exam.related_object?.title || exam.related_id || '-',
          // 同时保存 course、chapter、lesson 对象（如果有）
          course: exam.course,
          chapter: exam.chapter,
          lesson: exam.lesson,
          publishedAt: exam.published_at || null, // 发布时间
          createTime: exam.created_at || exam.create_time || '-',
        };
      });

      setExams(examsData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      message.error(error.message || '加载考试列表失败');
      setExams([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingExam(null);
    setModalVisible(true); // 先打开 Modal
    // 等待 Modal 和 Form 挂载后再设置表单值
    setTimeout(() => {
      form.resetFields();
      form.setFieldsValue({
        total_score: 100,
        pass_score: 60,
        duration_minutes: 60,
        max_attempts: 1,
        is_question_random: false,
        is_option_random: false,
        related_type: 'course',
      });
    }, 0);
  };

  const handleEdit = async (record) => {
    setEditingExam(record);
    // 先打开 Modal
    setModalVisible(true);

    // 先获取考试详情以获取完整的关联信息
    let examDetail = record;
    let courseId = null;
    let chapterId = null;

    try {
      const detailResponse = await examService.getExamDetail(record.id);
      if (detailResponse.data) {
        examDetail = {
          ...record,
          ...detailResponse.data,
        };

        // 从 related_object 中获取 course_id 和 chapter_id
        const relatedObj = detailResponse.data.related_object;
        if (relatedObj) {
          if (relatedObj.course_id) {
            courseId = relatedObj.course_id;
          }
          if (relatedObj.chapter_id) {
            chapterId = relatedObj.chapter_id;
          }
        }
      }
    } catch (error) {
      console.error('获取考试详情失败:', error);
    }

    // 如果没有获取到 course_id，尝试通过额外的 API 调用获取
    if (examDetail.related_type === 'chapter' && !courseId && examDetail.related_id) {
      try {
        const chapterDetail = await chapterService.getChapterDetail(examDetail.related_id);
        if (chapterDetail.data?.course_id) {
          courseId = chapterDetail.data.course_id;
        }
      } catch (error) {
        console.error('获取章节详情失败:', error);
      }
    } else if (examDetail.related_type === 'lesson' && examDetail.related_id) {
      if (!courseId || !chapterId) {
        try {
          const lessonDetail = await lessonService.getLessonDetail(examDetail.related_id);
          if (lessonDetail.data) {
            if (!courseId && lessonDetail.data.course_id) {
              courseId = lessonDetail.data.course_id;
            }
            if (!chapterId && lessonDetail.data.chapter_id) {
              chapterId = lessonDetail.data.chapter_id;
            }
          }
        } catch (error) {
          console.error('获取课时详情失败:', error);
        }
      }
    }

    // 如果关联类型是 chapter 或 lesson，需要加载对应的章节数据/课时数据
    if (examDetail.related_type === 'chapter' && courseId) {
      await loadChapters(courseId);
    } else if (examDetail.related_type === 'lesson' && courseId) {
      await loadChapters(courseId);
      // 如果有 chapterId，加载课时数据
      if (chapterId) {
        await loadLessons(chapterId);
      }
    }

    // 使用 requestAnimationFrame 确保 DOM 更新和 Form 挂载完成
    requestAnimationFrame(() => {
      const formValues = {
        title: examDetail.title || record.title,
        description: examDetail.description || record.description,
        total_score: examDetail.total_score ?? record.totalScore ?? 100,
        pass_score: examDetail.pass_score ?? record.passScore ?? 60,
        duration_minutes: examDetail.duration_minutes !== undefined && examDetail.duration_minutes !== null
          ? examDetail.duration_minutes
          : record.durationMinutes ?? 60,
        max_attempts: examDetail.max_attempts !== undefined && examDetail.max_attempts !== null
          ? examDetail.max_attempts
          : record.maxAttempts ?? 1,
        is_question_random: examDetail.is_question_random ?? record.isQuestionRandom ?? false,
        is_option_random: examDetail.is_option_random ?? record.isOptionRandom ?? false,
        related_type: examDetail.related_type || record.relatedType,
        related_id: examDetail.related_id || record.relatedId,
        published_at: examDetail.published_at ? dayjs(examDetail.published_at) : null,
      };

      // 如果关联类型是 chapter 或 lesson，需要设置 course_id 和 chapter_id
      if (examDetail.related_type === 'chapter' && courseId) {
        formValues.course_id = courseId;
      } else if (examDetail.related_type === 'lesson' && courseId) {
        formValues.course_id = courseId;
        if (chapterId) {
          formValues.chapter_id = chapterId;
        }
      }

      form.setFieldsValue(formValues);
    });
  };

  const handleDelete = async (id) => {
    try {
      await examService.deleteExam(id);
      message.success('删除成功');
      loadExams(pagination.current, pagination.pageSize);
    } catch (error) {
      // 考试删除时可能会有关联的考试记录，需要提示用户
      const errorMsg = parseDeleteError(error, 'exam');
      message.error(errorMsg);
    }
  };

  const handleViewDetail = async (record) => {
    setViewingExam(record);
    setDetailModalVisible(true);

    try {
      const examDetail = await examService.getExamDetail(record.id);
      const detailData = examDetail.data || {};

      // 构建关联对象信息
      let relatedObject = record.relatedObject;
      const relatedType = detailData.related_type || record.relatedType;

      // 如果详情中有更完整的关联对象信息，使用详情中的
      if (relatedType === 'course' && detailData.course) {
        relatedObject = detailData.course;
      } else if (relatedType === 'chapter' && detailData.chapter) {
        relatedObject = detailData.chapter;
      } else if (relatedType === 'lesson' && detailData.lesson) {
        relatedObject = detailData.lesson;
      }

      const examData = {
        ...record,
        ...detailData,
        relatedType: relatedType,
        relatedId: detailData.related_id || record.relatedId,
        relatedObject: relatedObject,
        relatedName: relatedObject?.title || detailData.related_object?.title || record.relatedName || '-',
        // 保存完整的关联对象
        course: detailData.course || record.course,
        chapter: detailData.chapter || record.chapter,
        lesson: detailData.lesson || record.lesson,
      };

      setViewingExam(examData);
      await loadExamQuestions(record.id);
    } catch {
      message.error('加载考试详情失败');
      setViewingExam(record);
      await loadExamQuestions(record.id);
    }
  };

  const handleSubmit = async (values) => {
    try {
      // 清理临时字段，只保留 related_id
      // 注意：使用 ?? 而不是 ||，因为 0 是有效值（表示不限制）
      const params = {
        title: values.title,
        description: values.description,
        total_score: values.total_score ?? 100,
        pass_score: values.pass_score ?? 60,
        duration_minutes: values.duration_minutes !== undefined && values.duration_minutes !== null ? values.duration_minutes : 60,
        max_attempts: values.max_attempts !== undefined && values.max_attempts !== null ? values.max_attempts : 1,
        is_question_random: values.is_question_random ?? false,
        is_option_random: values.is_option_random ?? false,
        related_type: values.related_type,
        related_id: values.related_id, // 最终关联的ID
      };
      
      // 处理发布时间：如果传入了发布时间，需要验证题目分数总和是否等于总分
      if (values.published_at) {
        // 如果是创建新考试，不允许设置发布时间（需要先保存并添加题目）
        if (!editingExam) {
          message.error('无法设置发布时间：请先保存考试并添加题目后再设置发布时间');
          return;
        }
        
        const examId = editingExam.id;
        
        // 获取当前考试的题目列表
        try {
          const questionsResponse = await examService.getExamQuestions(examId);
          let questionsData = [];
          if (Array.isArray(questionsResponse.data)) {
            questionsData = questionsResponse.data;
          } else if (questionsResponse.data && typeof questionsResponse.data === 'object') {
            questionsData = questionsResponse.data.questions || questionsResponse.data.rows || questionsResponse.data.data || questionsResponse.data.items || [];
          }
          
          // 检查是否有题目
          if (questionsData.length === 0) {
            message.error('无法发布：考试还没有添加题目，请先添加题目后再发布');
            return;
          }
          
          // 计算题目分数总和
          const totalPoints = questionsData.reduce((sum, q) => sum + (q.points || 0), 0);
          const examTotalScore = values.total_score ?? 100;
          
          // 验证题目分数总和是否等于总分
          if (totalPoints !== examTotalScore) {
            message.error(`无法发布：题目分数总和（${totalPoints}分）与考试总分（${examTotalScore}分）不相等，请调整题目分值后再发布`);
            return;
          }
        } catch {
          message.error('验证失败：无法获取考试题目列表，请稍后重试');
          return;
        }
        
        // 转换发布时间为 ISO 字符串格式
        params.published_at = values.published_at.format('YYYY-MM-DD HH:mm:ss');
      } else {
        // 如果未传入发布时间，设置为 null（表示未发布）
        params.published_at = null;
      }
      
      // 移除临时字段
      delete params.course_id;
      delete params.chapter_id;
      
      if (editingExam) {
        await examService.updateExam(editingExam.id, params);
        message.success('更新成功');
      } else {
        await examService.createExam(params);
        message.success('创建成功');
      }
      
      setModalVisible(false);
      form.resetFields();
      loadExams(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || (editingExam ? '更新失败' : '创建失败'));
    }
  };

  const handleManageQuestions = async (examId) => {
    setSelectedExamId(examId);
    // 加载考试详情获取总分
    try {
      const examDetail = await examService.getExamDetail(examId);
      const totalScore = examDetail.data?.total_score || 100;
      setSelectedExamTotalScore(totalScore);
    } catch {
      setSelectedExamTotalScore(100); // 默认值
    }
    // 加载标签列表和题目列表
    await loadTags();
    await loadQuestions();
    await loadExamQuestions(examId);
    setQuestionModalVisible(true);
  };

  const handleAddQuestion = async (questionId, points) => {
    try {
      // 根据后端文档，使用 PATCH /exam/{id} 更新考试的题目列表
      const currentQuestions = examQuestions[selectedExamId] || [];
      
      // 检查题目是否已存在
      if (currentQuestions.some(eq => eq.question_id === questionId)) {
        message.warning('该题目已添加到考试中');
        return;
      }
      
      // 计算当前总分
      const currentTotalPoints = currentQuestions.reduce((sum, eq) => sum + (eq.points || 0), 0);
      const newTotalPoints = currentTotalPoints + (points || 10);
      
      // 验证总分是否超过考试总分
      if (newTotalPoints > selectedExamTotalScore) {
        message.error(`添加失败：题目总分 ${newTotalPoints} 分超过考试总分 ${selectedExamTotalScore} 分（当前已用 ${currentTotalPoints} 分，剩余 ${selectedExamTotalScore - currentTotalPoints} 分）`);
        return;
      }
      
      // 构建新的题目列表
      const newQuestions = [
        ...currentQuestions.map(eq => ({
          question_id: eq.question_id,
          points: eq.points,
          order: eq.order,
        })),
        {
          question_id: questionId,
          points: points || 10,
          order: currentQuestions.length + 1,
        },
      ];
      
      await examService.updateExam(selectedExamId, {
        questions: newQuestions,
      });
      message.success('添加成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      message.error(error.message || '添加失败');
    }
  };

  const handleBatchAddQuestions = async (questionIds, points) => {
    try {
      // 根据后端文档，使用 PATCH /exam/{id} 更新考试的题目列表
      const currentQuestions = examQuestions[selectedExamId] || [];
      const existingQuestionIds = new Set(currentQuestions.map(eq => eq.question_id));
      
      // 过滤掉已存在的题目
      const newQuestionIds = questionIds.filter(id => !existingQuestionIds.has(id));
      
      if (newQuestionIds.length === 0) {
        message.warning('所选题目已全部添加到考试中');
        return;
      }
      
      // 计算当前总分
      const currentTotalPoints = currentQuestions.reduce((sum, eq) => sum + (eq.points || 0), 0);
      const newQuestionsCount = newQuestionIds.length;
      const newTotalPoints = currentTotalPoints + (points || 10) * newQuestionsCount;
      
      // 验证总分是否超过考试总分
      if (newTotalPoints > selectedExamTotalScore) {
        const remainingPoints = selectedExamTotalScore - currentTotalPoints;
        message.error(`批量添加失败：${newQuestionsCount} 道题目总分 ${(points || 10) * newQuestionsCount} 分超过剩余分数 ${remainingPoints} 分（考试总分 ${selectedExamTotalScore} 分，当前已用 ${currentTotalPoints} 分）`);
        return;
      }
      
      // 构建新的题目列表
      const newQuestions = [
        ...currentQuestions.map(eq => ({
          question_id: eq.question_id,
          points: eq.points,
          order: eq.order,
        })),
        ...newQuestionIds.map((questionId, index) => ({
          question_id: questionId,
          points: points || 10,
          order: currentQuestions.length + index + 1,
        })),
      ];
      
      await examService.updateExam(selectedExamId, {
        questions: newQuestions,
      });
      message.success(`成功添加 ${newQuestionIds.length} 道题目`);
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      message.error(error.message || '批量添加失败');
    }
  };

  const handleUpdateQuestionPoints = async (examQuestionId, points) => {
    try {
      // 根据后端文档，使用 PATCH /exam/{id} 更新考试的题目列表
      const currentQuestions = examQuestions[selectedExamId] || [];
      
      // 找到要更新的题目
      const questionToUpdate = currentQuestions.find(eq => eq.id === examQuestionId);
      if (!questionToUpdate) {
        message.error('未找到要更新的题目');
        return;
      }
      
      // 计算更新后的总分
      const currentTotalPoints = currentQuestions.reduce((sum, eq) => sum + (eq.points || 0), 0);
      const oldPoints = questionToUpdate.points || 0;
      const newTotalPoints = currentTotalPoints - oldPoints + (points || 0);
      
      // 验证总分是否超过考试总分
      if (newTotalPoints > selectedExamTotalScore) {
        const remainingPoints = selectedExamTotalScore - (currentTotalPoints - oldPoints);
        message.error(`更新失败：题目总分 ${newTotalPoints} 分超过考试总分 ${selectedExamTotalScore} 分（剩余 ${remainingPoints} 分）`);
        // 恢复原值
        await loadExamQuestions(selectedExamId);
        return;
      }
      
      // 找到要更新的题目并更新分值
      const updatedQuestions = currentQuestions.map(eq => {
        if (eq.id === examQuestionId) {
          return {
            question_id: eq.question_id,
            points: points,
            order: eq.order,
          };
        }
        return {
          question_id: eq.question_id,
          points: eq.points,
          order: eq.order,
        };
      });
      
      await examService.updateExam(selectedExamId, {
        questions: updatedQuestions,
      });
      message.success('更新成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      message.error(error.message || '更新失败');
      // 恢复原值
      await loadExamQuestions(selectedExamId);
    }
  };

  const handleRemoveQuestion = async (examQuestionId) => {
    try {
      // 根据后端文档，使用 PATCH /exam/{id} 更新考试的题目列表
      const currentQuestions = examQuestions[selectedExamId] || [];
      
      // 移除指定的题目
      const updatedQuestions = currentQuestions
        .filter(eq => eq.id !== examQuestionId)
        .map((eq, index) => ({
          question_id: eq.question_id,
          points: eq.points,
          order: index + 1, // 重新排序
        }));
      
      await examService.updateExam(selectedExamId, {
        questions: updatedQuestions,
      });
      message.success('移除成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      message.error(error.message || '移除失败');
    }
  };

  const handleRelatedTypeChange = () => {
    // 清空所有关联选择
    form.setFieldsValue({
      course_id: undefined,
      chapter_id: undefined,
      related_id: undefined
    });
    // 清空章节和课时数据
    setChapters([]);
    setLessons([]);
  };

  const handleRelatedCourseChange = async (courseId) => {
    const relatedType = form.getFieldValue('related_type');
    // 清空之前选择的关联项
    form.setFieldsValue({ related_id: undefined, chapter_id: undefined });
    // 根据关联类型加载数据
    if (relatedType === 'chapter') {
      await loadChapters(courseId);
    } else if (relatedType === 'lesson') {
      await loadChapters(courseId);
      setLessons([]); // 清空课时数据
    }
  };

  const handleRelatedChapterChange = async (chapterId) => {
    if (form.getFieldValue('related_type') === 'lesson') {
      // 清空之前选择的课时
      form.setFieldsValue({ related_id: undefined });
      await loadLessons(chapterId);
    }
  };

  // 筛选条件变化处理
  const handleFilterChange = (key, value) => {
    const newFilters = {
      ...filters,
      [key]: value,
    };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    // 传递新的筛选值给 loadExams，确保使用最新的筛选条件
    loadExams(1, pagination.pageSize, newFilters);
  };

  // 清除筛选
  const handleClearFilters = () => {
    const clearedFilters = {
      title: null,
      related_title: null,
    };
    setFilters(clearedFilters);
    searchForm.resetFields();
    setPagination(prev => ({ ...prev, current: 1 }));
    // 传递清除后的筛选值给 loadExams
    loadExams(1, pagination.pageSize, clearedFilters);
  };

  // 输入框变化处理（将空字符串转为 null）
  const handleInputChange = (key, e) => {
    const value = e.target.value;
    handleFilterChange(key, value || null);
  };

  const getQuestionTypeName = (type) => {
    const typeMap = {
      1: '单选题',
      2: '多选题',
      3: '判断题',
    };
    return typeMap[type] || '未知';
  };

  const getRelatedName = (exam) => {
    if (!exam.relatedType) return '-';
    const typeMap = {
      course: '课程',
      chapter: '章节',
      lesson: '课时',
    };
    const typeName = typeMap[exam.relatedType] || exam.relatedType;
    // 使用 relatedObject.title 或 relatedName
    const name = exam.relatedObject?.title || exam.relatedName || '-';
    return `${typeName}: ${name}`;
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch {
      return dateTimeStr;
    }
  };

  const columns = [
    {
      title: '考试标题',
      dataIndex: 'title',
      key: 'title',
      width: 250,
    },
    {
      title: '关联对象',
      key: 'related',
      width: 200,
      render: (_, record) => getRelatedName(record),
    },
    {
      title: '总分',
      dataIndex: 'totalScore',
      key: 'totalScore',
      width: 80,
    },
    {
      title: '及格分',
      dataIndex: 'passScore',
      key: 'passScore',
      width: 80,
    },
    {
      title: '时长（分钟）',
      dataIndex: 'durationMinutes',
      key: 'durationMinutes',
      width: 120,
      render: (value) => {
        if (value === 0 || value === null || value === undefined) {
          return '不限制';
        }
        return value;
      },
    },
    {
      title: '最大尝试次数',
      dataIndex: 'maxAttempts',
      key: 'maxAttempts',
      width: 120,
      render: (value) => {
        if (value === 0 || value === null || value === undefined) {
          return '不限制';
        }
        return value;
      },
    },
    {
      title: '是否发布',
      key: 'published',
      width: 150,
      render: (_, record) => {
        if (record.publishedAt) {
          return (
            <Space orientation="vertical" size={0}>
              <Tag color="green">已发布</Tag>
              <span style={{ fontSize: '12px', color: '#8c8c8c' }}>
                {formatDateTime(record.publishedAt)}
              </span>
            </Space>
          );
        } else {
          return <Tag color="default">未发布</Tag>;
        }
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'action',
      width: 300,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small" wrap style={{ flexWrap: 'wrap' }}>
          <Button 
            type="link" 
            icon={<EyeOutlined />} 
            onClick={() => handleViewDetail(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            查看详情
          </Button>
          <Button 
            type="link" 
            icon={<SettingOutlined />} 
            onClick={() => handleManageQuestions(record.id)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            管理题目
          </Button>
          <Button 
            type="link" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个考试吗？"
            description="删除考试将同时删除其关联的题目，此操作不可恢复"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button 
              type="link" 
              danger 
              icon={<DeleteOutlined />}
              size="small"
              style={{ padding: '0 4px' }}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="admin-exams">
      <Card>
        <div className="page-header">
          <h2>考试管理</h2>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            创建考试
          </Button>
        </div>

        {/* 筛选区域 */}
        <div className="filter-section" style={{ marginBottom: 16 }}>
          <Form form={searchForm} layout="inline">
            <Space wrap size={[0, 16]}>
              <Form.Item label="考试标题">
                <Input
                  placeholder="搜索考试标题"
                  style={{ width: 200 }}
                  value={filters.title}
                  onChange={(e) => handleInputChange('title', e)}
                  allowClear
                />
              </Form.Item>
              <Form.Item label="关联对象标题">
                <Input
                  placeholder="搜索课程/章节/课时标题"
                  style={{ width: 220 }}
                  value={filters.related_title}
                  onChange={(e) => handleInputChange('related_title', e)}
                  allowClear
                />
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
          dataSource={exams}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          onChange={(newPagination) => {
            setPagination(newPagination);
            loadExams(newPagination.current, newPagination.pageSize);
          }}
        />
      </Card>

      {/* 创建/编辑考试弹窗 */}
      <Modal
        title={editingExam ? '编辑考试' : '创建考试'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="确定"
        cancelText="取消"
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="考试标题"
            name="title"
            rules={[
              { required: true, message: '请输入考试标题' },
              { max: 255, message: '考试标题不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入考试标题" />
          </Form.Item>
          
          <Form.Item
            label="考试描述"
            name="description"
            rules={[
              { max: 1000, message: '考试描述不能超过1000个字符' },
            ]}
          >
            <TextArea placeholder="请输入考试描述" rows={4} />
          </Form.Item>

          <Form.Item
            label="关联类型"
            name="related_type"
            rules={[{ required: true, message: '请选择关联类型' }]}
          >
            <Select onChange={handleRelatedTypeChange}>
              <Option value="course">课程</Option>
              <Option value="chapter">章节</Option>
              <Option value="lesson">课时</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.related_type !== currentValues.related_type
            }
          >
            {({ getFieldValue }) => {
              const relatedType = getFieldValue('related_type');
              if (relatedType === 'course') {
                return (
                  <Form.Item
                    label="关联课程"
                    name="related_id"
                    rules={[{ required: true, message: '请选择关联课程' }]}
                  >
                    <Select placeholder="请选择课程">
                      {courses.map(course => (
                        <Option key={course.id} value={course.id}>
                          {course.title}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                );
              } else if (relatedType === 'chapter') {
                return (
                  <>
                    <Form.Item
                      label="关联课程"
                      name="course_id"
                      rules={[{ required: true, message: '请先选择课程' }]}
                    >
                      <Select 
                        placeholder="请选择课程"
                        onChange={handleRelatedCourseChange}
                      >
                        {courses.map(course => (
                          <Option key={course.id} value={course.id}>
                            {course.title}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      label="关联章节"
                      name="related_id"
                      rules={[{ required: true, message: '请选择关联章节' }]}
                    >
                      <Select placeholder="请选择章节">
                        {chapters.map(chapter => (
                          <Option key={chapter.id} value={chapter.id}>
                            {chapter.title}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </>
                );
              } else if (relatedType === 'lesson') {
                return (
                  <>
                    <Form.Item
                      label="关联课程"
                      name="course_id"
                      rules={[{ required: true, message: '请先选择课程' }]}
                    >
                      <Select 
                        placeholder="请选择课程"
                        onChange={handleRelatedCourseChange}
                      >
                        {courses.map(course => (
                          <Option key={course.id} value={course.id}>
                            {course.title}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      label="关联章节"
                      name="chapter_id"
                      rules={[{ required: true, message: '请先选择章节' }]}
                    >
                      <Select 
                        placeholder="请选择章节"
                        onChange={handleRelatedChapterChange}
                      >
                        {chapters.map(chapter => (
                          <Option key={chapter.id} value={chapter.id}>
                            {chapter.title}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      label="关联课时"
                      name="related_id"
                      rules={[{ required: true, message: '请选择关联课时' }]}
                    >
                      <Select placeholder="请选择课时">
                        {lessons.map(lesson => (
                          <Option key={lesson.id} value={lesson.id}>
                            {lesson.title}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item
            label="总分"
            name="total_score"
            rules={[
              { required: true, message: '请输入总分' },
              { type: 'number', min: 1, message: '总分必须大于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入总分" 
              min={1}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            label="及格分数"
            name="pass_score"
            rules={[
              { required: true, message: '请输入及格分数' },
              { type: 'number', min: 0, message: '及格分数必须大于等于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入及格分数" 
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            label="考试时长（分钟）"
            name="duration_minutes"
            rules={[
              { required: true, message: '请输入考试时长' },
              { type: 'number', min: 0, message: '考试时长必须大于等于0（0表示不限制）' },
            ]}
            tooltip="0表示不限制考试时长"
          >
            <InputNumber 
              placeholder="请输入考试时长（分钟），0表示不限制" 
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            label="最大尝试次数"
            name="max_attempts"
            rules={[
              { required: true, message: '请输入最大尝试次数' },
              { type: 'number', min: 0, message: '最大尝试次数必须大于等于0（0表示不限制）' },
            ]}
            tooltip="0表示不限制尝试次数"
          >
            <InputNumber 
              placeholder="请输入最大尝试次数，0表示不限制" 
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            label="随机题目顺序"
            name="is_question_random"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item
            label="随机选项顺序"
            name="is_option_random"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item
            label="发布时间"
            name="published_at"
            tooltip={editingExam ? "设置发布时间后，考试将对用户可见。null表示未发布，未发布的考试不会在用户端显示。发布时会验证题目分数总和是否等于考试总分。" : "请先保存考试并添加题目后再设置发布时间。发布时会验证题目分数总和是否等于考试总分。"}
          >
            <DatePicker
              showTime
              format="YYYY-MM-DD HH:mm:ss"
              placeholder="选择发布时间（留空表示未发布）"
              style={{ width: '100%' }}
              allowClear
              disabled={!editingExam}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 考试详情弹窗 */}
      <Modal
        title="考试详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setViewingExam(null);
        }}
        footer={null}
        width={800}
      >
        {viewingExam ? (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="考试标题">
              {viewingExam.title}
            </Descriptions.Item>
            <Descriptions.Item label="考试描述">
              {viewingExam.description || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="关联对象">
              {getRelatedName(viewingExam)}
            </Descriptions.Item>
            <Descriptions.Item label="总分">
              {viewingExam.totalScore}
            </Descriptions.Item>
            <Descriptions.Item label="及格分数">
              {viewingExam.passScore}
            </Descriptions.Item>
            <Descriptions.Item label="考试时长">
              {viewingExam.durationMinutes === 0 || viewingExam.durationMinutes === null || viewingExam.durationMinutes === undefined ? '不限制' : `${viewingExam.durationMinutes} 分钟`}
            </Descriptions.Item>
            <Descriptions.Item label="最大尝试次数">
              {viewingExam.maxAttempts === 0 || viewingExam.maxAttempts === null || viewingExam.maxAttempts === undefined ? '不限制' : viewingExam.maxAttempts}
            </Descriptions.Item>
            <Descriptions.Item label="随机题目顺序">
              {viewingExam.isQuestionRandom ? '是' : '否'}
            </Descriptions.Item>
            <Descriptions.Item label="随机选项顺序">
              {viewingExam.isOptionRandom ? '是' : '否'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {formatDateTime(viewingExam.createTime)}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>

      {/* 管理考试题目弹窗 */}
      <Modal
        title="管理考试题目"
        open={questionModalVisible}
        onCancel={() => {
          setQuestionModalVisible(false);
          setSelectedExamId(null);
          questionForm.resetFields();
          // 重置筛选条件
          setQuestionTypeFilter(null);
          setQuestionTagFilter([]);
        }}
        footer={null}
        width={1000}
      >
        {/* 显示总分信息 */}
        {(() => {
          const currentQuestions = examQuestions[selectedExamId] || [];
          const currentTotalPoints = currentQuestions.reduce((sum, eq) => sum + (eq.points || 0), 0);
          const remainingPoints = selectedExamTotalScore - currentTotalPoints;
          return (
            <div style={{ marginBottom: 16, padding: '12px 16px', background: '#f5f5f5', borderRadius: 4 }}>
              <Space>
                <span>考试总分：<strong>{selectedExamTotalScore}</strong> 分</span>
                <span>已用分数：<strong style={{ color: currentTotalPoints > selectedExamTotalScore ? '#ff4d4f' : '#52c41a' }}>{currentTotalPoints}</strong> 分</span>
                <span>剩余分数：<strong style={{ color: remainingPoints < 0 ? '#ff4d4f' : remainingPoints === 0 ? '#faad14' : '#1890ff' }}>{remainingPoints}</strong> 分</span>
                {currentTotalPoints > selectedExamTotalScore && (
                  <Tag color="red">总分已超限</Tag>
                )}
                {currentTotalPoints === selectedExamTotalScore && (
                  <Tag color="orange">总分已满</Tag>
                )}
              </Space>
            </div>
          );
        })()}
        <Tabs
          defaultActiveKey="questions"
          items={[
            {
              key: "added",
              label: "已添加的题目",
              children: examQuestions[selectedExamId]?.length > 0 ? (
                <Table
                  dataSource={examQuestions[selectedExamId]}
                  rowKey="id"
                  columns={[
                    {
                      title: '题目内容',
                      key: 'question',
                      render: (_, record) => {
                        // 如果返回的数据中包含题目详情，直接使用
                        if (record.question && record.question.content) {
                          return (
                            <div>
                              <div>{record.question.content}</div>
                              <Tag>{getQuestionTypeName(record.question.type)}</Tag>
                            </div>
                          );
                        }

                        // 否则从题目列表中查找
                        const question = questions.find(q => q.id === record.question_id);
                        return question ? (
                          <div>
                            <div>{question.content}</div>
                            <Tag>{getQuestionTypeName(question.type)}</Tag>
                          </div>
                        ) : (record.question_id || '未知题目');
                      },
                    },
                    {
                      title: '分值',
                      dataIndex: 'points',
                      key: 'points',
                      width: 120,
                      render: (points, record) => (
                        <InputNumber
                          value={points}
                          min={0}
                          onChange={(value) => handleUpdateQuestionPoints(record.id, value)}
                          style={{ width: '100%' }}
                        />
                      ),
                    },
                    {
                      title: '操作',
                      key: 'action',
                      width: 100,
                      render: (_, record) => (
                        <Popconfirm
                          title="确定要移除这个题目吗？"
                          onConfirm={() => handleRemoveQuestion(record.id)}
                          okText="确定"
                          cancelText="取消"
                        >
                          <Button type="link" danger size="small">
                            移除
                          </Button>
                        </Popconfirm>
                      ),
                    },
                  ]}
                  pagination={false}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                  暂无题目，请从题库中选择题目添加
                </div>
              ),
            },
            {
              key: "select",
              label: "从题库选择",
              children: (
                <>
                  {/* 筛选区域 */}
                  <div className="filter-section" style={{ marginBottom: 16 }}>
                    <Space wrap size={[0, 16]}>
                      <Space>
                        <span style={{ fontWeight: 500 }}>题型筛选：</span>
                        <Select
                          placeholder="全部题型"
                          allowClear
                          style={{ width: 150 }}
                          value={questionTypeFilter}
                          onChange={handleQuestionTypeFilter}
                        >
                          <Option value={1}>单选题</Option>
                          <Option value={2}>多选题</Option>
                          <Option value={3}>判断题</Option>
                        </Select>
                      </Space>
                      <Space>
                        <span style={{ fontWeight: 500 }}>标签筛选：</span>
                        <Select
                          mode="multiple"
                          placeholder="请选择标签（可多选）"
                          allowClear
                          showSearch
                          style={{ width: 300 }}
                          value={questionTagFilter}
                          onChange={handleQuestionTagFilter}
                          loading={tagLoading}
                          filterOption={(input, option) => {
                            const children = option?.children ?? option?.label ?? '';
                            return String(children).toLowerCase().includes(input.toLowerCase());
                          }}
                          maxTagCount="responsive"
                          notFoundContent={tagLoading ? <Spin size="small" /> : '暂无标签'}
                        >
                          {tags.map(tag => (
                            <Option key={tag.id} value={tag.id} label={tag.name}>
                              {tag.name}
                            </Option>
                          ))}
                        </Select>
                      </Space>
                      {(questionTypeFilter || (questionTagFilter && questionTagFilter.length > 0)) && (
                        <Button
                          size="small"
                          onClick={handleClearQuestionFilters}
                        >
                          清除筛选
                        </Button>
                      )}
                      {(questionTypeFilter || (questionTagFilter && questionTagFilter.length > 0)) && (
                        <Space size={[0, 8]} wrap>
                          {questionTypeFilter && (
                            <Tag
                              closable
                              onClose={() => handleQuestionTypeFilter(null)}
                              color="blue"
                            >
                              题型: {questionTypeFilter === 1 ? '单选题' : questionTypeFilter === 2 ? '多选题' : '判断题'}
                            </Tag>
                          )}
                          {questionTagFilter && questionTagFilter.length > 0 && questionTagFilter.map(tagId => {
                            const tag = tags.find(t => t.id === tagId);
                            return tag ? (
                              <Tag
                                key={tagId}
                                closable
                                onClose={() => {
                                  const newTags = questionTagFilter.filter(id => id !== tagId);
                                  handleQuestionTagFilter(newTags);
                                }}
                                color="green"
                              >
                                标签: {tag.name}
                              </Tag>
                            ) : null;
                          })}
                        </Space>
                      )}
                    </Space>
                  </div>

                  <Spin spinning={questionLoading}>
                    <Table
                      dataSource={questions}
                      rowKey="id"
                      rowSelection={{
                        type: 'checkbox',
                        onChange: (selectedRowKeys) => {
                          questionForm.setFieldsValue({ selected_questions: selectedRowKeys });
                        },
                      }}
                      columns={[
                        {
                          title: '题目类型',
                          dataIndex: 'type',
                          key: 'type',
                          width: 100,
                          render: (type) => {
                            const colorMap = {
                              1: 'blue',
                              2: 'green',
                              3: 'orange',
                            };
                            return (
                              <Tag color={colorMap[type] || 'default'}>
                                {getQuestionTypeName(type)}
                              </Tag>
                            );
                          },
                        },
                        {
                          title: '题目内容',
                          dataIndex: 'content',
                          key: 'content',
                          ellipsis: true,
                        },
                        {
                          title: '标签',
                          key: 'tags',
                          width: 200,
                          render: (_, record) => {
                            let tagNames = [];
                            if (record.tags && Array.isArray(record.tags)) {
                              tagNames = record.tags.map(tag => tag.name).filter(Boolean);
                            } else if (record.tag_ids && Array.isArray(record.tag_ids)) {
                              tagNames = record.tag_ids.map(tagId => {
                                const tag = tags.find(t => t.id === tagId);
                                return tag ? tag.name : null;
                              }).filter(Boolean);
                            }

                            if (tagNames.length > 0) {
                              return (
                                <Space size={[0, 8]} wrap>
                                  {tagNames.map((name, index) => (
                                    <Tag key={index} color="blue">{name}</Tag>
                                  ))}
                                </Space>
                              );
                            }
                            return <span style={{ color: '#999' }}>无标签</span>;
                          },
                        },
                        {
                          title: '操作',
                          key: 'action',
                          width: 150,
                          render: (_, record) => (
                            <Space>
                              <Button
                                type="link"
                                size="small"
                                onClick={() => {
                                  setPendingQuestionId(record.id);
                                  setPendingQuestionIds([]);
                                  pointsForm.setFieldsValue({ points: 10 });
                                  setPointsModalVisible(true);
                                }}
                              >
                                添加
                              </Button>
                            </Space>
                          ),
                        },
                      ]}
                      pagination={{
                        pageSize: 10,
                        showTotal: (total) => `共 ${total} 条`,
                      }}
                    />
                    <div style={{ marginTop: 16 }}>
                      <Form form={questionForm} layout="inline">
                        <Form.Item name="selected_questions" label="已选择题目">
                          <Input disabled />
                        </Form.Item>
                        <Form.Item>
                          <Button
                            type="primary"
                            onClick={() => {
                              const selected = questionForm.getFieldValue('selected_questions') || [];
                              if (selected.length === 0) {
                                message.warning('请先选择题目');
                                return;
                              }
                              setPendingQuestionId(null);
                              setPendingQuestionIds(selected);
                              pointsForm.setFieldsValue({ points: 10 });
                              setPointsModalVisible(true);
                            }}
                          >
                            批量添加
                          </Button>
                        </Form.Item>
                      </Form>
                    </div>
                  </Spin>
                </>
              ),
            },
          ]}
        />
      </Modal>

      {/* 分值输入弹窗 */}
      <Modal
        title={pendingQuestionIds.length > 0 ? '批量添加题目' : '添加题目'}
        open={pointsModalVisible}
        onOk={() => {
          pointsForm.validateFields().then(values => {
            const points = values.points || 10;
            if (pendingQuestionIds.length > 0) {
              // 批量添加
              handleBatchAddQuestions(pendingQuestionIds, points);
            } else if (pendingQuestionId) {
              // 单个添加
              handleAddQuestion(pendingQuestionId, points);
            }
            setPointsModalVisible(false);
            pointsForm.resetFields();
            setPendingQuestionId(null);
            setPendingQuestionIds([]);
          }).catch(() => {
            // 表单验证失败
          });
        }}
        onCancel={() => {
          setPointsModalVisible(false);
          pointsForm.resetFields();
          setPendingQuestionId(null);
          setPendingQuestionIds([]);
        }}
        okText="确定"
        cancelText="取消"
      >
        <Form form={pointsForm} layout="vertical">
          {(() => {
            const currentQuestions = examQuestions[selectedExamId] || [];
            const currentTotalPoints = currentQuestions.reduce((sum, eq) => sum + (eq.points || 0), 0);
            const remainingPoints = selectedExamTotalScore - currentTotalPoints;
            const questionCount = pendingQuestionIds.length > 0 ? pendingQuestionIds.length : 1;
            
            return (
              <>
                <Form.Item
                  label={pendingQuestionIds.length > 0 ? `为 ${pendingQuestionIds.length} 道题目设置分值` : '设置分值'}
                  name="points"
                  rules={[
                    { required: true, message: '请输入分值' },
                    { type: 'number', min: 0, message: '分值不能小于0' },
                    {
                      validator: (_, value) => {
                        if (value === undefined || value === null) {
                          return Promise.resolve();
                        }
                        const newTotalPoints = currentTotalPoints + value * questionCount;
                        if (newTotalPoints > selectedExamTotalScore) {
                          return Promise.reject(new Error(`总分将超过考试总分 ${selectedExamTotalScore} 分（当前已用 ${currentTotalPoints} 分，剩余 ${remainingPoints} 分）`));
                        }
                        return Promise.resolve();
                      },
                    },
                  ]}
                  initialValue={10}
                >
                  <InputNumber
                    min={0}
                    max={remainingPoints > 0 ? Math.floor(remainingPoints / questionCount) : 0}
                    style={{ width: '100%' }}
                    placeholder="请输入分值（默认10分）"
                  />
                </Form.Item>
                <div style={{ marginTop: -16, marginBottom: 8, fontSize: 12, color: '#999' }}>
                  {remainingPoints > 0 ? (
                    <span>剩余分数：<strong style={{ color: '#1890ff' }}>{remainingPoints}</strong> 分，最多可设置 <strong>{Math.floor(remainingPoints / questionCount)}</strong> 分/题</span>
                  ) : (
                    <span style={{ color: '#ff4d4f' }}>剩余分数不足，无法添加更多题目</span>
                  )}
                </div>
              </>
            );
          })()}
        </Form>
      </Modal>
    </div>
  );
}

export default Exams;
