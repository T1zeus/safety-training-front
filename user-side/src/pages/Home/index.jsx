import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, message, Spin, Tag, Empty } from 'antd';

import './index.less';
import { categoryService } from '../../services/category';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';

const { Meta } = Card;

function Home() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [coursesByCategory, setCoursesByCategory] = useState({}); // { categoryId: [courses] }
  const [courseStats, setCourseStats] = useState({}); // { courseId: { chapters, lessons, resources } }
  const [loading, setLoading] = useState(false);
  const hasLoadedRef = useRef(false); // 防止重复加载

  useEffect(() => {
    // 防止重复加载
    if (hasLoadedRef.current) {
      return;
    }
    hasLoadedRef.current = true;
    loadCategories();

    // 清理函数
    return () => {
      hasLoadedRef.current = false;
    };
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    try {
      // 获取所有分类（不分页）
      const response = await categoryService.getCategoryList({
        all: true,
        sort: 'order', // 按排序顺序排序
      });
      
      // 处理响应数据
      let responseData = [];
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      const categoriesData = responseData.map(category => ({
        id: category.id || category.name,
        name: category.name,
        order: category.order || 0,
      }));

      setCategories(categoriesData);
      // 加载每个分类的课程
      for (const category of categoriesData) {
        await loadCoursesForCategory(category.id);
      }
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  const loadCoursesForCategory = async (categoryId) => {
    try {
      const response = await courseService.getCourseList({
        category_id: categoryId,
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
      
      // 转换数据格式
      const coursesData = responseData.map(course => {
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

      setCoursesByCategory(prev => ({
        ...prev,
        [categoryId]: coursesData,
      }));
      // 加载每个课程的统计信息
      for (const course of coursesData) {
        await loadCourseStats(course.id);
      }
    } catch (error) {
      console.error(`加载分类 ${categoryId} 的课程列表失败:`, error);
      
      // 如果是404错误，可能是后端在没有数据时返回404，视为空数据
      if (error.status === 404) {
        console.warn(`后端返回404，分类 ${categoryId} 可能没有课程数据`);
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: [],
        }));
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
        message.error(error.message || `加载分类 ${categoryId} 的课程列表失败`);
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: [],
        }));
      }
    }
  };

  const loadCourseStats = async (courseId) => {
    try {
      // 加载章节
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

      // 统计课时和资源数量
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

        // 统计资源数量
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
    // 跳转到课程详情页面
    navigate(`/course/${courseId}`);
  };

  const handleViewAll = (categoryId, categoryName) => {
    // 跳转到分类详情页面，显示该分类下的所有课程
    // 使用 state 传递分类信息，或者使用 URL 参数
    navigate(`/category/${categoryId}`, { 
      state: { 
        categoryName,
        categoryId 
      } 
    });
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

  // 判断分类是否有有效课程（有章节、有课时且有资源）
  const hasValidCourses = (categoryId) => {
    const courses = coursesByCategory[categoryId] || [];
    const validCourses = getValidCourses(courses);
    return validCourses.length > 0;
  };

  if (loading) {
    return (
      <div className='home'>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className='home'>
      {categories.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          暂无分类数据
        </div>
      ) : (
        categories
          .filter(category => {
            // 只显示有有效课程（有章节且有课时）的分类
            return hasValidCourses(category.id);
          })
          .map(category => {
            const courses = coursesByCategory[category.id] || [];
            const validCourses = getValidCourses(courses);
            
            return (
              <div key={category.id} className='category-section'>
                <div className='category-header'>
                  <h2 className='category-title'>{category.name}</h2>
                  {validCourses.length > 0 && (
                    <span
                      className="view-all-link"
                      onClick={() => handleViewAll(category.id, category.name)}
                    >
                      全部 &gt;
                    </span>
                  )}
                </div>
                <div className='course-list'>
                  {validCourses.length > 0 ? (
                    validCourses.map(course => {
                      const progress = getCourseProgress(course.id);
                      const stats = courseStats[course.id] || { chapters: 0, lessons: 0, resources: 0 };
                      
                      return (
                        <Card
                          key={course.id}
                          className='course-item'
                          hoverable
                          onClick={() => handleCourseClick(course.id)}
                          cover={
                            <div style={{ 
                              position: 'relative',
                              width: '100%',
                              height: '220px',
                              overflow: 'hidden',
                              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                            }}>
                              <img
                                draggable={false}
                                alt={course.title}
                                src={course.coverImage}
                                style={{ 
                                  width: '100%', 
                                  height: '100%', 
                                  objectFit: 'cover',
                                  display: 'block'
                                }}
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            </div>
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
                                <div style={{ 
                                  marginBottom: 12, 
                                  fontSize: '12px',
                                  display: 'flex',
                                  gap: '8px',
                                  flexWrap: 'wrap'
                                }}>
                                  <Tag 
                                    color="blue" 
                                    style={{ 
                                      margin: 0,
                                      borderRadius: '12px',
                                      padding: '2px 10px',
                                      border: 'none',
                                      background: 'linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%)',
                                      color: '#1890ff',
                                      fontWeight: 500
                                    }}
                                  >
                                    {stats.chapters} 个章节
                                  </Tag>
                                  <Tag 
                                    color="green"
                                    style={{ 
                                      margin: 0,
                                      borderRadius: '12px',
                                      padding: '2px 10px',
                                      border: 'none',
                                      background: 'linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%)',
                                      color: '#52c41a',
                                      fontWeight: 500
                                    }}
                                  >
                                    {stats.lessons} 个课时
                                  </Tag>
                                </div>
                                {progress > 0 && (
                                  <div style={{ marginTop: 8 }}>
                                    <div style={{ 
                                      fontSize: '12px', 
                                      color: '#595959',
                                      marginBottom: 4,
                                      fontWeight: 500
                                    }}>
                                      学习进度：{progress}%
                                    </div>
                                    <div style={{
                                      width: '100%',
                                      height: '6px',
                                      background: '#f0f0f0',
                                      borderRadius: '3px',
                                      overflow: 'hidden'
                                    }}>
                                      <div style={{
                                        width: `${progress}%`,
                                        height: '100%',
                                        background: 'linear-gradient(90deg, #1890ff 0%, #096dd9 100%)',
                                        borderRadius: '3px',
                                        transition: 'width 0.3s ease'
                                      }} />
                                    </div>
                                  </div>
                                )}
                              </div>
                            }
                          />
                        </Card>
                      );
                    })
                  ) : null}
                </div>
              </div>
            );
          })
      )}
    </div>
  );
}

export default Home;
