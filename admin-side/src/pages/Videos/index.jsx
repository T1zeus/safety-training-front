import { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select,
  InputNumber,
  message, 
  Space, 
  Popconfirm,
  Spin,
  Tag,
  Card,
  Descriptions,
  Tabs,
  Collapse,
  Tree,
  Upload,
  Progress,
} from 'antd';
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined, 
  EyeOutlined,
  FolderOutlined,
  FileOutlined,
  PlayCircleOutlined,
  InboxOutlined,
} from '@ant-design/icons';

import './index.less';
import { courseService } from '../../services/course';
import { categoryService } from '../../services/category';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';

const { Option } = Select;
const { TextArea } = Input;
const { TabPane } = Tabs;
const { Panel } = Collapse;
const { Dragger } = Upload;

function Courses() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [viewingCourse, setViewingCourse] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState({}); // { chapterId: [lessons] }
  const [resources, setResources] = useState({}); // { lessonId: [resources] }
  
  // 章节管理
  const [chapterModalVisible, setChapterModalVisible] = useState(false);
  const [editingChapter, setEditingChapter] = useState(null);
  const [chapterForm] = Form.useForm();
  
  // 课时管理
  const [lessonModalVisible, setLessonModalVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [selectedChapterId, setSelectedChapterId] = useState(null);
  const [lessonForm] = Form.useForm();
  
  // 资源管理
  const [resourceModalVisible, setResourceModalVisible] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [resourceForm] = Form.useForm();
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoFile, setVideoFile] = useState(null);
  
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [selectedCategory, setSelectedCategory] = useState(null);

  useEffect(() => {
    loadCategories();
    loadCourses(pagination.current, pagination.pageSize);
  }, []);

  const loadCategories = async () => {
    setCategoryLoading(true);
    try {
      const response = await categoryService.getCategoryList({
        all: true,
        sort: 'order',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      const categoriesData = responseData.map(cat => ({
        id: cat.id || cat.name,
        name: cat.name,
        order: cat.order || 0,
      }));

      setCategories(categoriesData);
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      setCategories([]);
    } finally {
      setCategoryLoading(false);
    }
  };

  const loadCourses = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      if (selectedCategory) {
        params.category_id = selectedCategory;
      }

      const response = await courseService.getCourseList(params);
      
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
      
      const coursesData = responseData.map(course => ({
        id: course.id,
        title: course.title,
        description: course.description || '-',
        coverImage: course.cover_image || course.cover_id, // 兼容后端可能返回的字段名
        coverId: course.cover_id || course.cover_image, // 保存资源ID
        categoryIds: course.category_ids || [],
        createTime: course.created_at || course.create_time || '-',
      }));

      setCourses(coursesData);
      setPagination({
        current: page,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载课程列表失败:', error);
      message.error(error.message || '加载课程列表失败');
      setCourses([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const loadChapters = async (courseId) => {
    try {
      const response = await chapterService.getChapterList({
        course_id: courseId,
        all: true,
        sort: 'order',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setChapters(responseData);
      
      // 加载每个章节的课时
      for (const chapter of responseData) {
        await loadLessons(chapter.id);
      }
    } catch (error) {
      console.error('加载章节列表失败:', error);
      message.error(error.message || '加载章节列表失败');
      setChapters([]);
    }
  };

  const loadLessons = async (chapterId) => {
    try {
      const response = await lessonService.getLessonList({
        chapter_id: chapterId,
        all: true,
        sort: 'order',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setLessons(prev => ({
        ...prev,
        [chapterId]: responseData,
      }));
      
      // 加载每个课时的资源
      for (const lesson of responseData) {
        await loadResources(lesson.id);
      }
    } catch (error) {
      console.error('加载课时列表失败:', error);
      message.error(error.message || '加载课时列表失败');
      setLessons(prev => ({
        ...prev,
        [chapterId]: [],
      }));
    }
  };

  const loadResources = async (lessonId) => {
    try {
      const response = await resourceService.getResourceList({
        related_type: 'lesson', // 关联类型：课时
        related_id: lessonId, // 关联ID：课时ID
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setResources(prev => ({
        ...prev,
        [lessonId]: responseData,
      }));
    } catch (error) {
      console.error('加载资源列表失败:', error);
      message.error(error.message || '加载资源列表失败');
      setResources(prev => ({
        ...prev,
        [lessonId]: [],
      }));
    }
  };

  const handleAdd = () => {
    setEditingCourse(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingCourse(record);
    form.setFieldsValue({
      title: record.title,
      description: record.description,
      cover_image: record.coverId || record.coverImage, // 优先使用资源ID
      category_ids: record.categoryIds,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await courseService.deleteCourse(id);
      message.success('删除成功');
      loadCourses(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('删除课程失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleViewDetail = async (record) => {
    setViewingCourse(record);
    setDetailModalVisible(true);
    setDetailLoading(true);
    
    try {
      // 加载课程详情
      const courseDetail = await courseService.getCourseDetail(record.id);
      // 加载章节列表
      await loadChapters(record.id);
      
      setViewingCourse({
        ...record,
        ...courseDetail.data,
      });
    } catch (error) {
      console.error('加载课程详情失败:', error);
      message.error('加载课程详情失败');
      setViewingCourse(record);
      // 即使失败也尝试加载章节
      await loadChapters(record.id);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSubmit = async (values) => {
    try {
      if (editingCourse) {
        const updateParams = {
          title: values.title,
          description: values.description,
          ...(values.cover_image && { cover_id: values.cover_image }),
          category_ids: values.category_ids || [],
        };
        
        await courseService.updateCourse(editingCourse.id, updateParams);
        message.success('更新成功');
        setModalVisible(false);
        form.resetFields();
        loadCourses(pagination.current, pagination.pageSize);
      } else {
        const createParams = {
          title: values.title,
          description: values.description,
          ...(values.cover_image && { cover_id: values.cover_image }),
          category_ids: values.category_ids || [],
        };
        
        await courseService.createCourse(createParams);
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        loadCourses(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingCourse ? '更新失败' : '创建失败'));
    }
  };

  // 章节管理
  const handleAddChapter = () => {
    if (!viewingCourse) return;
    setEditingChapter(null);
    setSelectedChapterId(null);
    chapterForm.resetFields();
    chapterForm.setFieldsValue({
      course_id: viewingCourse.id,
      order: 0,
    });
    setChapterModalVisible(true);
  };

  const handleEditChapter = (chapter) => {
    setEditingChapter(chapter);
    chapterForm.setFieldsValue({
      title: chapter.title,
      description: chapter.description,
      order: chapter.order || 0,
    });
    setChapterModalVisible(true);
  };

  const handleDeleteChapter = async (chapterId) => {
    try {
      await chapterService.deleteChapter(chapterId);
      message.success('删除成功');
      await loadChapters(viewingCourse.id);
    } catch (error) {
      console.error('删除章节失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleChapterSubmit = async (values) => {
    try {
      if (editingChapter) {
        await chapterService.updateChapter(editingChapter.id, values);
        message.success('更新成功');
        setChapterModalVisible(false);
        chapterForm.resetFields();
        await loadChapters(viewingCourse.id);
      } else {
        await chapterService.createChapter({
          course_id: viewingCourse.id,
          ...values,
        });
        message.success('创建成功');
        setChapterModalVisible(false);
        chapterForm.resetFields();
        await loadChapters(viewingCourse.id);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingChapter ? '更新失败' : '创建失败'));
    }
  };

  // 课时管理
  const handleAddLesson = (chapterId) => {
    setSelectedChapterId(chapterId);
    setEditingLesson(null);
    lessonForm.resetFields();
    lessonForm.setFieldsValue({
      chapter_id: chapterId,
      order: 0,
    });
    setLessonModalVisible(true);
  };

  const handleEditLesson = (lesson) => {
    setEditingLesson(lesson);
    setSelectedChapterId(lesson.chapter_id);
    lessonForm.setFieldsValue({
      title: lesson.title,
      description: lesson.description,
      order: lesson.order || 0,
    });
    setLessonModalVisible(true);
  };

  const handleDeleteLesson = async (lessonId, chapterId) => {
    try {
      await lessonService.deleteLesson(lessonId);
      message.success('删除成功');
      await loadLessons(chapterId);
    } catch (error) {
      console.error('删除课时失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleLessonSubmit = async (values) => {
    try {
      if (editingLesson) {
        await lessonService.updateLesson(editingLesson.id, values);
        message.success('更新成功');
        setLessonModalVisible(false);
        lessonForm.resetFields();
        await loadLessons(selectedChapterId);
      } else {
        await lessonService.createLesson({
          chapter_id: selectedChapterId,
          ...values,
        });
        message.success('创建成功');
        setLessonModalVisible(false);
        lessonForm.resetFields();
        await loadLessons(selectedChapterId);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingLesson ? '更新失败' : '创建失败'));
    }
  };

  // 资源管理
  const handleAddResource = (lessonId) => {
    setSelectedLessonId(lessonId);
    setEditingResource(null);
    setVideoFile(null);
    setUploadProgress(0);
    resourceForm.resetFields();
    resourceForm.setFieldsValue({
      lesson_id: lessonId,
      type: 1, // 视频类型
      source: 'vod', // 阿里云VOD
    });
    setResourceModalVisible(true);
  };

  const handleEditResource = (resource) => {
    setEditingResource(resource);
    setSelectedLessonId(resource.lesson_id);
    setVideoFile(null);
    setUploadProgress(0);
    resourceForm.setFieldsValue({
      title: resource.title,
      description: resource.description,
    });
    setResourceModalVisible(true);
  };

  const handleDeleteResource = async (resourceId, lessonId) => {
    try {
      await resourceService.deleteResource(resourceId);
      message.success('删除成功');
      await loadResources(lessonId);
    } catch (error) {
      console.error('删除资源失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleResourceSubmit = async (values) => {
    try {
      if (editingResource) {
        await resourceService.updateResource(editingResource.id, {
          title: values.title,
          description: values.description,
        });
        message.success('更新成功');
        setResourceModalVisible(false);
        resourceForm.resetFields();
        await loadResources(selectedLessonId);
      } else {
        // 创建资源，获取上传凭证
        const createParams = {
          related_type: 'lesson', // 关联类型：课时
          related_id: selectedLessonId, // 关联ID：课时ID
          title: values.title,
          description: values.description,
          type: 1, // 视频类型：1=视频, 2=图片
          source: 'vod', // 阿里云VOD
          ...(values.file_name && { file_name: values.file_name }),
        };
        
        const response = await resourceService.createResource(createParams);
        
        if (response.data) {
          // 如果创建成功，保存 source_id 以便后续刷新上传凭证
          const sourceId = response.data.source_id;
          
          if (response.data.upload_address && videoFile) {
            // 如果有上传凭证和视频文件，提示用户使用阿里云VOD SDK上传
            message.info('资源已创建，请使用返回的上传凭证上传视频到阿里云VOD');
            console.log('上传凭证:', response.data);
            
            // 如果上传凭证过期，可以使用以下方法刷新：
            // try {
            //   const refreshResponse = await resourceService.refreshUploadCredential(sourceId);
            //   console.log('刷新后的上传凭证:', refreshResponse.data);
            // } catch (error) {
            //   console.error('刷新上传凭证失败:', error);
            //   message.error('刷新上传凭证失败');
            // }
          }
        }
        
        message.success('创建成功');
        setResourceModalVisible(false);
        resourceForm.resetFields();
        setVideoFile(null);
        await loadResources(selectedLessonId);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingResource ? '更新失败' : '创建失败'));
    }
  };

  const handleVideoUpload = (file) => {
    setVideoFile(file);
    // 这里可以添加文件大小、类型验证
    return false; // 阻止自动上传
  };

  const handleTableChange = (newPagination) => {
    setPagination(newPagination);
    loadCourses(newPagination.current, newPagination.pageSize);
  };

  const handleCategoryFilter = (categoryId) => {
    setSelectedCategory(categoryId);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadCourses(1, pagination.pageSize);
  };

  const getCategoryNames = (categoryIds) => {
    if (!categoryIds || categoryIds.length === 0) return '-';
    return categoryIds.map(id => {
      const category = categories.find(c => c.id === id);
      return category ? category.name : id;
    }).join(', ');
  };

  const columns = [
    {
      title: '课程标题',
      dataIndex: 'title',
      key: 'title',
      width: 250,
    },
    {
      title: '分类',
      dataIndex: 'categoryIds',
      key: 'categoryIds',
      width: 200,
      render: (categoryIds) => {
        if (!categoryIds || categoryIds.length === 0) return '-';
        return (
          <Space wrap>
            {categoryIds.map(id => {
              const category = categories.find(c => c.id === id);
              return category ? (
                <Tag key={id}>{category.name}</Tag>
              ) : null;
            })}
          </Space>
        );
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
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
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个课程吗？"
            description="删除课程将同时删除其下的章节、课时和资源，此操作不可恢复"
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
    <div className="admin-courses">
      <Card>
        <div className="page-header">
          <h2>课程管理</h2>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            创建课程
          </Button>
        </div>

        <div className="filter-section" style={{ marginBottom: 16 }}>
          <Space>
            <span>分类筛选：</span>
            <Select
              placeholder="全部分类"
              allowClear
              style={{ width: 200 }}
              value={selectedCategory}
              onChange={handleCategoryFilter}
              loading={categoryLoading}
            >
              {categories.map(cat => (
                <Option key={cat.id} value={cat.id}>
                  {cat.name}
                </Option>
              ))}
            </Select>
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={courses}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          onChange={handleTableChange}
        />
      </Card>

      {/* 创建/编辑课程弹窗 */}
      <Modal
        title={editingCourse ? '编辑课程' : '创建课程'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="确定"
        cancelText="取消"
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="课程标题"
            name="title"
            rules={[
              { required: true, message: '请输入课程标题' },
              { max: 255, message: '课程标题不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入课程标题" />
          </Form.Item>
          <Form.Item
            label="课程描述"
            name="description"
            rules={[
              { max: 1000, message: '课程描述不能超过1000个字符' },
            ]}
          >
            <TextArea 
              placeholder="请输入课程描述" 
              rows={4}
            />
          </Form.Item>
          <Form.Item
            label="封面图片URL"
            name="cover_image"
            rules={[
              { max: 255, message: '封面图片URL不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入封面图片URL" />
          </Form.Item>
          <Form.Item
            label="关联分类"
            name="category_ids"
            tooltip="一个课程可以属于多个分类"
          >
            <Select
              mode="multiple"
              placeholder="请选择分类（可多选）"
              allowClear
            >
              {categories.map(cat => (
                <Option key={cat.id} value={cat.id}>
                  {cat.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 课程详情弹窗 - 管理章节、课时、资源 */}
      <Modal
        title="课程详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setViewingCourse(null);
          setChapters([]);
          setLessons({});
          setResources({});
        }}
        footer={null}
        width={1000}
        style={{ top: 20 }}
      >
        {detailLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
          </div>
        ) : viewingCourse ? (
          <Tabs defaultActiveKey="info">
            <TabPane tab="基本信息" key="info">
              <Descriptions column={1} bordered>
                <Descriptions.Item label="课程标题">
                  {viewingCourse.title}
                </Descriptions.Item>
                <Descriptions.Item label="课程描述">
                  {viewingCourse.description || '-'}
                </Descriptions.Item>
                <Descriptions.Item label="关联分类">
                  {getCategoryNames(viewingCourse.categoryIds)}
                </Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {viewingCourse.createTime}
                </Descriptions.Item>
              </Descriptions>
            </TabPane>
            <TabPane tab="章节管理" key="chapters">
              <div style={{ marginBottom: 16 }}>
                <Button 
                  type="primary" 
                  icon={<PlusOutlined />}
                  onClick={handleAddChapter}
                >
                  添加章节
                </Button>
              </div>
              {chapters.length > 0 ? (
                <Collapse>
                  {chapters.map(chapter => {
                    const chapterLessons = lessons[chapter.id] || [];
                    return (
                      <Panel
                        key={chapter.id}
                        header={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>
                              <FolderOutlined style={{ marginRight: 8 }} />
                              {chapter.title}
                            </span>
                            <Space size="small" onClick={(e) => e.stopPropagation()}>
                              <Button 
                                type="link" 
                                size="small"
                                icon={<PlusOutlined />}
                                onClick={() => handleAddLesson(chapter.id)}
                              >
                                添加课时
                              </Button>
                              <Button 
                                type="link" 
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => handleEditChapter(chapter)}
                              >
                                编辑
                              </Button>
                              <Popconfirm
                                title="确定要删除这个章节吗？"
                                description="删除章节将同时删除其下的课时和资源"
                                onConfirm={() => handleDeleteChapter(chapter.id)}
                                okText="确定"
                                cancelText="取消"
                              >
                                <Button 
                                  type="link" 
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                >
                                  删除
                                </Button>
                              </Popconfirm>
                            </Space>
                          </div>
                        }
                      >
                        {chapterLessons.length > 0 ? (
                          <div style={{ marginLeft: 24 }}>
                            {chapterLessons.map(lesson => {
                              const lessonResources = resources[lesson.id] || [];
                              return (
                                <div key={lesson.id} style={{ marginBottom: 16, padding: 12, background: '#fafafa', borderRadius: 4 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                    <span>
                                      <FileOutlined style={{ marginRight: 8 }} />
                                      {lesson.title}
                                    </span>
                                    <Space size="small">
                                      <Button 
                                        type="link" 
                                        size="small"
                                        icon={<PlusOutlined />}
                                        onClick={() => handleAddResource(lesson.id)}
                                      >
                                        添加资源
                                      </Button>
                                      <Button 
                                        type="link" 
                                        size="small"
                                        icon={<EditOutlined />}
                                        onClick={() => handleEditLesson(lesson)}
                                      >
                                        编辑
                                      </Button>
                                      <Popconfirm
                                        title="确定要删除这个课时吗？"
                                        description="删除课时将同时删除其下的资源"
                                        onConfirm={() => handleDeleteLesson(lesson.id, chapter.id)}
                                        okText="确定"
                                        cancelText="取消"
                                      >
                                        <Button 
                                          type="link" 
                                          size="small"
                                          danger
                                          icon={<DeleteOutlined />}
                                        >
                                          删除
                                        </Button>
                                      </Popconfirm>
                                    </Space>
                                  </div>
                                  {lessonResources.length > 0 && (
                                    <div style={{ marginLeft: 24 }}>
                                      {lessonResources.map(resource => (
                                        <div key={resource.id} style={{ marginBottom: 8, padding: 8, background: '#fff', borderRadius: 4 }}>
                                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span>
                                              <PlayCircleOutlined style={{ marginRight: 8 }} />
                                              {resource.title}
                                            </span>
                                            <Space size="small">
                                              <Button 
                                                type="link" 
                                                size="small"
                                                icon={<EditOutlined />}
                                                onClick={() => handleEditResource(resource)}
                                              >
                                                编辑
                                              </Button>
                                              <Popconfirm
                                                title="确定要删除这个资源吗？"
                                                onConfirm={() => handleDeleteResource(resource.id, lesson.id)}
                                                okText="确定"
                                                cancelText="取消"
                                              >
                                                <Button 
                                                  type="link" 
                                                  size="small"
                                                  danger
                                                  icon={<DeleteOutlined />}
                                                >
                                                  删除
                                                </Button>
                                              </Popconfirm>
                                            </Space>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div style={{ marginLeft: 24, color: '#999', textAlign: 'center', padding: '20px 0' }}>
                            暂无课时，请先添加课时
                          </div>
                        )}
                      </Panel>
                    );
                  })}
                </Collapse>
              ) : (
                <div style={{ color: '#999', textAlign: 'center', padding: '20px 0' }}>
                  暂无章节，请先添加章节
                </div>
              )}
            </TabPane>
          </Tabs>
        ) : null}
      </Modal>

      {/* 章节管理弹窗 */}
      <Modal
        title={editingChapter ? '编辑章节' : '添加章节'}
        open={chapterModalVisible}
        onCancel={() => {
          setChapterModalVisible(false);
          chapterForm.resetFields();
        }}
        onOk={() => chapterForm.submit()}
        okText="确定"
        cancelText="取消"
        width={600}
      >
        <Form
          form={chapterForm}
          layout="vertical"
          onFinish={handleChapterSubmit}
        >
          <Form.Item
            label="章节标题"
            name="title"
            rules={[
              { required: true, message: '请输入章节标题' },
              { max: 255, message: '章节标题不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入章节标题" />
          </Form.Item>
          <Form.Item
            label="章节描述"
            name="description"
            rules={[
              { max: 1000, message: '章节描述不能超过1000个字符' },
            ]}
          >
            <TextArea placeholder="请输入章节描述" rows={4} />
          </Form.Item>
          <Form.Item
            label="排序顺序"
            name="order"
            rules={[
              { type: 'number', min: 0, message: '排序顺序必须大于等于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入排序顺序" 
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 课时管理弹窗 */}
      <Modal
        title={editingLesson ? '编辑课时' : '添加课时'}
        open={lessonModalVisible}
        onCancel={() => {
          setLessonModalVisible(false);
          lessonForm.resetFields();
        }}
        onOk={() => lessonForm.submit()}
        okText="确定"
        cancelText="取消"
        width={600}
      >
        <Form
          form={lessonForm}
          layout="vertical"
          onFinish={handleLessonSubmit}
        >
          <Form.Item
            label="课时标题"
            name="title"
            rules={[
              { required: true, message: '请输入课时标题' },
              { max: 255, message: '课时标题不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入课时标题" />
          </Form.Item>
          <Form.Item
            label="课时描述"
            name="description"
            rules={[
              { max: 1000, message: '课时描述不能超过1000个字符' },
            ]}
          >
            <TextArea placeholder="请输入课时描述" rows={4} />
          </Form.Item>
          <Form.Item
            label="排序顺序"
            name="order"
            rules={[
              { type: 'number', min: 0, message: '排序顺序必须大于等于0' },
            ]}
          >
            <InputNumber 
              placeholder="请输入排序顺序" 
              min={0}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 资源管理弹窗 */}
      <Modal
        title={editingResource ? '编辑资源' : '添加资源'}
        open={resourceModalVisible}
        onCancel={() => {
          setResourceModalVisible(false);
          resourceForm.resetFields();
          setVideoFile(null);
        }}
        onOk={() => resourceForm.submit()}
        okText="确定"
        cancelText="取消"
        width={600}
      >
        <Form
          form={resourceForm}
          layout="vertical"
          onFinish={handleResourceSubmit}
        >
          <Form.Item
            label="资源标题"
            name="title"
            rules={[
              { required: true, message: '请输入资源标题' },
              { max: 255, message: '资源标题不能超过255个字符' },
            ]}
          >
            <Input placeholder="请输入资源标题" />
          </Form.Item>
          <Form.Item
            label="资源描述"
            name="description"
          >
            <TextArea placeholder="请输入资源描述" rows={4} />
          </Form.Item>
          {!editingResource && (
            <Form.Item
              label="视频文件"
              name="video"
              rules={[
                { required: true, message: '请选择视频文件' },
              ]}
            >
              <Dragger
                accept="video/*"
                maxCount={1}
                beforeUpload={handleVideoUpload}
                fileList={videoFile ? [videoFile] : []}
                onRemove={() => {
                  setVideoFile(null);
                  resourceForm.setFieldsValue({ video: undefined });
                }}
              >
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">点击或拖拽文件到此区域上传视频</p>
                <p className="ant-upload-hint">
                  支持单个视频文件上传，文件将上传到阿里云VOD
                </p>
              </Dragger>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}

export default Courses;
