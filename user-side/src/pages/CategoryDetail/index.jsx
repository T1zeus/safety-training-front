import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Card, message, Spin, Tag, Empty, Button } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';

import './index.less';
import { categoryService } from '../../services/category';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';

const { Meta } = Card;

function CategoryDetail() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [category, setCategory] = useState(null);
  const [courses, setCourses] = useState([]);
  const [courseStats, setCourseStats] = useState({});
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false); // 防止重复加载

  useEffect(() => {
    // 防止重复加载
    if (loadingRef.current) {
      return;
    }
    if (!categoryId) {
      return;
    }
    
    loadingRef.current = true;
    loadCategoryAndCourses();

    // 清理函数
    return () => {
      loadingRef.current = false;
    };
  }, [categoryId, location.pathname]);

  const loadCategoryAndCourses = async () => {
    setLoading(true);
    try {
      // 从 location.state 获取分类信息，如果没有则从 API 获取
      const categoryName = location.state?.categoryName;
      const stateCategoryId = location.state?.categoryId;
      
      let actualCategoryId = categoryId; // 默认使用 URL 参数中的 categoryId
      
      if (categoryName && stateCategoryId) {
        // 如果 state 中有分类信息，使用 state 中的 ID（更准确）
        actualCategoryId = stateCategoryId;
        setCategory({ id: actualCategoryId, name: categoryName });
      } else {
        // 获取分类详情，确保使用正确的分类 ID
        try {
          const categoryResponse = await categoryService.getCategoryDetail(categoryId);
          const categoryData = categoryResponse.data;
          actualCategoryId = categoryData.id || categoryId; // 优先使用 API 返回的 ID
          setCategory({
            id: actualCategoryId,
            name: categoryData.name,
          });
        } catch (error) {
          console.error('加载分类详情失败:', error);
          // 如果获取失败，使用 URL 参数和 state 中的信息
          if (categoryName) {
            setCategory({ id: categoryId, name: categoryName });
          }
        }
      }

      // 加载该分类下的所有课程，使用实际的分类 ID
      await loadCourses(actualCategoryId);
    } catch (error) {
      console.error('加载分类数据失败:', error);
      message.error('加载分类数据失败');
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  const loadCourses = async (actualCategoryId = categoryId) => {
    try {
      const response = await courseService.getCourseList({
        category_id: actualCategoryId,
        all: true,
        sort: '-created_at',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 转换数据格式并过滤出属于当前分类的课程
      const coursesDataBeforeFilter = responseData.map(course => {
        // 处理分类ID
        // 后端可能返回 categories（对象数组）或 category_ids（ID数组）
        let categoryIds = [];
        
        // 优先处理 categories 字段（对象数组）
        if (course.categories && Array.isArray(course.categories)) {
          // 从 categories 对象数组中提取 id
          categoryIds = course.categories
            .map(cat => cat.id || cat.category_id)
            .filter(id => id)
            .map(id => String(id));
        } 
        // 如果没有 categories，尝试使用 category_ids
        else if (course.category_ids) {
          if (Array.isArray(course.category_ids)) {
            categoryIds = course.category_ids.map(id => String(id)).filter(id => id);
          } else if (typeof course.category_ids === 'string') {
            try {
              const parsed = JSON.parse(course.category_ids);
              categoryIds = Array.isArray(parsed) 
                ? parsed.map(id => String(id)).filter(id => id)
                : [String(course.category_ids)];
            } catch (e) {
              categoryIds = [String(course.category_ids)];
            }
          }
        }
        
        return {
          id: course.id,
          title: course.title,
          description: course.description || '',
          coverImage: course.cover_image || course.cover_url || 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
          categoryIds: categoryIds,
        };
      });
      
      const actualCategoryIdStr = String(actualCategoryId);
      
      const coursesData = coursesDataBeforeFilter.filter(course => {
        // 过滤出属于当前分类的课程
        // actualCategoryId 可能是 UUID 或 name，需要同时匹配
        return course.categoryIds.some(cid => 
          String(cid) === actualCategoryIdStr || 
          String(cid) === String(actualCategoryId)
        );
      });

      setCourses(coursesData);
      for (const course of coursesData) {
        await loadCourseStats(course.id);
      }
    } catch (error) {
      console.error('加载课程列表失败:', error);
      
      // 如果是404错误，可能是后端在没有数据时返回404，视为空数据
      if (error.status === 404) {
        console.warn('后端返回404，可能是没有课程数据');
        setCourses([]);
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
        message.error(error.message || '加载课程列表失败');
        setCourses([]);
      }
    }
  };

  const loadCourseStats = async (courseId) => {
    try {
      const chaptersResponse = await chapterService.getChapterList({
        course_id: courseId,
        all: true,
        sort: 'order',
      });
      
      let chaptersData = [];
      if (Array.isArray(chaptersResponse.data)) {
        chaptersData = chaptersResponse.data;
      } else if (chaptersResponse.data && typeof chaptersResponse.data === 'object') {
        // 支持多种后端数据结构
        chaptersData = chaptersResponse.data.rows || chaptersResponse.data.data || chaptersResponse.data.items || [];
      }

      let totalLessons = 0;
      let totalResources = 0;

      for (const chapter of chaptersData) {
        const lessonsResponse = await lessonService.getLessonList({
          chapter_id: chapter.id,
          all: true,
          sort: 'order',
        });
        
        let lessonsData = [];
        if (Array.isArray(lessonsResponse.data)) {
          lessonsData = lessonsResponse.data;
        } else if (lessonsResponse.data && typeof lessonsResponse.data === 'object') {
          // 支持多种后端数据结构
          lessonsData = lessonsResponse.data.rows || lessonsResponse.data.data || lessonsResponse.data.items || [];
        }

        totalLessons += lessonsData.length;

        for (const lesson of lessonsData) {
          const resourcesResponse = await resourceService.getResourceList({
            related_type: 'lesson',
            related_id: lesson.id,
            all: true,
          });
          
          let resourcesData = [];
          if (Array.isArray(resourcesResponse.data)) {
            resourcesData = resourcesResponse.data;
          } else if (resourcesResponse.data && typeof resourcesResponse.data === 'object') {
            // 支持多种后端数据结构
            resourcesData = resourcesResponse.data.rows || resourcesResponse.data.data || resourcesResponse.data.items || [];
          }

          totalResources += resourcesData.length;
        }
      }

      setCourseStats(prev => ({
        ...prev,
        [courseId]: {
          chapters: chaptersData.length,
          lessons: totalLessons,
          resources: totalResources,
        },
      }));
    } catch (error) {
      console.error(`加载课程 ${courseId} 统计信息失败:`, error);
      // 不显示错误消息，避免干扰用户体验，只在控制台记录
      setCourseStats(prev => ({
        ...prev,
        [courseId]: {
          chapters: 0,
          lessons: 0,
          resources: 0,
        },
      }));
    }
  };

  const getCourseProgress = (courseId) => {
    const progressKey = `course_progress_${courseId}`;
    const savedProgress = localStorage.getItem(progressKey);
    if (savedProgress) {
      try {
        const progress = JSON.parse(savedProgress);
        return progress.progress || 0;
      } catch (error) {
        return 0;
      }
    }
    return 0;
  };

  const handleCourseClick = (courseId) => {
    navigate(`/course/${courseId}`);
  };

  // 判断课程是否有章节、课时和资源（有视频可看）
  const hasValidContent = (courseId) => {
    const stats = courseStats[courseId] || { chapters: 0, lessons: 0, resources: 0 };
    // 只有当有章节、有课时且有资源时才认为有有效内容
    return stats.chapters > 0 && stats.lessons > 0 && stats.resources > 0;
  };

  // 过滤出有有效内容的课程
  const getValidCourses = (courses) => {
    return courses.filter(course => hasValidContent(course.id));
  };

  // 获取有效课程列表
  const validCourses = getValidCourses(courses);

  if (loading) {
    return (
      <div className='category-detail'>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className='category-detail'>
      <div className="category-header">
        <Button 
          type="text" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/')}
          className="back-button"
        >
          返回首页
        </Button>
        <h1 className="category-title">{category?.name || '分类详情'}</h1>
      </div>

      {validCourses.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <Empty description="该分类下暂无课程" />
        </div>
      ) : (
        <div className='course-grid'>
          {validCourses.map(course => {
            const progress = getCourseProgress(course.id);
            const stats = courseStats[course.id] || { chapters: 0, lessons: 0, resources: 0 };
            
            return (
              <Card
                key={course.id}
                className='course-item'
                hoverable
                onClick={() => handleCourseClick(course.id)}
                cover={
                  <img
                    draggable={false}
                    alt={course.title}
                    src={course.coverImage}
                    style={{ 
                      width: '100%', 
                      height: '200px', 
                      objectFit: 'cover' 
                    }}
                  />
                }
              >
                <Meta
                  title={course.title}
                  description={
                    <div>
                      <div style={{ 
                        marginBottom: 12, 
                        color: '#666',
                        fontSize: '13px',
                        lineHeight: '1.6',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        minHeight: '40px',
                      }}>
                        {course.description || '暂无描述'}
                      </div>
                      <div style={{ marginBottom: 8, fontSize: '12px' }}>
                        <Tag color="blue" style={{ marginRight: 8 }}>
                          {stats.chapters} 个章节
                        </Tag>
                        <Tag color="green">
                          {stats.lessons} 个课时
                        </Tag>
                      </div>
                      {progress > 0 && (
                        <div style={{ 
                          fontSize: '12px', 
                          color: '#1890ff',
                          marginTop: 8,
                        }}>
                          学习进度：{progress}%
                        </div>
                      )}
                    </div>
                  }
                />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CategoryDetail;

