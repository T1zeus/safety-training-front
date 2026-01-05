import { useState, useEffect } from 'react';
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

  useEffect(() => {
    loadCategoryAndCourses();
  }, [categoryId]);

  const loadCategoryAndCourses = async () => {
    setLoading(true);
    try {
      // 从 location.state 获取分类名称，如果没有则从 API 获取
      const categoryName = location.state?.categoryName;
      
      if (categoryName) {
        setCategory({ id: categoryId, name: categoryName });
      } else {
        // 获取分类详情
        try {
          const categoryResponse = await categoryService.getCategoryDetail(categoryId);
          const categoryData = categoryResponse.data;
          setCategory({
            id: categoryData.id,
            name: categoryData.name,
          });
        } catch (error) {
          console.error('加载分类详情失败:', error);
        }
      }

      // 加载该分类下的所有课程
      await loadCourses();
    } catch (error) {
      console.error('加载分类数据失败:', error);
      message.error('加载分类数据失败');
    } finally {
      setLoading(false);
    }
  };

  const loadCourses = async () => {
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
        setCourses(mockCourses);
        for (const course of mockCourses) {
          await loadCourseStats(course.id);
        }
      } else {
        setCourses(coursesData);
        for (const course of coursesData) {
          await loadCourseStats(course.id);
        }
      }
    } catch (error) {
      console.error('加载课程列表失败:', error);
      // 使用模拟数据作为降级方案
      const mockCourses = getMockCoursesForCategory(categoryId);
      setCourses(mockCourses);
      for (const course of mockCourses) {
        await loadCourseStats(course.id);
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
        chaptersData = chaptersResponse.data.data || chaptersResponse.data.items || [];
      }

      if (chaptersData.length === 0) {
        chaptersData = getMockChaptersForCourse(courseId);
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
          lessonsData = lessonsResponse.data.data || lessonsResponse.data.items || [];
        }

        if (lessonsData.length === 0) {
          lessonsData = getMockLessonsForChapter(chapter.id);
        }

        totalLessons += lessonsData.length;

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

  // 模拟数据函数（与 Home 页面保持一致）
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
    navigate(`/course/${courseId}`);
  };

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

      {courses.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <Empty description="该分类下暂无课程" />
        </div>
      ) : (
        <div className='course-grid'>
          {courses.map(course => {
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
          })}
        </div>
      )}
    </div>
  );
}

export default CategoryDetail;

