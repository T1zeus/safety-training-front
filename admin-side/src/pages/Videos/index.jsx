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
  Collapse,
  Tree,
  Upload,
  Progress,
  Drawer,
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
  UploadOutlined,
  PictureOutlined,
} from '@ant-design/icons';

import './index.less';
import dayjs from 'dayjs';
import { courseService } from '../../services/course';
import { categoryService } from '../../services/category';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';
import OSS from 'ali-oss';

const { Option } = Select;
const { TextArea } = Input;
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
  const [chapterDrawerVisible, setChapterDrawerVisible] = useState(false); // 章节管理抽屉显示状态
  const [managingCourse, setManagingCourse] = useState(null); // 正在管理的课程
  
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
  
  // 课时视频文件（用于在添加课时时上传）
  const [lessonVideoFile, setLessonVideoFile] = useState(null);
  const [lessonUploadProgress, setLessonUploadProgress] = useState(0);
  
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [coverUploading, setCoverUploading] = useState(false); // 封面图片上传状态
  const [coverFile, setCoverFile] = useState(null); // 待上传的封面图片文件
  const [coverPreview, setCoverPreview] = useState(null); // 封面预览图URL

  useEffect(() => {
    // 只在组件挂载时加载一次
    loadCategories();
    loadCourses(pagination.current, pagination.pageSize, selectedCategory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCategories = async () => {
    setCategoryLoading(true);
    try {
      // 根据 API 文档：GET /api/v1/category
      // Query参数：all=true 表示获取全部分类
      const response = await categoryService.getCategoryList({
        all: true,
        sort: 'order',
      });
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
      }
      
      const categoriesData = responseData.map(cat => {
        // 确保使用正确的ID字段（应该是UUID格式的字符串）
        const categoryId = cat.id;
        return {
          id: categoryId, // 使用实际的ID，不要用name作为fallback
          name: cat.name,
          order: cat.order || 0,
        };
      }).filter(cat => cat.id); // 过滤掉没有ID的分类

      setCategories(categoriesData);
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      setCategories([]);
    } finally {
      setCategoryLoading(false);
    }
  };

  const loadCourses = async (page = 1, pageSize = 10, categoryId = undefined, isRetry = false) => {
    setLoading(true);
    try {
      // 根据 API 文档：GET /api/v1/course
      // Query参数：page, page_size, sort, category_id, title（模糊查询）, all
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      // 如果明确传入了 categoryId 参数（包括 null），使用传入的值；否则使用 selectedCategory 状态
      // 使用 undefined 来区分"没有传入"和"明确传入 null"
      const actualCategoryId = categoryId !== undefined ? categoryId : selectedCategory;
      
      // 注意：all=true 和分页参数（page, page_size）是互斥的
      // - all=true 用于不分页获取所有数据（如考试管理页面的下拉选择）
      // - 分页查询时不应该使用 all=true，只传分页参数即可
      // 根据 API 文档，category_id 是可选的，不带 category_id 应该能获取全部课程（分页）
      if (actualCategoryId) {
        // 有分类筛选时，使用 category_id 参数
        params.category_id = actualCategoryId;
      }
      // 没有分类筛选时，不传 category_id 和 all，只传分页参数，让后端返回全部课程（分页）

      const response = await courseService.getCourseList(params);
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      let total = 0;
      
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
        
        // 从 page_info 获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
          total = responseData.length || 0;
        }
      }
      
      // 根据 API 文档，rows 中的字段：id, title, description, cover_id, cover_url, categories: [{ id, name }], created_at, updated_at, created_by, updated_by
      const coursesData = responseData.map(course => {
        // 处理分类ID - 根据 API 文档，categories 是对象数组，每个对象包含 id 和 name
        let categoryIds = [];
        if (course.categories && Array.isArray(course.categories)) {
          // 从 categories 对象数组中提取 id
          categoryIds = course.categories
            .map(cat => cat.id)
            .filter(id => id)
            .map(id => String(id));
        }
        
        return {
          id: course.id, // 课程ID
          title: course.title, // 课程标题
          description: course.description || '-', // 课程描述
          coverImage: course.cover_url || null, // 封面图片URL（用于显示）
          coverId: course.cover_id || null, // 封面图片资源ID（UUID格式）
          categoryIds: categoryIds, // 分类ID列表（字符串数组）
          createTime: course.created_at || '-', // 创建时间
          updatedAt: course.updated_at || '-', // 更新时间
          createdBy: course.created_by || '-', // 创建人
          updatedBy: course.updated_by || '-', // 更新人
        };
      });

      setCourses(coursesData);
      
      // 计算最大页码
      const maxPage = total > 0 ? Math.ceil(total / pageSize) : 1;
      
      // 如果请求的页码超过最大页码，自动跳转到最后一页（只重试一次，避免无限递归）
      let actualPage = page;
      if (page > maxPage && maxPage > 0 && !isRetry) {
        actualPage = maxPage;
        // 如果页码被调整，需要重新加载
        if (actualPage !== page) {
          console.warn(`页码 ${page} 超出范围，跳转到第 ${actualPage} 页`);
          setLoading(false); // 先结束当前加载
          // 参数顺序：page, pageSize, categoryId, isRetry
          loadCourses(actualPage, pageSize, categoryId, true); // 标记为重试
          return;
        }
      }
      
      setPagination({
        current: actualPage,
        pageSize,
        total,
      });
    } catch (error) {
      console.error('加载课程列表失败:', error);
      
      // 如果是404错误，可能是后端在没有数据时返回404，或者页码超出范围
      if (error.status === 404) {
        console.warn('后端返回404，可能是页码超出范围或没有数据');
        
        // 如果请求的不是第一页，尝试跳转到第一页（只重试一次，避免无限递归）
        if (page > 1 && !isRetry) {
          console.warn(`页码 ${page} 返回404，尝试跳转到第1页`);
          // 先更新分页状态，避免分页组件显示错误的页码
          setPagination(prev => ({
            ...prev,
            current: 1,
            // 保持总数不变，等第一页加载成功后再更新
          }));
          // 尝试加载第一页，标记为重试
          // 参数顺序：page, pageSize, categoryId, isRetry
          setLoading(false); // 先结束当前加载
          loadCourses(1, pageSize, categoryId, true);
        } else {
          // 第一页也返回404，视为空数据
          setCourses([]);
          setPagination({
            current: 1,
            pageSize,
            total: 0,
          });
        }
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
      message.error(error.message || '加载课程列表失败');
      setCourses([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
      }
    } finally {
      setLoading(false);
    }
  };

  const loadChapters = async (courseId) => {
    try {
      // 根据 API 文档：GET /api/v1/chapter
      // Query参数：page, page_size, sort, course_id, title（模糊查询）, all
      const response = await chapterService.getChapterList({
        course_id: courseId,
        all: true,
        sort: 'order',
      });
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
      }
      
      // 根据 API 文档，rows 中的字段：id, course_id, title, description, order, created_at, updated_at, created_by, updated_by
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
      // 根据 API 文档：GET /api/v1/lesson
      // Query参数：page, page_size, sort, chapter_id, title（模糊查询）, all
      const response = await lessonService.getLessonList({
        chapter_id: chapterId,
        all: true,
        sort: 'order',
      });
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
      }
      
      // 根据 API 文档，rows 中的字段：id, chapter_id, title, description, cover_id, cover_url, order, created_at, updated_at, created_by, updated_by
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
      // 根据 API 文档：GET /api/v1/resource
      // Query参数：related_type（枚举：chapter, course, lesson）, related_id（UUID格式）, all, page, page_size, sort
      const response = await resourceService.getResourceList({
        related_type: 'lesson', // 关联类型：课时
        related_id: lessonId, // 关联ID：课时ID（UUID格式）
        all: true,
      });
      
      // 根据 API 文档，响应格式为：{ code, message, data: { page_info: {...}, rows: [...] } }
      let responseData = [];
      if (response.data && typeof response.data === 'object') {
        // 严格按照 API 文档格式解析
        responseData = response.data.rows || [];
      }
      
      // 根据 API 文档，rows 中的字段：id, title, description, related_type, related_id, type, source, source_id, duration, cover_image, url, source_status, created_at, updated_at, created_by, updated_by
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
    setCoverFile(null);
    setCoverPreview(null);
    setModalVisible(true);
  };

  const handleEdit = async (record) => {
    setEditingCourse(record);
    try {
      // 根据 API 文档：GET /api/v1/course/{id}
      // 获取最新的课程详情，确保获取到正确的分类关联
      const response = await courseService.getCourseDetail(record.id);
      const courseData = response.data || {};
      
      // 根据 API 文档，categories 是对象数组，每个对象包含 id 和 name
      let categoryIds = [];
      if (courseData.categories && Array.isArray(courseData.categories)) {
        // 从 categories 对象数组中提取 id
        categoryIds = courseData.categories
          .map(cat => cat.id)
          .filter(id => id)
          .map(id => String(id));
      }
      // 如果详情中没有，使用列表数据
      else if (record.categoryIds && Array.isArray(record.categoryIds)) {
        categoryIds = record.categoryIds.map(id => String(id)).filter(id => id);
      }
      
      form.setFieldsValue({
        title: courseData.title || record.title,
        description: courseData.description || record.description,
        cover_id: courseData.cover_id || record.coverId, // 使用 cover_id 字段名（UUID格式）
        category_ids: categoryIds,
      });
      setCoverFile(null);
      // 优先使用 cover_url，如果没有则尝试通过 cover_id 获取资源详情
      if (courseData.cover_url) {
        setCoverPreview(courseData.cover_url);
      } else if (record.coverImage) {
        setCoverPreview(record.coverImage);
      } else if (courseData.cover_id || record.coverId) {
        // 如果有 cover_id，尝试获取资源详情来获取 URL
        try {
          const coverId = courseData.cover_id || record.coverId;
          const resourceDetail = await resourceService.getResourceDetail(coverId);
          if (resourceDetail.data && resourceDetail.data.url) {
            setCoverPreview(resourceDetail.data.url);
          } else {
            setCoverPreview(null);
          }
        } catch (e) {
          console.error('获取封面资源详情失败:', e);
          setCoverPreview(null);
        }
      } else {
        setCoverPreview(null);
      }
      setModalVisible(true);
    } catch (error) {
      console.error('获取课程详情失败，使用列表数据:', error);
      // 如果获取详情失败，使用列表中的数据
      const categoryIds = Array.isArray(record.categoryIds) ? record.categoryIds : [];
      form.setFieldsValue({
        title: record.title,
        description: record.description,
        cover_id: record.coverId, // 使用 cover_id 字段名（UUID格式）
        category_ids: categoryIds,
      });
      setCoverFile(null);
      setCoverPreview(record.coverImage || null);
      setModalVisible(true);
    }
  };

  const handleDelete = async (id) => {
    try {
      await courseService.deleteCourse(id);
      message.success('删除成功');
      // 删除后重新加载，保持当前分页和分类筛选（参考题库管理页面的实现）
      loadCourses(pagination.current, pagination.pageSize, selectedCategory);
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
      const courseData = courseDetail.data || {};
      
      // 根据 API 文档，categories 是对象数组，每个对象包含 id 和 name
      let categoryIds = [];
      if (courseData.categories && Array.isArray(courseData.categories)) {
        // 从 categories 对象数组中提取 id
        categoryIds = courseData.categories
          .map(cat => cat.id)
          .filter(id => id)
          .map(id => String(id));
      }
      // 如果详情中没有，使用列表数据
      else if (record.categoryIds && Array.isArray(record.categoryIds)) {
        categoryIds = record.categoryIds.map(id => String(id)).filter(id => id);
      }
      
      // 不再加载章节列表，章节管理已移到抽屉中
      
      setViewingCourse({
        ...record,
        ...courseData,
        categoryIds: categoryIds, // 确保使用处理后的分类ID数组
      });
    } catch (error) {
      console.error('加载课程详情失败:', error);
      message.error('加载课程详情失败');
      setViewingCourse(record);
    } finally {
      setDetailLoading(false);
    }
  };

  // 处理封面图片上传
  const handleCoverUpload = async (file) => {
    setCoverUploading(true);
    setCoverFile(file);
    // 先设置本地预览
    setCoverPreview(URL.createObjectURL(file));
    
    try {
      // 根据 API 文档：POST /api/v1/resource
      // 创建图片资源
      const createParams = {
        title: file.name || '课程封面',
        type: 2, // 图片类型：2=图片
        source: 'vod', // 阿里云VOD
        file_name: file.name,
      };
      
      // 根据后端要求：related_type 和 related_id 必须同时提供或同时为空
      // 只有在编辑模式（课程已存在）时才设置关联关系
      // 创建模式时，先创建资源，等课程创建成功后再关联
      if (editingCourse?.id) {
        createParams.related_type = 'course'; // 关联类型：课程
        createParams.related_id = editingCourse.id; // 关联课程ID
      }
      
      const response = await resourceService.createResource(createParams);
      
      if (response.data && response.data.id) {
        // 根据 API 文档，返回：{ code, message, data: { id, source_id, upload_address, upload_auth } }
        const resourceId = response.data.id;
        const uploadAddress = response.data.upload_address;
        const uploadAuth = response.data.upload_auth;
        
        console.log('上传凭证信息:', {
          uploadAddress: uploadAddress?.substring(0, 100) + '...',
          uploadAuth: uploadAuth?.substring(0, 50) + '...',
        });
        
        // 解析 uploadAddress 和 uploadAuth（都是 base64 编码的 JSON 字符串）
        if (uploadAddress && uploadAuth) {
          try {
            // 解析 uploadAddress
            const decodedAddress = atob(uploadAddress);
            const addressData = JSON.parse(decodedAddress);
            console.log('解析后的 uploadAddress:', addressData);
            
            // 解析 uploadAuth
            const decodedAuth = atob(uploadAuth);
            const authData = JSON.parse(decodedAuth);
            console.log('解析后的 uploadAuth:', authData);
            
            // 提取 OSS 配置信息
            const endpoint = addressData.Endpoint || addressData.endpoint;
            const bucket = addressData.Bucket || addressData.bucket;
            const object = addressData.Object || addressData.object || addressData.FileName || addressData.fileName;
            
            // 提取 STS 凭证信息
            const accessKeyId = authData.AccessKeyId || authData.accessKeyId;
            const accessKeySecret = authData.AccessKeySecret || authData.accessKeySecret;
            const securityToken = authData.SecurityToken || authData.securityToken;
            
            if (endpoint && bucket && object && accessKeyId && accessKeySecret && securityToken) {
              // 使用 ali-oss SDK 上传文件
              const client = new OSS({
                region: addressData.Region || addressData.region || 'cn-shanghai',
                accessKeyId: accessKeyId,
                accessKeySecret: accessKeySecret,
                stsToken: securityToken,
                bucket: bucket,
                endpoint: endpoint,
              });
              
              // 上传文件
              const uploadResult = await client.put(object, file, {
                mime: file.type || 'image/jpeg',
              });
              
              console.log('上传成功:', uploadResult);
              
              // 上传成功，设置封面ID
              form.setFieldsValue({ cover_id: resourceId });
              message.success('封面图片上传成功');
            } else {
              throw new Error('上传凭证信息不完整');
            }
          } catch (uploadError) {
            // 上传出错，但仍然创建了资源，设置资源ID
            console.error('上传到阿里云VOD出错:', uploadError);
            form.setFieldsValue({ cover_id: resourceId });
            message.warning('资源已创建，但图片上传到阿里云VOD出错: ' + (uploadError.message || '未知错误'));
          }
        } else {
          // 如果没有上传凭证，直接设置资源ID
          form.setFieldsValue({ cover_id: resourceId });
          message.success('封面资源已创建');
        }
      } else {
        throw new Error('创建资源失败：未返回资源ID');
      }
    } catch (error) {
      console.error('上传封面失败:', error);
      message.error(error.message || '上传封面失败');
      setCoverFile(null);
      setCoverPreview(null);
      form.setFieldsValue({ cover_id: undefined });
    } finally {
      setCoverUploading(false);
    }
    
    return false; // 阻止自动上传
  };

  // 处理封面图片移除
  const handleCoverRemove = () => {
    setCoverFile(null);
    setCoverPreview(null);
    form.setFieldsValue({ cover_id: undefined });
  };

  const handleSubmit = async (values) => {
    try {
      // 确保 category_ids 是字符串数组格式（UUID格式）
      let categoryIds = values.category_ids || [];
      if (!Array.isArray(categoryIds)) {
        categoryIds = [];
      }
      // 确保所有ID都是字符串格式，并过滤空值
      categoryIds = categoryIds.map(id => String(id)).filter(id => id && id.trim());
      
      if (editingCourse) {
        // 更新课程
        // 根据API文档，更新时传入 category_ids 会全量替换
        const updateParams = {
          ...(values.title && { title: values.title }),
          ...(values.description !== undefined && { description: values.description || '' }),
          ...(values.cover_id && { cover_id: values.cover_id }),
        };
        
        // 根据API文档，category_ids 传入则全量替换
        // 如果用户选择了分类，传入数组；如果清空了，传入空数组以清空关联
        // 注意：如果不传 category_ids，则不会更新分类关联
        if (values.category_ids !== undefined) {
          updateParams.category_ids = categoryIds;
        }
        
        await courseService.updateCourse(editingCourse.id, updateParams);
        message.success('更新成功');
        
        // 如果更新了封面，重新获取课程详情以获取最新的 cover_url
        if (updateParams.cover_id) {
          try {
            const updatedCourseDetail = await courseService.getCourseDetail(editingCourse.id);
            const updatedCourseData = updatedCourseDetail.data || {};
            if (updatedCourseData.cover_url) {
              // 使用最新的 cover_url 作为预览
              setCoverPreview(updatedCourseData.cover_url);
            } else if (updateParams.cover_id) {
              // 如果没有 cover_url，尝试通过 cover_id 获取资源详情
              try {
                const resourceDetail = await resourceService.getResourceDetail(updateParams.cover_id);
                if (resourceDetail.data && resourceDetail.data.url) {
                  setCoverPreview(resourceDetail.data.url);
                }
              } catch (e) {
                console.error('获取更新后的封面资源详情失败:', e);
              }
            }
          } catch (e) {
            console.error('获取更新后的课程详情失败:', e);
          }
        }
        
        setModalVisible(false);
        form.resetFields();
        setCoverFile(null);
        // 注意：不要立即清空 coverPreview，因为上面可能已经设置了新的 URL
        
        // 重新加载列表以显示更新后的分类关联和封面，保持当前分页和分类筛选（参考题库管理页面）
        loadCourses(pagination.current, pagination.pageSize, selectedCategory);
      } else {
        // 创建课程
        // 根据API文档，title 是必需字段，其他字段都是可选的
        const createParams = {
          title: values.title, // 必需字段
          ...(values.description && { description: values.description }),
          ...(values.cover_id && { cover_id: values.cover_id }),
          ...(categoryIds.length > 0 && { category_ids: categoryIds }),
        };
        
        const createResponse = await courseService.createCourse(createParams);
        const createdCourseId = createResponse.data?.id;
        
        // 如果创建课程时上传了封面图片，更新资源的关联关系
        if (createdCourseId && values.cover_id) {
          try {
            await resourceService.updateResource(values.cover_id, {
              related_type: 'course',
              related_id: createdCourseId,
            });
          } catch (error) {
            // 即使更新资源关联失败，也不影响课程创建成功
            console.warn('更新封面资源关联关系失败:', error);
          }
        }
        
        message.success('创建成功');
        setModalVisible(false);
        form.resetFields();
        setCoverFile(null);
        setCoverPreview(null);
        // 创建成功后，跳转到第一页并保持当前的分类筛选（参考分类管理页面）
        setPagination(prev => ({ ...prev, current: 1 }));
        loadCourses(1, pagination.pageSize, selectedCategory);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingCourse ? '更新失败' : '创建失败'));
    }
  };

  // 打开章节管理抽屉
  const handleManageChapters = async (record) => {
    setManagingCourse(record);
    setChapterDrawerVisible(true);
    // 加载章节数据
    try {
      await loadChapters(record.id);
    } catch (error) {
      console.error('加载章节失败:', error);
      message.error('加载章节失败');
    }
  };

  // 章节管理
  const handleAddChapter = () => {
    // 优先使用 managingCourse（抽屉模式），否则使用 viewingCourse（详情弹窗模式）
    const currentCourse = managingCourse || viewingCourse;
    if (!currentCourse) return;
    setEditingChapter(null);
    setSelectedChapterId(null);
    chapterForm.resetFields();
    chapterForm.setFieldsValue({
      course_id: currentCourse.id,
      order: 0,
    });
    setChapterModalVisible(true);
  };

  const handleEditChapter = async (chapter) => {
    setEditingChapter(chapter);
    try {
      // 根据 API 文档：GET /api/v1/chapter/{id}
      // 获取章节详情以确保数据是最新的
      const response = await chapterService.getChapterDetail(chapter.id);
      const chapterData = response.data || {};
      
      chapterForm.setFieldsValue({
        title: chapterData.title || chapter.title,
        description: chapterData.description || chapter.description,
        order: chapterData.order !== undefined ? chapterData.order : (chapter.order || 0),
      });
      setChapterModalVisible(true);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      console.error('获取章节详情失败，使用列表数据:', error);
      chapterForm.setFieldsValue({
        title: chapter.title,
        description: chapter.description,
        order: chapter.order || 0,
      });
      setChapterModalVisible(true);
    }
  };

  const handleDeleteChapter = async (chapterId) => {
    try {
      await chapterService.deleteChapter(chapterId);
      message.success('删除成功');
      // 优先使用 managingCourse（抽屉模式），否则使用 viewingCourse（详情弹窗模式）
      const currentCourse = managingCourse || viewingCourse;
      if (currentCourse) {
        await loadChapters(currentCourse.id);
      }
    } catch (error) {
      console.error('删除章节失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleChapterSubmit = async (values) => {
    try {
      if (editingChapter) {
        // 根据 API 文档：PATCH /api/v1/chapter/{id}
        // Body参数：course_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, order（可选）
        // 只发送有值的字段
        const updateParams = {};
        
        if (values.title !== undefined && values.title !== null && values.title !== '') {
          // 验证长度：<=255字符
          if (values.title.length > 255) {
            message.error('章节标题不能超过255个字符');
            return;
          }
          updateParams.title = values.title;
        }
        
        if (values.description !== undefined && values.description !== null) {
          // 验证长度：<=1000字符
          if (values.description.length > 1000) {
            message.error('章节描述不能超过1000个字符');
            return;
          }
          updateParams.description = values.description;
        }
        
        if (values.order !== undefined && values.order !== null) {
          updateParams.order = values.order;
        }
        
        // course_id 是可选的，只有在需要更改所属课程时才发送
        // 注意：API 文档中 course_id 的约束是 <=100字符，但实际应该是 UUID 格式
        // 这里暂时不处理 course_id 的更新，因为通常章节不会更改所属课程
        
        // 如果没有需要更新的字段，提示用户
        if (Object.keys(updateParams).length === 0) {
          message.warning('没有需要更新的字段');
          return;
        }
        
        await chapterService.updateChapter(editingChapter.id, updateParams);
        message.success('更新成功');
        setChapterModalVisible(false);
        chapterForm.resetFields();
        // 优先使用 managingCourse（抽屉模式），否则使用 viewingCourse（详情弹窗模式）
        const currentCourse = managingCourse || viewingCourse;
        if (currentCourse) {
          await loadChapters(currentCourse.id);
        }
      } else {
        // 根据 API 文档：POST /api/v1/chapter
        // Body参数：course_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, order（可选）
        // 验证必需字段
        if (!values.title || values.title.trim() === '') {
          message.error('章节标题不能为空');
          return;
        }
        
        // 验证长度：title <=255字符
        if (values.title.length > 255) {
          message.error('章节标题不能超过255个字符');
          return;
        }
        
        // 优先使用 managingCourse（抽屉模式），否则使用 viewingCourse（详情弹窗模式）
        const currentCourse = managingCourse || viewingCourse;
        // 验证 course_id 是 UUID 格式
        if (!currentCourse || !currentCourse.id) {
          message.error('课程ID不能为空');
          return;
        }
        const uuidRegex = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(currentCourse.id)) {
          message.error('课程ID格式不正确，必须是UUID格式');
          return;
        }
        
        const createParams = {
          course_id: currentCourse.id, // 必需字段（UUID格式）
          title: values.title, // 必需字段
        };
        
        // description 是可选的，只有在有值时才添加
        if (values.description !== undefined && values.description !== null && values.description !== '') {
          // 验证长度：<=1000字符
          if (values.description.length > 1000) {
            message.error('章节描述不能超过1000个字符');
            return;
          }
          createParams.description = values.description;
        }
        
        // order 是可选的，只有在有值时才添加
        if (values.order !== undefined && values.order !== null) {
          createParams.order = values.order;
        }
        
        await chapterService.createChapter(createParams);
        message.success('创建成功');
        setChapterModalVisible(false);
        chapterForm.resetFields();
        // 优先使用 managingCourse（抽屉模式），否则使用 viewingCourse（详情弹窗模式）
        if (currentCourse) {
          await loadChapters(currentCourse.id);
        }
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

  const handleEditLesson = async (lesson) => {
    setEditingLesson(lesson);
    setSelectedChapterId(lesson.chapter_id);
    setLessonVideoFile(null);
    setLessonUploadProgress(0);
    try {
      // 根据 API 文档：GET /api/v1/lesson/{id}
      // 获取课时详情以确保数据是最新的
      const response = await lessonService.getLessonDetail(lesson.id);
      const lessonData = response.data || {};
      
      lessonForm.setFieldsValue({
        title: lessonData.title || lesson.title,
        description: lessonData.description || lesson.description,
        order: lessonData.order !== undefined ? lessonData.order : (lesson.order || 0),
      });
      
      // 加载该课时下的资源
      await loadResources(lesson.id);
      
      setLessonModalVisible(true);
    } catch (error) {
      // 如果获取详情失败，使用列表中的数据
      console.error('获取课时详情失败，使用列表数据:', error);
      lessonForm.setFieldsValue({
        title: lesson.title,
        description: lesson.description,
        order: lesson.order || 0,
      });
      
      // 尝试加载资源
      try {
        await loadResources(lesson.id);
      } catch (resourceError) {
        console.error('加载资源失败:', resourceError);
      }
      
      setLessonModalVisible(true);
    }
  };

  const handleDeleteLesson = async (lessonId, chapterId) => {
    try {
      // 先删除该课时下的所有资源
      try {
        const lessonResources = resources[lessonId] || [];
        for (const resource of lessonResources) {
          try {
            await resourceService.deleteResource(resource.id);
          } catch (resourceError) {
            console.error(`删除资源 ${resource.id} 失败:`, resourceError);
            // 继续删除其他资源，不中断流程
          }
        }
      } catch (error) {
        console.error('删除资源时出错:', error);
        // 继续删除课时，不中断流程
      }
      
      // 删除课时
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
        // 根据 API 文档：PATCH /api/v1/lesson/{id}
        // Body参数：chapter_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
        // 只发送有值的字段
        const updateParams = {};
        
        if (values.title !== undefined && values.title !== null && values.title !== '') {
          // 验证长度：<=255字符
          if (values.title.length > 255) {
            message.error('课时标题不能超过255个字符');
            return;
          }
          updateParams.title = values.title;
        }
        
        if (values.description !== undefined && values.description !== null) {
          // 验证长度：<=1000字符
          if (values.description.length > 1000) {
            message.error('课时描述不能超过1000个字符');
            return;
          }
          updateParams.description = values.description;
        }
        
        if (values.order !== undefined && values.order !== null) {
          updateParams.order = values.order;
        }
        
        // chapter_id 是可选的，只有在需要更改所属章节时才发送
        // cover_id 是可选的，如果有值且是 UUID 格式才发送
        if (values.chapter_id !== undefined && values.chapter_id !== null && values.chapter_id !== '') {
          const uuidRegex = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
          if (!uuidRegex.test(values.chapter_id)) {
            message.error('章节ID格式不正确，必须是UUID格式');
            return;
          }
          updateParams.chapter_id = values.chapter_id;
        }
        
        if (values.cover_id !== undefined && values.cover_id !== null && values.cover_id !== '') {
          const uuidRegex = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
          if (!uuidRegex.test(values.cover_id)) {
            message.error('封面图片资源ID格式不正确，必须是UUID格式');
            return;
          }
          updateParams.cover_id = values.cover_id;
        }
        
        // 更新课时信息
        if (Object.keys(updateParams).length > 0) {
          await lessonService.updateLesson(editingLesson.id, updateParams);
        }
        
        // 如果上传了新视频，处理资源
        if (lessonVideoFile) {
          try {
            // 先删除该课时下的所有旧资源
            const lessonResources = resources[editingLesson.id] || [];
            for (const resource of lessonResources) {
              try {
                await resourceService.deleteResource(resource.id);
              } catch (resourceError) {
                console.error(`删除资源 ${resource.id} 失败:`, resourceError);
                // 继续删除其他资源，不中断流程
              }
            }
            
            // 创建新资源
            const createResourceParams = {
              title: values.title || editingLesson.title, // 使用课时标题作为资源标题（API要求title不能为空）
              type: 1, // 视频类型
              source: 'vod', // 阿里云VOD
              file_name: lessonVideoFile.name,
              related_type: 'lesson',
              related_id: editingLesson.id,
            };
            
            const resourceResponse = await resourceService.createResource(createResourceParams);
            
            if (resourceResponse.data && resourceResponse.data.id) {
              const resourceId = resourceResponse.data.id;
              const uploadAddress = resourceResponse.data.upload_address;
              const uploadAuth = resourceResponse.data.upload_auth;
              
              // 如果有上传凭证和视频文件，自动上传视频
              if (uploadAddress && uploadAuth && lessonVideoFile) {
                try {
                  const decodedAddress = atob(uploadAddress);
                  const addressData = JSON.parse(decodedAddress);
                  
                  const decodedAuth = atob(uploadAuth);
                  const authData = JSON.parse(decodedAuth);
                  
                  const endpoint = addressData.Endpoint || addressData.endpoint;
                  const bucket = addressData.Bucket || addressData.bucket;
                  const object = addressData.Object || addressData.object || addressData.FileName || addressData.fileName;
                  
                  const accessKeyId = authData.AccessKeyId || authData.accessKeyId;
                  const accessKeySecret = authData.AccessKeySecret || authData.accessKeySecret;
                  const securityToken = authData.SecurityToken || authData.securityToken;
                  
                  if (endpoint && bucket && object && accessKeyId && accessKeySecret && securityToken) {
                    const client = new OSS({
                      region: addressData.Region || addressData.region || 'cn-shanghai',
                      accessKeyId: accessKeyId,
                      accessKeySecret: accessKeySecret,
                      stsToken: securityToken,
                      bucket: bucket,
                      endpoint: endpoint,
                    });
                    
                    setLessonUploadProgress(0);
                    message.info('开始上传视频文件...');
                    
                    await client.put(object, lessonVideoFile, {
                      mime: lessonVideoFile.type || 'video/mp4',
                      progress: (p, c, t) => {
                        const percent = Math.round((c / t) * 100);
                        setLessonUploadProgress(percent);
                      },
                    });
                    
                    message.success('课时更新成功，视频已替换');
                  } else {
                    throw new Error('上传凭证信息不完整');
                  }
                } catch (uploadError) {
                  console.error('上传视频到阿里云VOD出错:', uploadError);
                  message.warning('课时已更新，资源已创建，但视频上传到阿里云VOD出错: ' + (uploadError.message || '未知错误'));
                }
              } else {
                message.success('课时更新成功，资源已创建');
              }
            }
          } catch (resourceError) {
            console.error('处理资源失败:', resourceError);
            message.warning('课时已更新，但资源处理失败: ' + (resourceError.message || '未知错误'));
          }
        } else {
          // 如果没有上传新视频，只更新课时信息
        if (Object.keys(updateParams).length === 0) {
          message.warning('没有需要更新的字段');
          return;
        }
        message.success('更新成功');
        }
        
        setLessonModalVisible(false);
        lessonForm.resetFields();
        setLessonVideoFile(null);
        setLessonUploadProgress(0);
        await loadLessons(selectedChapterId);
      } else {
        // 根据 API 文档：POST /api/v1/lesson
        // Body参数：chapter_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
        // 验证必需字段
        if (!values.title || values.title.trim() === '') {
          message.error('课时标题不能为空');
          return;
        }
        
        // 验证长度：title <=255字符
        if (values.title.length > 255) {
          message.error('课时标题不能超过255个字符');
          return;
        }
        
        // 验证 chapter_id 是 UUID 格式
        if (!selectedChapterId) {
          message.error('章节ID不能为空');
          return;
        }
        const uuidRegex = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(selectedChapterId)) {
          message.error('章节ID格式不正确，必须是UUID格式');
          return;
        }
        
        const createParams = {
          chapter_id: selectedChapterId, // 必需字段（UUID格式）
          title: values.title, // 必需字段
        };
        
        // description 是可选的，只有在有值时才添加
        if (values.description !== undefined && values.description !== null && values.description !== '') {
          // 验证长度：<=1000字符
          if (values.description.length > 1000) {
            message.error('课时描述不能超过1000个字符');
            return;
          }
          createParams.description = values.description;
        }
        
        // cover_id 是可选的，只有在有值时才添加
        if (values.cover_id !== undefined && values.cover_id !== null && values.cover_id !== '') {
          // 验证 UUID 格式
          if (!uuidRegex.test(values.cover_id)) {
            message.error('封面图片资源ID格式不正确，必须是UUID格式');
            return;
          }
          createParams.cover_id = values.cover_id;
        }
        
        // order 是可选的，只有在有值时才添加
        if (values.order !== undefined && values.order !== null) {
          createParams.order = values.order;
        }
        
        const lessonResponse = await lessonService.createLesson(createParams);
        const createdLessonId = lessonResponse.data?.id;
        
        // 如果有视频文件，自动创建资源
        if (lessonVideoFile && createdLessonId) {
          try {
            const createResourceParams = {
              title: values.title, // 使用课时标题作为资源标题（API要求title不能为空）
              type: 1, // 视频类型
              source: 'vod', // 阿里云VOD
              file_name: lessonVideoFile.name,
              related_type: 'lesson',
              related_id: createdLessonId,
            };
            
            const resourceResponse = await resourceService.createResource(createResourceParams);
            
            if (resourceResponse.data && resourceResponse.data.id) {
              const resourceId = resourceResponse.data.id;
              const uploadAddress = resourceResponse.data.upload_address;
              const uploadAuth = resourceResponse.data.upload_auth;
              
              // 如果有上传凭证和视频文件，自动上传视频
              if (uploadAddress && uploadAuth && lessonVideoFile) {
                try {
                  const decodedAddress = atob(uploadAddress);
                  const addressData = JSON.parse(decodedAddress);
                  
                  const decodedAuth = atob(uploadAuth);
                  const authData = JSON.parse(decodedAuth);
                  
                  const endpoint = addressData.Endpoint || addressData.endpoint;
                  const bucket = addressData.Bucket || addressData.bucket;
                  const object = addressData.Object || addressData.object || addressData.FileName || addressData.fileName;
                  
                  const accessKeyId = authData.AccessKeyId || authData.accessKeyId;
                  const accessKeySecret = authData.AccessKeySecret || authData.accessKeySecret;
                  const securityToken = authData.SecurityToken || authData.securityToken;
                  
                  if (endpoint && bucket && object && accessKeyId && accessKeySecret && securityToken) {
                    const client = new OSS({
                      region: addressData.Region || addressData.region || 'cn-shanghai',
                      accessKeyId: accessKeyId,
                      accessKeySecret: accessKeySecret,
                      stsToken: securityToken,
                      bucket: bucket,
                      endpoint: endpoint,
                    });
                    
                    setLessonUploadProgress(0);
                    message.info('开始上传视频文件...');
                    
                    await client.put(object, lessonVideoFile, {
                      mime: lessonVideoFile.type || 'video/mp4',
                      progress: (p, c, t) => {
                        const percent = Math.round((c / t) * 100);
                        setLessonUploadProgress(percent);
                      },
                    });
                    
                    message.success('课时和视频创建成功');
                  } else {
                    throw new Error('上传凭证信息不完整');
                  }
                } catch (uploadError) {
                  console.error('上传视频到阿里云VOD出错:', uploadError);
                  message.warning('课时已创建，资源已创建，但视频上传到阿里云VOD出错: ' + (uploadError.message || '未知错误'));
                }
              } else {
                message.success('课时和资源创建成功');
              }
            }
          } catch (resourceError) {
            console.error('创建资源失败:', resourceError);
            message.warning('课时创建成功，但资源创建失败: ' + (resourceError.message || '未知错误'));
          }
        } else {
        message.success('创建成功');
        }
        
        setLessonModalVisible(false);
        lessonForm.resetFields();
        setLessonVideoFile(null);
        setLessonUploadProgress(0);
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

  const handleEditResource = async (resource) => {
    setEditingResource(resource);
    setSelectedLessonId(resource.related_id || resource.lesson_id);
    setVideoFile(null);
    setUploadProgress(0);
    try {
      // 根据 API 文档：GET /api/v1/resource/{id}
      // 获取资源详情以确保数据是最新的
      const response = await resourceService.getResourceDetail(resource.id);
      const resourceData = response.data || {};
      
      setResourceModalVisible(true);
    } catch (error) {
      // 如果获取详情失败，仍然打开编辑弹窗
      console.error('获取资源详情失败:', error);
      setResourceModalVisible(true);
    }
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
        // 编辑资源时，不需要更新任何字段（资源标题和描述已移除）
        message.info('资源信息无需更新');
        setResourceModalVisible(false);
        resourceForm.resetFields();
        await loadResources(selectedLessonId);
      } else {
        // 根据 API 文档：POST /api/v1/resource
        // 验证 file_name 是必需字段
        let fileName = values.file_name;
        if (!fileName && videoFile) {
          fileName = videoFile.name;
        }
        if (!fileName || fileName.trim() === '') {
          message.error('文件名不能为空，请选择视频文件');
          return;
        }
        
        // 验证 related_id 是 UUID 格式
        if (!selectedLessonId) {
          message.error('课时ID不能为空');
          return;
        }
        const uuidRegex = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(selectedLessonId)) {
          message.error('课时ID格式不正确，必须是UUID格式');
          return;
        }
        
        // 获取课时标题作为资源标题（API要求title不能为空）
        let resourceTitle = '';
        try {
          const lessonResponse = await lessonService.getLessonDetail(selectedLessonId);
          resourceTitle = lessonResponse.data?.title || '';
        } catch (error) {
          console.error('获取课时标题失败:', error);
        }
        
        const createParams = {
          title: resourceTitle || '视频资源', // 使用课时标题作为资源标题，如果获取失败则使用默认值
          type: values.type || 1, // 必需字段：1=视频, 2=图片
          source: values.source || 'vod', // 必需字段：vod=阿里云VOD
          file_name: fileName, // 必需字段
          related_type: 'lesson', // 默认关联类型：课时
          related_id: selectedLessonId, // 关联ID：课时ID（UUID格式）
        };
        
        const response = await resourceService.createResource(createParams);
        
        if (response.data && response.data.id) {
          // 根据 API 文档，返回：{ code, message, data: { id, source_id, upload_address, upload_auth } }
          const resourceId = response.data.id;
          const uploadAddress = response.data.upload_address;
          const uploadAuth = response.data.upload_auth;
          
          // 如果有上传凭证和视频文件，自动上传视频
          if (uploadAddress && uploadAuth && videoFile) {
            try {
              // 解析 uploadAddress 和 uploadAuth（都是 base64 编码的 JSON 字符串）
              const decodedAddress = atob(uploadAddress);
              const addressData = JSON.parse(decodedAddress);
              
              const decodedAuth = atob(uploadAuth);
              const authData = JSON.parse(decodedAuth);
              
              // 提取 OSS 配置信息
              const endpoint = addressData.Endpoint || addressData.endpoint;
              const bucket = addressData.Bucket || addressData.bucket;
              const object = addressData.Object || addressData.object || addressData.FileName || addressData.fileName;
              
              // 提取 STS 凭证信息
              const accessKeyId = authData.AccessKeyId || authData.accessKeyId;
              const accessKeySecret = authData.AccessKeySecret || authData.accessKeySecret;
              const securityToken = authData.SecurityToken || authData.securityToken;
              
              if (endpoint && bucket && object && accessKeyId && accessKeySecret && securityToken) {
                // 使用 ali-oss SDK 上传视频文件
                const client = new OSS({
                  region: addressData.Region || addressData.region || 'cn-shanghai',
                  accessKeyId: accessKeyId,
                  accessKeySecret: accessKeySecret,
                  stsToken: securityToken,
                  bucket: bucket,
                  endpoint: endpoint,
                });
                
                // 显示上传进度
                setUploadProgress(0);
                message.info('开始上传视频文件...');
                
                // 上传文件（支持进度回调）
                const uploadResult = await client.put(object, videoFile, {
                  mime: videoFile.type || 'video/mp4',
                  progress: (p, c, t) => {
                    const percent = Math.round((c / t) * 100);
                    setUploadProgress(percent);
                  },
                });
                
                console.log('视频上传成功:', uploadResult);
                message.success('视频上传成功');
                
                // 重新加载资源列表
                await loadResources(selectedLessonId);
              } else {
                throw new Error('上传凭证信息不完整');
              }
            } catch (uploadError) {
              console.error('上传视频到阿里云VOD出错:', uploadError);
              message.warning('资源已创建，但视频上传到阿里云VOD出错: ' + (uploadError.message || '未知错误'));
            }
          } else {
            message.success('资源已创建');
          }
        } else {
          message.success('创建成功');
        }
        
        setResourceModalVisible(false);
        resourceForm.resetFields();
        setVideoFile(null);
        setUploadProgress(0);
        await loadResources(selectedLessonId);
      }
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingResource ? '更新失败' : '创建失败'));
    }
  };

  const handleVideoUpload = (file) => {
    setVideoFile(file);
    // 根据 API 文档，file_name 是必需字段，需要设置到表单中
    resourceForm.setFieldsValue({ file_name: file.name });
    // 这里可以添加文件大小、类型验证
    return false; // 阻止自动上传
  };

  const handleTableChange = (newPagination, filters, sorter) => {
    // 处理分页变化（参考分类管理页面的实现）
    // Ant Design Table 的 onChange 回调参数格式：pagination, filters, sorter
    const targetPage = newPagination.current || pagination.current;
    const targetPageSize = newPagination.pageSize || pagination.pageSize;
    
    // 更新分页状态（保持total不变，等API返回后再更新）
    setPagination({
      current: targetPage,
      pageSize: targetPageSize,
      total: pagination.total, // 保持总数不变，等API返回后再更新
    });
    
    // 加载数据，保持当前的分类筛选
    loadCourses(targetPage, targetPageSize, selectedCategory);
  };

  const handleCategoryFilter = (categoryId) => {
    setSelectedCategory(categoryId);
    setPagination(prev => ({ ...prev, current: 1 }));
    // 明确传入 categoryId 参数，确保使用最新的分类筛选（参考题库管理页面的实现）
    loadCourses(1, pagination.pageSize, categoryId);
  };

  const getCategoryNames = (categoryIds) => {
    if (!categoryIds || categoryIds.length === 0) return '-';
    return categoryIds.map(id => {
      const category = categories.find(c => c.id === id);
      return category ? category.name : id;
    }).join(', ');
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
            icon={<FolderOutlined />} 
            onClick={() => handleManageChapters(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            章节管理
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
          setCoverFile(null);
          setCoverPreview(null);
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
            label="封面图片"
            name="cover_id"
            tooltip="可以上传图片文件（自动创建资源），或输入资源ID"
          >
            <Space orientation="vertical" style={{ width: '100%' }} size="middle">
              {/* 图片上传组件 */}
              <Upload
                name="cover"
                listType="picture-card"
                showUploadList={false}
                beforeUpload={(file) => {
                  // 检查文件类型
                  const isImage = file.type.startsWith('image/');
                  if (!isImage) {
                    message.error('只能上传图片文件！');
                    return false;
                  }
                  // 检查文件大小（限制5MB）
                  const isLt5M = file.size / 1024 / 1024 < 5;
                  if (!isLt5M) {
                    message.error('图片大小不能超过5MB！');
                    return false;
                  }
                  setCoverFile(file);
                  handleCoverUpload(file);
                  return false; // 阻止自动上传
                }}
                disabled={coverUploading}
              >
                {coverPreview || coverFile ? (
                  <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                    <img 
                      src={coverPreview || (coverFile ? URL.createObjectURL(coverFile) : '')} 
                      alt="封面预览" 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    {!coverUploading && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          background: 'rgba(0,0,0,0.5)',
                          color: 'white',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          borderRadius: '0 0 0 4px',
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCoverRemove();
                        }}
                      >
                        删除
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    {coverUploading ? (
                      <>
                        <Spin />
                        <div style={{ marginTop: 8 }}>上传中...</div>
                      </>
                    ) : (
                      <>
                        <UploadOutlined />
                        <div style={{ marginTop: 8 }}>上传图片</div>
                      </>
                    )}
                  </div>
                )}
              </Upload>
            </Space>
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
                  {formatDateTime(viewingCourse.createTime)}
                </Descriptions.Item>
              </Descriptions>
        ) : null}
      </Modal>

      {/* 章节管理抽屉 */}
      <Drawer
        title={`章节管理 - ${managingCourse?.title || ''}`}
        placement="right"
        width={800}
        open={chapterDrawerVisible}
        onClose={() => {
          setChapterDrawerVisible(false);
          setManagingCourse(null);
          setChapters([]);
          setLessons({});
          setResources({});
        }}
      >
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
                                          <div style={{ display: 'flex', alignItems: 'center' }}>
                                            <PlayCircleOutlined style={{ marginRight: 8, color: '#ff4d4f' }} />
                                            <span style={{ color: '#8c8c8c', fontSize: '13px' }}>视频资源</span>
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
      </Drawer>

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
          setLessonVideoFile(null);
          setLessonUploadProgress(0);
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
            label={editingLesson ? "替换视频文件（可选）" : "视频文件"}
            name="video"
            help={editingLesson ? "上传新视频将替换现有视频资源" : undefined}
          >
            {editingLesson && resources[editingLesson.id] && resources[editingLesson.id].length > 0 && (
              <div style={{ marginBottom: 16, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    <PlayCircleOutlined style={{ marginRight: 8, color: '#ff4d4f' }} />
                    <span style={{ color: '#8c8c8c', fontSize: '13px' }}>当前视频资源</span>
                  </span>
                  <Popconfirm
                    title="确定要删除这个视频资源吗？"
                    description="删除后可以上传新视频替换"
                    onConfirm={async () => {
                      try {
                        const lessonResources = resources[editingLesson.id] || [];
                        for (const resource of lessonResources) {
                          await resourceService.deleteResource(resource.id);
                        }
                        await loadResources(editingLesson.id);
                        message.success('视频资源已删除');
                      } catch (error) {
                        console.error('删除资源失败:', error);
                        message.error('删除资源失败: ' + (error.message || '未知错误'));
                      }
                    }}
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
                </div>
              </div>
            )}
            <Dragger
              accept="video/*"
              maxCount={1}
              beforeUpload={(file) => {
                setLessonVideoFile(file);
                return false; // 阻止自动上传
              }}
              fileList={lessonVideoFile ? [lessonVideoFile] : []}
              onRemove={() => {
                setLessonVideoFile(null);
              }}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">点击或拖拽文件到此区域上传视频</p>
              <p className="ant-upload-hint">
                支持单个视频文件上传，文件将上传到阿里云VOD
                {editingLesson && "，上传新视频将替换现有视频"}
              </p>
            </Dragger>
            {lessonUploadProgress > 0 && lessonUploadProgress < 100 && (
              <Progress percent={lessonUploadProgress} style={{ marginTop: 8 }} />
            )}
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
