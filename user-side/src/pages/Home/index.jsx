import { useState, useEffect } from 'react';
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

  useEffect(() => {
    loadCategories();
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
        responseData = response.data.data || response.data.items || [];
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      const categoriesData = responseData.map(category => ({
        id: category.id || category.name,
        name: category.name,
        order: category.order || 0,
      }));

      // Fallback to mock data if API returns empty or fails
      if (categoriesData.length === 0) {
        const mockCategories = getMockCategories();
        setCategories(mockCategories);
        // 加载模拟课程的分类数据
        for (const category of mockCategories) {
          await loadCoursesForCategory(category.id);
        }
        message.info('后端无分类数据，已加载模拟数据。');
      } else {
        setCategories(categoriesData);
        // 加载每个分类的课程
        for (const category of categoriesData) {
          await loadCoursesForCategory(category.id);
        }
      }
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      // Fallback to mock data on API error
      const mockCategories = getMockCategories();
      setCategories(mockCategories);
      // 加载模拟课程的分类数据
      for (const category of mockCategories) {
        await loadCoursesForCategory(category.id);
      }
      message.info('API加载失败，已加载模拟分类数据。');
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
        responseData = response.data.data || response.data.items || [];
      }
      
      // 转换数据格式
      const coursesData = responseData.map(course => ({
        id: course.id,
        title: course.title,
        description: course.description || '',
        coverImage: course.cover_image || 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
        categoryIds: course.category_ids || [],
      }));

      // 如果没有数据，使用模拟数据
      if (coursesData.length === 0) {
        const mockCourses = getMockCoursesForCategory(categoryId);
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: mockCourses,
        }));
        // 加载模拟课程的统计信息
        for (const course of mockCourses) {
          await loadCourseStats(course.id);
        }
      } else {
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: coursesData,
        }));
        // 加载每个课程的统计信息
        for (const course of coursesData) {
          await loadCourseStats(course.id);
        }
      }
    } catch (error) {
      console.error(`加载分类 ${categoryId} 的课程列表失败:`, error);
      // 使用模拟数据作为降级方案
      const mockCourses = getMockCoursesForCategory(categoryId);
      setCoursesByCategory(prev => ({
        ...prev,
        [categoryId]: mockCourses,
      }));
      // 加载模拟课程的统计信息
      for (const course of mockCourses) {
        await loadCourseStats(course.id);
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
        chaptersData = chaptersResponse.data.data || chaptersResponse.data.items || [];
      }

      // 如果没有章节数据，使用模拟数据
      if (chaptersData.length === 0) {
        chaptersData = getMockChaptersForCourse(courseId);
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
          lessonsData = lessonsResponse.data.data || lessonsResponse.data.items || [];
        }

        // 如果没有课时数据，使用模拟数据
        if (lessonsData.length === 0) {
          lessonsData = getMockLessonsForChapter(chapter.id);
        }

        totalLessons += lessonsData.length;

        // 统计资源数量
        for (const lesson of lessonsData) {
          const resourcesResponse = await resourceService.getResourceList({
            lesson_id: lesson.id,
            all: true,
          });
          
          let resourcesData = [];
          if (Array.isArray(resourcesResponse.data)) {
            resourcesData = resourcesResponse.data;
          } else if (resourcesResponse.data && typeof resourcesResponse.data === 'object') {
            resourcesData = resourcesResponse.data.data || resourcesResponse.data.items || [];
          }

          // 如果没有资源数据，使用模拟数据
          if (resourcesData.length === 0) {
            resourcesData = getMockResourcesForLesson(lesson.id);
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
      // 使用模拟数据作为降级方案
      const mockChapters = getMockChaptersForCourse(courseId);
      const mockLessons = mockChapters.reduce((sum, chapter) => {
        return sum + getMockLessonsForChapter(chapter.id).length;
      }, 0);
      const mockResources = mockChapters.reduce((sum, chapter) => {
        return sum + getMockLessonsForChapter(chapter.id).reduce((s, lesson) => {
          return s + getMockResourcesForLesson(lesson.id).length;
        }, 0);
      }, 0);
      
      setCourseStats(prev => ({
        ...prev,
        [courseId]: {
          chapters: mockChapters.length,
          lessons: mockLessons,
          resources: mockResources,
        },
      }));
    }
  };

  // 模拟分类数据（降级方案）
  const getMockCategories = () => {
    return [
      {
        id: '1',
        name: '安全意识培训',
        order: 1,
      },
      {
        id: '2',
        name: 'WEB知识扫盲',
        order: 2,
      },
      {
        id: '3',
        name: '信息安全技术沙龙',
        order: 3,
      },
    ];
  };

  // 根据分类ID获取模拟课程数据
  const getMockCoursesForCategory = (categoryId) => {
    const allCourses = [
      {
        id: '1',
        title: '企业网络安全意识培训',
        description: '企业网络安全意识培训课程，涵盖个人信息保护、钓鱼邮件防范等内容',
        coverImage: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
        categoryIds: ['1'],
      },
      {
        id: '2',
        title: '个人信息保护合规审计',
        description: '学习个人信息保护相关法律法规和合规审计方法',
        coverImage: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
        categoryIds: ['1'],
      },
      {
        id: '3',
        title: 'WEB安全基础',
        description: 'WEB安全基础知识培训，包括常见漏洞和防护措施',
        coverImage: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
        categoryIds: ['2'],
      },
    ];
    
    return allCourses.filter(course => 
      course.categoryIds.includes(String(categoryId))
    );
  };

  // 模拟章节数据
  const getMockChaptersForCourse = (courseId) => {
    return [
      {
        id: `${courseId}-chapter-1`,
        course_id: courseId,
        title: '第一章 网络安全基础',
        description: '介绍网络安全的基本概念和重要性',
        order: 1,
      },
      {
        id: `${courseId}-chapter-2`,
        course_id: courseId,
        title: '第二章 常见安全威胁',
        description: '了解常见的网络安全威胁和攻击方式',
        order: 2,
      },
    ];
  };

  // 模拟课时数据
  const getMockLessonsForChapter = (chapterId) => {
    return [
      {
        id: `${chapterId}-lesson-1`,
        chapter_id: chapterId,
        title: '1.1 网络安全概述',
        description: '学习网络安全的基本概念',
        order: 1,
      },
      {
        id: `${chapterId}-lesson-2`,
        chapter_id: chapterId,
        title: '1.2 安全防护措施',
        description: '了解基本的安全防护措施',
        order: 2,
      },
    ];
  };

  // 模拟资源数据
  const getMockResourcesForLesson = (lessonId) => {
    return [
      {
        id: `${lessonId}-resource-1`,
        lesson_id: lessonId,
        title: '网络安全概述视频',
        description: '详细介绍网络安全的基本概念',
        type: 1,
        source: 'vod',
        source_status: 'Normal',
      },
    ];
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
        categories.map(category => {
          const courses = coursesByCategory[category.id] || [];
          return (
            <Card
              key={category.id}
              title={category.name}
              extra={
                courses.length > 0 && (
                  <span
                    className="view-all-link"
                    onClick={() => handleViewAll(category.id, category.name)}
                  >
                    全部 &gt;
                  </span>
                )
              }
              className='course-card'
            >
              <div className='course-list'>
                {courses.length > 0 ? (
                  courses.map(course => {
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
                                <Tag color="green" style={{ marginRight: 8 }}>
                                  {stats.lessons} 个课时
                                </Tag>
                                <Tag color="orange">
                                  {stats.resources} 个资源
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
                  })
                ) : (
                  <Empty description="该分类下暂无课程" />
                )}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

export default Home;
