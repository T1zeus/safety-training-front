import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Collapse, Tag, Spin, message, Empty, Tabs, Button, Descriptions, Progress } from 'antd';
import { 
  FolderOutlined, 
  FileOutlined, 
  PlayCircleOutlined,
  FileTextOutlined,
  BookOutlined,
  FileSearchOutlined,
  ArrowLeftOutlined,
  LikeOutlined,
  HeartOutlined,
  ShareAltOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';

import './index.less';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';
import { learningRecordService } from '../../services/learningRecord';
import Exam from '../Exam';

function CourseDetail() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState({}); // { chapterId: [lessons] }
  const [resources, setResources] = useState({}); // { lessonId: [resources] }
  const [resourceProgress, setResourceProgress] = useState({}); // { resourceId: progressPercentage }
  const [courseStats, setCourseStats] = useState({ chapters: 0, lessons: 0, resources: 0 }); // 课程统计信息
  const [allResources, setAllResources] = useState([]); // 所有资源列表（扁平化，用于课程目录显示）
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('courseware'); // 'courseware' 或 'exam'
  const [expandedChapters, setExpandedChapters] = useState([]); // 展开的章节
  const loadingRef = useRef(false); // 防止重复加载

  useEffect(() => {
    // 防止重复加载
    if (loadingRef.current || !courseId) {
      return;
    }
    loadingRef.current = true;
    
    // 清理之前的状态
    setCourse(null);
    setChapters([]);
    setLessons({});
    setResources({});
    setAllResources([]);
    setCourseStats({ chapters: 0, lessons: 0, resources: 0 });
    // 加载新的课程数据
    loadCourseDetail();

    // 清理函数
    return () => {
      loadingRef.current = false;
    };
  }, [courseId]);

  // 当章节、课时、资源数据加载完成后，自动构建列表和统计
  useEffect(() => {
    if (chapters.length === 0) {
      return;
    }

    // 检查是否所有数据都已加载
    let allDataLoaded = true;
    let totalLessons = 0;
    let totalResources = 0;
    const flatResources = [];

    chapters.forEach(chapter => {
      const chapterLessons = lessons[chapter.id];
      if (chapterLessons === undefined) {
        allDataLoaded = false;
        return;
      }
      
      totalLessons += chapterLessons.length;
      
      chapterLessons.forEach(lesson => {
        const lessonResources = resources[lesson.id];
        if (lessonResources === undefined) {
          allDataLoaded = false;
          return;
        }
        
        totalResources += lessonResources.length;
        
        lessonResources.forEach(resource => {
          flatResources.push({
            ...resource,
            chapterId: chapter.id,
            chapterTitle: chapter.title,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
          });
        });
      });
    });

    // 只有当所有数据都加载完成后，才更新统计和列表
    if (allDataLoaded && chapters.length > 0) {
      setCourseStats({
        chapters: chapters.length,
        lessons: totalLessons,
        resources: totalResources,
      });
      setAllResources(flatResources);
      
      // 加载学习进度
      if (courseId) {
        loadAllResourceProgress();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters, lessons, resources, courseId]);

  const loadCourseDetail = async () => {
    if (!loadingRef.current) {
      return; // 如果不在加载状态，直接返回（防止重复调用）
    }
    setLoading(true);
    try {
      // 加载课程详情
      const courseResponse = await courseService.getCourseDetail(courseId);
      const courseData = courseResponse.data;
      if (!courseData) {
        message.error('课程不存在');
        return;
      }
      setCourse(courseData);

      // 加载章节
      await loadChapters(courseId);
    } catch (error) {
      message.error(error.message || '加载课程详情失败');
      setCourse(null);
    } finally {
      setLoading(false);
      loadingRef.current = false;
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
      
      // 统计和列表构建由useEffect自动处理
    } catch (error) {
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
        related_type: 'lesson',
        related_id: lessonId,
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
      message.error(error.message || '加载资源列表失败');
      setResources(prev => ({
        ...prev,
        [lessonId]: [],
      }));
    }
  };


  // 加载所有资源的学习进度
  const loadAllResourceProgress = async () => {
    try {
      // 获取当前登录用户信息
      const userInfo = JSON.parse(localStorage.getItem('user_info') || '{}');
      const userName = userInfo.name || userInfo.username || '';
      
      if (!userName || !courseId) {
        return;
      }

      // 获取该课程的所有学习记录
      const response = await learningRecordService.getLearningRecordList({
        course_id: courseId,
        user_name: userName,
        all: true, // 获取所有记录，不分页
        page_size: 1000, // 设置一个较大的页面大小
      });
      
      let records = [];
      if (response.data && typeof response.data === 'object') {
        records = response.data.rows || response.data.data || response.data.items || [];
      } else if (Array.isArray(response.data)) {
        records = response.data;
      }

      // 构建资源进度映射
      const progressMap = {};
      records.forEach(record => {
        const resourceId = record.resource_id;

        // 如果已完成，进度固定为100%
        if (record.completed_at) {
          progressMap[resourceId] = 100;
        } else {
          // 使用 duration（视频总时长）作为分母
          // 使用 max_position（观看最大位置）作为分子
          const maxPosition = record.max_position ?? record.current_position ?? 0;
          // 尝试从多个位置获取 duration
          let duration = record.duration ?? record.duration_seconds ?? 0;

          // 如果记录中没有 duration，从 resources 中查找
          if (duration === 0) {
            // 遍历所有课时资源
            Object.values(resources).forEach(lessonResources => {
              if (lessonResources && Array.isArray(lessonResources)) {
                const found = lessonResources.find(r => r.id === resourceId);
                if (found) {
                  duration = found.duration ?? found.duration_seconds ?? 0;
                }
              }
            });
          }

          // 最后回退到 max_position
          if (duration === 0) {
            duration = record.max_position ?? 0;
          }

          if (duration > 0) {
            const progress = Math.min(100, Math.round((maxPosition / duration) * 100));
            progressMap[resourceId] = progress;
          }
        }
      });

      setResourceProgress(progressMap);
    } catch (error) {
      // 静默处理错误，不影响页面显示
    }
  };

  // 格式化时长（秒转时分秒，精确到秒）
  const formatDuration = (seconds) => {
    if (!seconds && seconds !== 0) return '';
    // 取整到秒，去掉小数部分
    const totalSeconds = Math.floor(seconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  };

  // 获取资源图标
  const getResourceIcon = (type) => {
    if (type === 1) {
      return <PlayCircleOutlined style={{ color: '#ff4d4f', fontSize: '16px' }} />;
    }
    return <FileTextOutlined style={{ color: '#ff4d4f', fontSize: '16px' }} />;
  };

  // 开始学习（优先跳转到第一个未完成的视频资源，如果没有则跳转到第一个视频资源）
  const handleStartLearning = () => {
    if (allResources.length === 0) {
      message.info('该课程暂无内容');
      return;
    }

    // 优先找第一个未完成的视频资源
    const firstIncompleteVideo = allResources.find(r => {
      if (r.type !== 1) return false; // 只找视频资源
      const progress = resourceProgress[r.id] || 0;
      return progress < 100; // 未完成
    });

    if (firstIncompleteVideo) {
      // 跳转到第一个未完成的视频
      navigate(`/player/resource/${firstIncompleteVideo.id}`);
    } else {
      // 如果都完成了，找第一个视频资源
      const firstVideoResource = allResources.find(r => r.type === 1);
      if (firstVideoResource) {
        navigate(`/player/resource/${firstVideoResource.id}`);
      } else {
        message.info('该课程暂无视频内容');
      }
    }
  };

  const handleResourceClick = (resource) => {
    if (resource.type === 1) {
      // 视频资源，跳转到播放页
      navigate(`/player/resource/${resource.id}`);
    } else {
      // 文档资源，可以预览或下载
      message.info('文档预览功能开发中');
    }
  };


  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!course) {
    return <Empty description="课程不存在" />;
  }

  const courseCoverImage = course.cover_image || course.cover_url || '';
  const courseTitle = course.title || '课程';

  const tabItems = [
    {
      key: 'courseware',
      label: (
        <span className="tab-label">
          <BookOutlined className="tab-icon" />
          <span className="tab-text">课程</span>
        </span>
      ),
      children: (
        <div className="course-content">
          {chapters.length === 0 ? (
            <Empty description="该课程暂无内容" />
          ) : (
            <Collapse
              activeKey={expandedChapters}
              onChange={(keys) => setExpandedChapters(keys)}
              className="course-directory-collapse"
              items={chapters
                .map(chapter => {
                  const chapterLessons = lessons[chapter.id] || [];

                  // 过滤掉没有资源的课时
                  const validLessons = chapterLessons.filter(lesson => {
                    const lessonResources = resources[lesson.id] || [];
                    return lessonResources.length > 0;
                  });

                  // 如果章节下没有有效的课时，返回 null
                  if (validLessons.length === 0) {
                    return null;
                  }

                  return {
                    key: chapter.id,
                    label: <span className="chapter-title-text">{chapter.title}</span>,
                    className: 'chapter-collapse-panel',
                    children: (
                      <>
                        {validLessons.map(lesson => {
                          const lessonResources = resources[lesson.id] || [];

                          if (lessonResources.length === 0) {
                            return null;
                          }

                          return (
                            <div key={lesson.id} className="lesson-section">
                              <div className="resources-list">
                                {lessonResources.map(resource => {
                                  const progress = resourceProgress[resource.id] || 0;
                                  const isCompleted = progress >= 100;
                                  const duration = resource.duration || resource.duration_seconds || 0;

                                  return (
                                    <div
                                      key={resource.id}
                                      className={`resource-item ${resource.type === 1 ? 'resource-video' : 'resource-doc'}`}
                                      onClick={() => handleResourceClick(resource)}
                                    >
                                      <div className="resource-content">
                                        <span className="lesson-title">{lesson.title}</span>
                                        {getResourceIcon(resource.type)}
                                        {duration > 0 && (
                                          <span className="resource-duration">{formatDuration(duration)}</span>
                                        )}
                                      </div>
                                      <div className="resource-progress">
                                        {isCompleted && (
                                          <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '16px', marginRight: '8px' }} />
                                        )}
                                        {progress > 0 && (
                                          <>
                                            <Progress
                                              percent={progress}
                                              showInfo={false}
                                              strokeColor={{
                                                '0%': '#1890ff',
                                                '100%': '#096dd9',
                                              }}
                                              style={{ width: '120px', marginRight: '8px' }}
                                            />
                                            <span className="progress-text">{progress}%</span>
                                          </>
                                        )}
                                        {progress === 0 && <span className="progress-text">0%</span>}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    ),
                  };
                })
                .filter(item => item !== null)}
            />
          )}
        </div>
      ),
    },
    {
      key: 'exam',
      label: (
        <span className="tab-label">
          <FileSearchOutlined className="tab-icon" />
          <span className="tab-text">考试</span>
        </span>
      ),
      children: <Exam courseId={courseId} />,
    },
  ];

  return (
    <div className="course-detail">
      {/* 返回按钮 */}
      <div className="back-header">
        <Button 
          type="text" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate(-1)}
          className="back-button"
        >
          返回
        </Button>
      </div>

      {/* 课程头部信息 */}
      <div className="course-header">
        <div className="course-cover-section">
          {courseCoverImage ? (
            <img 
              src={courseCoverImage} 
              alt={courseTitle}
              className="course-cover-image"
            />
          ) : (
            <div className="course-cover-placeholder">
              <BookOutlined style={{ fontSize: '48px', color: '#8c8c8c' }} />
            </div>
          )}
        </div>
        <div className="course-info-section">
          <h2 className="course-name">{courseTitle}</h2>
          <div className="course-stats">
            <Descriptions column={2} size="small" className="course-stats-desc">
              <Descriptions.Item label="课时数">{courseStats.lessons || 0}</Descriptions.Item>
            </Descriptions>
          </div>
          <div className="course-actions">
            <Button 
              type="primary" 
              size="large"
              onClick={handleStartLearning}
              className="start-learning-btn"
            >
              开始学习
            </Button>
          </div>
        </div>
      </div>

      {/* 标签页内容 */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        className="course-detail-tabs"
      />
    </div>
  );
}

export default CourseDetail;

