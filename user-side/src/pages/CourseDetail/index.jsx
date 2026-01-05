import { useState, useEffect } from 'react';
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

  useEffect(() => {
    if (courseId) {
      loadCourseDetail();
    }
  }, [courseId]);

  const loadCourseDetail = async () => {
    setLoading(true);
    try {
      // 加载课程详情
      const courseResponse = await courseService.getCourseDetail(courseId);
      let courseData = courseResponse.data;
      if (!courseData) {
        courseData = getMockCourse(courseId);
      }
      setCourse(courseData);

      // 加载章节
      await loadChapters(courseId);
    } catch (error) {
      console.error('加载课程详情失败:', error);
      message.error('加载课程详情失败');
      // 使用模拟数据
      setCourse(getMockCourse(courseId));
      await loadChapters(courseId);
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
        responseData = response.data.data || response.data.items || [];
      }
      
      // 如果没有数据，使用模拟数据
      if (responseData.length === 0) {
        responseData = getMockChapters(courseId);
      }
      
      setChapters(responseData);
      
      // 加载每个章节的课时
      for (const chapter of responseData) {
        await loadLessons(chapter.id);
      }
    } catch (error) {
      console.error('加载章节列表失败:', error);
      const mockChapters = getMockChapters(courseId);
      setChapters(mockChapters);
      for (const chapter of mockChapters) {
        await loadLessons(chapter.id);
      }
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
        responseData = response.data.data || response.data.items || [];
      }
      
      // 如果没有数据，使用模拟数据
      if (responseData.length === 0) {
        responseData = getMockLessons(chapterId);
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
      const mockLessons = getMockLessons(chapterId);
      setLessons(prev => ({
        ...prev,
        [chapterId]: mockLessons,
      }));
      for (const lesson of mockLessons) {
        await loadResources(lesson.id);
      }
    }
  };

  const loadResources = async (lessonId) => {
    try {
      const response = await resourceService.getResourceList({
        lesson_id: lessonId,
        all: true,
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.data || response.data.items || [];
      }
      
      // 如果没有数据，使用模拟数据
      if (responseData.length === 0) {
        responseData = getMockResources(lessonId);
      }
      
      setResources(prev => ({
        ...prev,
        [lessonId]: responseData,
      }));
    } catch (error) {
      console.error('加载资源列表失败:', error);
      const mockResources = getMockResources(lessonId);
      setResources(prev => ({
        ...prev,
        [lessonId]: mockResources,
      }));
    }
  };

  // 模拟数据
  const getMockCourse = (courseId) => {
    return {
      id: courseId,
      title: '企业网络安全意识培训',
      description: '企业网络安全意识培训课程，涵盖个人信息保护、钓鱼邮件防范等内容',
      cover_image: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
    };
  };

  const getMockChapters = (courseId) => {
    return [
      {
        id: `${courseId}-chapter-1`,
        course_id: courseId,
        title: '课程导学',
        description: '课程导学内容',
        order: 1,
      },
      {
        id: `${courseId}-chapter-2`,
        course_id: courseId,
        title: '第一部分 OSI安全框架',
        description: '第一部分内容',
        order: 2,
      },
      {
        id: `${courseId}-chapter-3`,
        course_id: courseId,
        title: '第二部分 安全机制',
        description: '第二部分内容',
        order: 3,
      },
    ];
  };

  const getMockLessons = (chapterId) => {
    if (chapterId.includes('chapter-1')) {
      return [
        {
          id: `${chapterId}-lesson-1`,
          chapter_id: chapterId,
          title: '分类分级的教学资源推荐',
          description: '教学资源推荐',
          order: 1,
        },
        {
          id: `${chapterId}-lesson-2`,
          chapter_id: chapterId,
          title: '全课程导学视频',
          description: '全课程导学',
          order: 2,
        },
      ];
    }
    return [
      {
        id: `${chapterId}-lesson-1`,
        chapter_id: chapterId,
        title: '第一部分导学',
        description: '第一部分导学内容',
        order: 1,
      },
    ];
  };

  const getMockResources = (lessonId) => {
    if (lessonId.includes('lesson-1') && lessonId.includes('chapter-1')) {
      return [
        {
          id: `${lessonId}-resource-1`,
          lesson_id: lessonId,
          title: '分类分级的教学资源推荐表',
          type: 2, // 文档
          source: 'file',
          source_status: 'Normal',
        },
      ];
    }
    if (lessonId.includes('lesson-2') && lessonId.includes('chapter-1')) {
      return [
        {
          id: `${lessonId}-resource-1`,
          lesson_id: lessonId,
          title: '导学视频(该视频在第七期录制,第八期评分规则已优化)',
          type: 1, // 视频
          source: 'vod',
          source_status: 'Normal',
        },
        {
          id: `${lessonId}-resource-2`,
          lesson_id: lessonId,
          title: '全课程思维导图',
          type: 2, // 文档
          source: 'file',
          source_status: 'Normal',
        },
      ];
    }
    return [
      {
        id: `${lessonId}-resource-1`,
        lesson_id: lessonId,
        title: '第一部分导学视频',
        type: 1, // 视频
        source: 'vod',
        source_status: 'Normal',
      },
    ];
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
              expandIconPosition="end"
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

      <div className="course-tab-content">
        {tabItems.find(item => item.key === activeTab)?.children}
      </div>
    </div>
  );
}

export default CourseDetail;

