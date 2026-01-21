import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Collapse, Tag, Spin, message, Radio, Empty, Tabs } from 'antd';
import { 
  FolderOutlined, 
  FileOutlined, 
  PlayCircleOutlined,
  FileTextOutlined,
  BookOutlined,
  FileSearchOutlined,
} from '@ant-design/icons';

import './index.less';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { resourceService } from '../../services/resource';
import Exam from '../Exam';

const { Panel } = Collapse;

function CourseDetail() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState({}); // { chapterId: [lessons] }
  const [resources, setResources] = useState({}); // { lessonId: [resources] }
  const [loading, setLoading] = useState(false);
  const [completedItems, setCompletedItems] = useState({}); // { itemId: true/false }
  const [activeTab, setActiveTab] = useState('courseware'); // 'courseware' 或 'exam'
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
    setCompletedItems({});
    // 加载新的课程数据
    loadCourseDetail();

    // 清理函数
    return () => {
      loadingRef.current = false;
    };
  }, [courseId]);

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
      console.error('加载课程详情失败:', error);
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
      console.error('加载资源列表失败:', error);
      message.error(error.message || '加载资源列表失败');
      setResources(prev => ({
        ...prev,
        [lessonId]: [],
      }));
    }
  };

  const getResourceTypeTag = (type) => {
    if (type === 1) {
      return <Tag color="green" icon={<PlayCircleOutlined />}>视频</Tag>;
    }
    return <Tag color="default" icon={<FileTextOutlined />}>文档</Tag>;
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

  const handleItemComplete = (itemId, e) => {
    e.stopPropagation();
    setCompletedItems(prev => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  if (loading) {
    return (
      <div className="course-detail">
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="course-detail">
        <Empty description="课程不存在" />
      </div>
    );
  }

  const tabItems = [
    {
      key: 'courseware',
      label: (
        <span className="tab-label">
          <BookOutlined className="tab-icon" />
          <span className="tab-text">课件</span>
        </span>
      ),
      children: (
        <div className="course-content">
          {chapters.length === 0 ? (
            <Empty description="该课程暂无内容" />
          ) : (
            <Collapse
              defaultActiveKey={[chapters[0]?.id]}
              expandIconPlacement="end"
              className="course-structure"
            >
              {chapters.map(chapter => {
                const chapterLessons = lessons[chapter.id] || [];
                return (
                  <Panel
                    key={chapter.id}
                    header={
                      <div className="panel-header">
                        <Radio
                          checked={completedItems[chapter.id] || false}
                          onClick={(e) => handleItemComplete(chapter.id, e)}
                          style={{ marginRight: 12 }}
                        />
                        <span>{chapter.title}</span>
                      </div>
                    }
                  >
                    {chapterLessons.length > 0 ? (
                      chapterLessons.map(lesson => {
                        const lessonResources = resources[lesson.id] || [];
                        return (
                          <div key={lesson.id} className="lesson-item">
                            <div className="lesson-header">
                              <Radio
                                checked={completedItems[lesson.id] || false}
                                onClick={(e) => handleItemComplete(lesson.id, e)}
                                style={{ marginRight: 12 }}
                              />
                              <span className="lesson-title">{lesson.title}</span>
                            </div>
                            {lessonResources.length > 0 && (
                              <div className="resources-list">
                                {lessonResources.map(resource => (
                                  <div
                                    key={resource.id}
                                    className={`resource-item ${resource.type === 1 ? 'resource-video' : 'resource-doc'}`}
                                    onClick={() => handleResourceClick(resource)}
                                  >
                                    {getResourceTypeTag(resource.type)}
                                    <span className="resource-title">{resource.title}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ padding: '16px 0', color: '#999', textAlign: 'center' }}>
                        该章节暂无课时
                      </div>
                    )}
                  </Panel>
                );
              })}
            </Collapse>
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
      <div className="course-detail-header">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          className="course-detail-tabs"
        />
      </div>
    </div>
  );
}

export default CourseDetail;

