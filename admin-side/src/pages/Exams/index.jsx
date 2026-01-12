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
} from 'antd';
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined,
  EyeOutlined,
  SettingOutlined,
} from '@ant-design/icons';

import './index.less';
import { examService } from '../../services/exam';
import { examQuestionService } from '../../services/examQuestion';
import { questionService } from '../../services/question';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';

const { Option } = Select;
const { TextArea } = Input;
const { TabPane } = Tabs;

function Exams() {
  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [examQuestions, setExamQuestions] = useState({}); // { examId: [examQuestions] }
  
  const [loading, setLoading] = useState(false);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [questionModalVisible, setQuestionModalVisible] = useState(false);
  
  const [editingExam, setEditingExam] = useState(null);
  const [viewingExam, setViewingExam] = useState(null);
  const [selectedExamId, setSelectedExamId] = useState(null);
  
  const [form] = Form.useForm();
  const [questionForm] = Form.useForm();
  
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
      console.error('加载课程列表失败:', error);
      message.error(error.message || '加载课程列表失败');
      setCourses([]);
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
    } catch (error) {
      console.error('加载章节列表失败:', error);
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
    } catch (error) {
      console.error('加载课时列表失败:', error);
      setLessons([]);
    }
  };

  const loadQuestions = async () => {
    setQuestionLoading(true);
    try {
      const response = await questionService.getQuestionList({
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setQuestions(responseData);
    } catch (error) {
      console.error('加载题目列表失败:', error);
      message.error(error.message || '加载题目列表失败');
      setQuestions([]);
    } finally {
      setQuestionLoading(false);
    }
  };

  const loadExamQuestions = async (examId) => {
    try {
      const response = await examQuestionService.getExamQuestionList({
        exam_id: examId,
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setExamQuestions(prev => ({
        ...prev,
        [examId]: responseData,
      }));
    } catch (error) {
      console.error('加载考试题目列表失败:', error);
      setExamQuestions(prev => ({
        ...prev,
        [examId]: [],
      }));
    }
  };

  const loadExams = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const response = await examService.getExamList({
        page,
        page_size: pageSize,
        sort: '-created_at',
      });
      
      let responseData = [];
      let total = 0;
      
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
      
      // 先映射基本数据
      const examsData = responseData.map(exam => ({
        id: exam.id,
        title: exam.title,
        description: exam.description || '-',
        totalScore: exam.total_score || 100,
        passScore: exam.pass_score || 60,
        durationMinutes: exam.duration_minutes || 60,
        maxAttempts: exam.max_attempts || 1,
        isQuestionRandom: exam.is_question_random || false,
        isOptionRandom: exam.is_option_random || false,
        relatedType: exam.related_type,
        relatedId: exam.related_id,
        relatedName: null, // 将在下面填充
        createTime: exam.created_at || exam.create_time || '-',
      }));

      // 为每个考试获取关联对象的名称
      const examsDataWithNames = await Promise.all(examsData.map(async (exam) => {
        if (exam.relatedType && exam.relatedId) {
          try {
            let name = null;
            if (exam.relatedType === 'course') {
              const courseResponse = await courseService.getCourseDetail(exam.relatedId);
              name = courseResponse.data?.title || exam.relatedId;
            } else if (exam.relatedType === 'chapter') {
              const chapterResponse = await chapterService.getChapterDetail(exam.relatedId);
              name = chapterResponse.data?.title || exam.relatedId;
            } else if (exam.relatedType === 'lesson') {
              const lessonResponse = await lessonService.getLessonDetail(exam.relatedId);
              name = lessonResponse.data?.title || exam.relatedId;
            }
            return { ...exam, relatedName: name };
          } catch (error) {
            // 如果获取失败，使用ID作为后备
            return { ...exam, relatedName: exam.relatedId };
          }
        }
        return exam;
      }));

      setExams(examsDataWithNames);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载考试列表失败:', error);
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
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingExam(record);
    form.setFieldsValue({
      title: record.title,
      description: record.description,
      total_score: record.totalScore,
      pass_score: record.passScore,
      duration_minutes: record.durationMinutes,
      max_attempts: record.maxAttempts,
      is_question_random: record.isQuestionRandom,
      is_option_random: record.isOptionRandom,
      related_type: record.relatedType,
      related_id: record.relatedId,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await examService.deleteExam(id);
      message.success('删除成功');
      loadExams(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('删除考试失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleViewDetail = async (record) => {
    setViewingExam(record);
    setDetailModalVisible(true);
    
    try {
      const examDetail = await examService.getExamDetail(record.id);
      const examData = {
        ...record,
        ...examDetail.data,
        relatedType: examDetail.data?.related_type || record.relatedType,
        relatedId: examDetail.data?.related_id || record.relatedId,
      };
      
      // 如果还没有名称，获取关联对象的名称
      if (examData.relatedType && examData.relatedId && !examData.relatedName) {
        try {
          let name = null;
          if (examData.relatedType === 'course') {
            const courseResponse = await courseService.getCourseDetail(examData.relatedId);
            name = courseResponse.data?.title || examData.relatedId;
          } else if (examData.relatedType === 'chapter') {
            const chapterResponse = await chapterService.getChapterDetail(examData.relatedId);
            name = chapterResponse.data?.title || examData.relatedId;
          } else if (examData.relatedType === 'lesson') {
            const lessonResponse = await lessonService.getLessonDetail(examData.relatedId);
            name = lessonResponse.data?.title || examData.relatedId;
          }
          examData.relatedName = name;
        } catch (error) {
          examData.relatedName = examData.relatedId;
        }
      }
      
      setViewingExam(examData);
      await loadExamQuestions(record.id);
    } catch (error) {
      console.error('加载考试详情失败:', error);
      message.error('加载考试详情失败');
      setViewingExam(record);
      await loadExamQuestions(record.id);
    }
  };

  const handleSubmit = async (values) => {
    try {
      // 清理临时字段，只保留 related_id
      const params = {
        title: values.title,
        description: values.description,
        total_score: values.total_score || 100,
        pass_score: values.pass_score || 60,
        duration_minutes: values.duration_minutes || 60,
        max_attempts: values.max_attempts || 1,
        is_question_random: values.is_question_random || false,
        is_option_random: values.is_option_random || false,
        related_type: values.related_type,
        related_id: values.related_id, // 最终关联的ID
      };
      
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
      console.error('操作失败:', error);
      message.error(error.message || (editingExam ? '更新失败' : '创建失败'));
    }
  };

  const handleManageQuestions = async (examId) => {
    setSelectedExamId(examId);
    await loadQuestions();
    await loadExamQuestions(examId);
    setQuestionModalVisible(true);
  };

  const handleAddQuestion = async (questionId, points) => {
    try {
      await examQuestionService.addExamQuestion({
        exam_id: selectedExamId,
        question_id: questionId,
        points: points || 10,
        order: (examQuestions[selectedExamId]?.length || 0) + 1,
      });
      message.success('添加成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      console.error('添加题目失败:', error);
      message.error(error.message || '添加失败');
    }
  };

  const handleBatchAddQuestions = async (questionIds, points) => {
    try {
      // 根据API文档，批量添加需要使用 questions 数组
      const questions = questionIds.map((questionId, index) => ({
        question_id: questionId,
        points: points || 10,
        order: index + 1,
      }));
      
      await examQuestionService.batchAddExamQuestion({
        exam_id: selectedExamId,
        questions,
      });
      message.success('批量添加成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      console.error('批量添加题目失败:', error);
      message.error(error.message || '批量添加失败');
    }
  };

  const handleUpdateQuestionPoints = async (examQuestionId, points) => {
    try {
      await examQuestionService.updateExamQuestion(examQuestionId, {
        points,
      });
      message.success('更新成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      console.error('更新题目分值失败:', error);
      message.error(error.message || '更新失败');
    }
  };

  const handleRemoveQuestion = async (examQuestionId) => {
    try {
      await examQuestionService.removeExamQuestion(examQuestionId);
      message.success('移除成功');
      await loadExamQuestions(selectedExamId);
    } catch (error) {
      console.error('移除题目失败:', error);
      message.error(error.message || '移除失败');
    }
  };

  const handleRelatedTypeChange = (relatedType) => {
    form.setFieldsValue({ related_id: undefined });
    if (relatedType === 'chapter') {
      setChapters([]);
    } else if (relatedType === 'lesson') {
      setLessons([]);
    }
  };

  const handleRelatedCourseChange = async (courseId) => {
    if (form.getFieldValue('related_type') === 'chapter') {
      await loadChapters(courseId);
    }
  };

  const handleRelatedChapterChange = async (chapterId) => {
    if (form.getFieldValue('related_type') === 'lesson') {
      await loadLessons(chapterId);
    }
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
    if (!exam.relatedType || !exam.relatedId) return '-';
    const typeMap = {
      course: '课程',
      chapter: '章节',
      lesson: '课时',
    };
    // 如果有名称，显示名称；否则显示ID
    const name = exam.relatedName || exam.relatedId;
    return `${typeMap[exam.relatedType]}: ${name}`;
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
    },
    {
      title: '最大尝试次数',
      dataIndex: 'maxAttempts',
      key: 'maxAttempts',
      width: 120,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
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
              { type: 'number', min: 1, message: '考试时长必须大于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入考试时长（分钟）" 
              min={1}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item
            label="最大尝试次数"
            name="max_attempts"
            rules={[
              { required: true, message: '请输入最大尝试次数' },
              { type: 'number', min: 1, message: '最大尝试次数必须大于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入最大尝试次数" 
              min={1}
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
              {viewingExam.durationMinutes} 分钟
            </Descriptions.Item>
            <Descriptions.Item label="最大尝试次数">
              {viewingExam.maxAttempts}
            </Descriptions.Item>
            <Descriptions.Item label="随机题目顺序">
              {viewingExam.isQuestionRandom ? '是' : '否'}
            </Descriptions.Item>
            <Descriptions.Item label="随机选项顺序">
              {viewingExam.isOptionRandom ? '是' : '否'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {viewingExam.createTime}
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
        }}
        footer={null}
        width={1000}
      >
        <Tabs defaultActiveKey="questions">
          <TabPane tab="已添加的题目" key="added">
            {examQuestions[selectedExamId]?.length > 0 ? (
              <Table
                dataSource={examQuestions[selectedExamId]}
                rowKey="id"
                columns={[
                  {
                    title: '题目内容',
                    key: 'question',
                    render: (_, record) => {
                      const question = questions.find(q => q.id === record.question_id);
                      return question ? (
                        <div>
                          <div>{question.content}</div>
                          <Tag>{getQuestionTypeName(question.type)}</Tag>
                        </div>
                      ) : record.question_id;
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
            )}
          </TabPane>
          <TabPane tab="从题库选择" key="select">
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
                    render: (type) => <Tag>{getQuestionTypeName(type)}</Tag>,
                  },
                  {
                    title: '题目内容',
                    dataIndex: 'content',
                    key: 'content',
                    ellipsis: true,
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
                            const points = prompt('请输入分值（默认10分）:', '10');
                            if (points) {
                              handleAddQuestion(record.id, parseInt(points) || 10);
                            }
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
                        const points = prompt('请输入分值（默认10分）:', '10');
                        if (points) {
                          handleBatchAddQuestions(selected, parseInt(points) || 10);
                        }
                      }}
                    >
                      批量添加
                    </Button>
                  </Form.Item>
                </Form>
              </div>
            </Spin>
          </TabPane>
        </Tabs>
      </Modal>
    </div>
  );
}

export default Exams;
