import { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Breadcrumb, Checkbox, Button, Select, Spin, message } from 'antd';
import {
  ArrowLeftOutlined,
} from '@ant-design/icons';

import './index.less';
import { resourceService } from '../../services/resource';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';

const VideoPlayer = () => {
  const { resourceId } = useParams();
  const navigate = useNavigate();
  const playerRef = useRef(null);
  const playerInstance = useRef(null);
  const progressTimer = useRef(null);

  const [courseInfo, setCourseInfo] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState({}); // { chapterId: [lessons] }
  const [resources, setResources] = useState({}); // { lessonId: [resources] }
  const [currentResource, setCurrentResource] = useState(null);
  const [currentChapter, setCurrentChapter] = useState(null);
  const [currentLesson, setCurrentLesson] = useState(null);
  const [currentCourseId, setCurrentCourseId] = useState(null);
  const [lastProgress, setLastProgress] = useState(0);
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resourceId) {
      loadResourceDetail();
    }
  }, [resourceId]);

  useEffect(() => {
    if (currentResource && currentResource.type === 1) {
      if (playerInstance.current) {
        try {
          playerInstance.current.dispose();
        } catch (e) {
          console.error('销毁播放器失败:', e);
        }
        playerInstance.current = null;
      }
      loadVideoProgress();
      // 延迟更长时间，确保 DOM 已经渲染
      setTimeout(() => {
        loadScript();
      }, 300);
    }
    return () => {
      if (playerInstance.current) {
        try {
          playerInstance.current.dispose();
        } catch (e) {
          console.error('清理播放器失败:', e);
        }
        playerInstance.current = null;
      }
      if (progressTimer.current) {
        clearInterval(progressTimer.current);
        progressTimer.current = null;
      }
    };
  }, [currentResource]);

  const loadResourceDetail = async () => {
    setLoading(true);
    try {
      // 加载资源详情
      const resourceResponse = await resourceService.getResourceDetail(resourceId);
      let resourceData = resourceResponse.data;
      
      if (!resourceData) {
        // 使用模拟数据
        resourceData = getMockResource(resourceId);
      }

      setCurrentResource(resourceData);
      
      // 通过 lesson_id 找到课程ID
      const lessonId = resourceData.lesson_id;
      if (lessonId) {
        await loadLessonAndCourse(lessonId);
      }
    } catch (error) {
      console.error('加载资源详情失败:', error);
      message.error('加载资源详情失败');
      // 使用模拟数据
      const mockResource = getMockResource(resourceId);
      setCurrentResource(mockResource);
      if (mockResource.lesson_id) {
        await loadLessonAndCourse(mockResource.lesson_id);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadLessonAndCourse = async (lessonId) => {
    try {
      // 加载课时详情
      const lessonResponse = await lessonService.getLessonDetail(lessonId);
      let lessonData = lessonResponse.data;
      
      if (!lessonData) {
        lessonData = getMockLesson(lessonId);
      }

      setCurrentLesson(lessonData);

      const chapterId = lessonData.chapter_id;
      if (chapterId) {
        // 加载章节详情
        const chapterResponse = await chapterService.getChapterDetail(chapterId);
        let chapterData = chapterResponse.data;
        
        if (!chapterData) {
          chapterData = getMockChapter(chapterId);
        }

        setCurrentChapter(chapterData);

        const courseId = chapterData.course_id;
        if (courseId) {
          setCurrentCourseId(courseId);
          // 加载课程详情和完整结构
          await loadCourseStructure(courseId);
        }
      }
    } catch (error) {
      console.error('加载课时和课程信息失败:', error);
      // 使用模拟数据
      const mockLesson = getMockLesson(lessonId);
      setCurrentLesson(mockLesson);
      if (mockLesson.chapter_id) {
        const mockChapter = getMockChapter(mockLesson.chapter_id);
        setCurrentChapter(mockChapter);
        if (mockChapter.course_id) {
          setCurrentCourseId(mockChapter.course_id);
          await loadCourseStructure(mockChapter.course_id);
        }
      }
    }
  };

  const loadCourseStructure = async (courseId) => {
    try {
      // 加载课程详情
      const courseResponse = await courseService.getCourseDetail(courseId);
      let courseData = courseResponse.data;
      if (!courseData) {
        courseData = getMockCourse(courseId);
      }
      setCourseInfo(courseData);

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

      if (chaptersData.length === 0) {
        chaptersData = getMockChapters(courseId);
      }

      setChapters(chaptersData);

      // 加载每个章节的课时和资源
      for (const chapter of chaptersData) {
        await loadLessonsForChapter(chapter.id);
      }
    } catch (error) {
      console.error('加载课程结构失败:', error);
      const mockCourse = getMockCourse(courseId);
      setCourseInfo(mockCourse);
      const mockChapters = getMockChapters(courseId);
      setChapters(mockChapters);
      for (const chapter of mockChapters) {
        await loadLessonsForChapter(chapter.id);
      }
    }
  };

  const loadLessonsForChapter = async (chapterId) => {
    try {
      const response = await lessonService.getLessonList({
        chapter_id: chapterId,
        all: true,
        sort: 'order',
      });
      
      let lessonsData = [];
      if (Array.isArray(response.data)) {
        lessonsData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        lessonsData = response.data.data || response.data.items || [];
      }

      if (lessonsData.length === 0) {
        lessonsData = getMockLessons(chapterId);
      }

      setLessons(prev => ({
        ...prev,
        [chapterId]: lessonsData,
      }));

      // 加载每个课时的资源
      for (const lesson of lessonsData) {
        await loadResourcesForLesson(lesson.id);
      }
    } catch (error) {
      console.error('加载课时列表失败:', error);
      const mockLessons = getMockLessons(chapterId);
      setLessons(prev => ({
        ...prev,
        [chapterId]: mockLessons,
      }));
      for (const lesson of mockLessons) {
        await loadResourcesForLesson(lesson.id);
      }
    }
  };

  const loadResourcesForLesson = async (lessonId) => {
    try {
      const response = await resourceService.getResourceList({
        lesson_id: lessonId,
        all: true,
      });
      
      let resourcesData = [];
      if (Array.isArray(response.data)) {
        resourcesData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        resourcesData = response.data.data || response.data.items || [];
      }

      if (resourcesData.length === 0) {
        resourcesData = getMockResources(lessonId);
      }

      setResources(prev => ({
        ...prev,
        [lessonId]: resourcesData,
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
  const getMockResource = (resourceId) => {
    return {
      id: resourceId,
      lesson_id: '1-chapter-1-lesson-1',
      title: '导学视频',
      type: 1,
      source: 'vod',
      source_id: 'mock-video-id',
      source_status: 'Normal',
    };
  };

  const getMockLesson = (lessonId) => {
    return {
      id: lessonId,
      chapter_id: '1-chapter-1',
      title: '全课程导学视频',
    };
  };

  const getMockChapter = (chapterId) => {
    return {
      id: chapterId,
      course_id: '1',
      title: '课程导学',
    };
  };

  const getMockCourse = (courseId) => {
    return {
      id: courseId,
      title: '企业网络安全意识培训',
    };
  };

  const getMockChapters = (courseId) => {
    return [
      {
        id: `${courseId}-chapter-1`,
        course_id: courseId,
        title: '课程导学',
        order: 1,
      },
      {
        id: `${courseId}-chapter-2`,
        course_id: courseId,
        title: '第一部分 OSI安全框架',
        order: 2,
      },
      {
        id: `${courseId}-chapter-3`,
        course_id: courseId,
        title: '第二部分 安全机制',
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
          order: 1,
        },
        {
          id: `${chapterId}-lesson-2`,
          chapter_id: chapterId,
          title: '全课程导学视频',
          order: 2,
        },
      ];
    }
    return [
      {
        id: `${chapterId}-lesson-1`,
        chapter_id: chapterId,
        title: '第一部分导学',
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
          type: 2,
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
          type: 1,
          source: 'vod',
          source_status: 'Normal',
        },
        {
          id: `${lessonId}-resource-2`,
          lesson_id: lessonId,
          title: '全课程思维导图',
          type: 2,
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
        type: 1,
        source: 'vod',
        source_status: 'Normal',
      },
    ];
  };

  const loadVideoProgress = () => {
    if (!currentResource) return;
    const progressKey = `resource_progress_${currentResource.id}`;
    const savedProgress = localStorage.getItem(progressKey);
    if (savedProgress) {
      try {
        const progress = JSON.parse(savedProgress);
        setLastProgress(progress.progress || 0);
      } catch (error) {
        setLastProgress(0);
      }
    } else {
      setLastProgress(0);
    }
  };

  const loadScript = () => {
    // 确保 DOM 元素存在
    if (!playerRef.current && !document.getElementById('player-container')) {
      console.warn('播放器容器尚未准备好，延迟初始化');
      setTimeout(() => {
        loadScript();
      }, 100);
      return;
    }

    if (window.Aliplayer) {
      initPlayer();
      return;
    }

    // 检查脚本是否已经在加载中
    if (document.querySelector('script[src*="aliplayer"]')) {
      // 等待脚本加载完成
      const checkInterval = setInterval(() => {
        if (window.Aliplayer) {
          clearInterval(checkInterval);
          initPlayer();
        }
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/aliplayer-min.js';
    script.onload = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/skins/default/aliplayer-min.css';
      document.head.appendChild(link);
      // 再次确保 DOM 元素存在
      setTimeout(() => {
        initPlayer();
      }, 100);
    };
    script.onerror = () => {
      console.error('加载 Aliplayer 脚本失败');
      message.error('加载播放器失败，请刷新页面重试');
    };
    document.head.appendChild(script);
  };

  const initPlayer = () => {
    // 检查必要的条件
    const container = playerRef.current || document.getElementById('player-container');
    if (!container) {
      console.warn('播放器容器不存在，延迟初始化');
      setTimeout(() => {
        initPlayer();
      }, 100);
      return;
    }

    if (playerInstance.current) {
      console.warn('播放器实例已存在，先销毁');
      try {
        playerInstance.current.dispose();
      } catch (e) {
        console.error('销毁旧播放器失败:', e);
      }
      playerInstance.current = null;
    }

    if (!currentResource || currentResource.type !== 1) {
      console.warn('当前资源不是视频类型');
      return;
    }

    if (!window.Aliplayer) {
      console.warn('Aliplayer 未加载，延迟初始化');
      setTimeout(() => {
        initPlayer();
      }, 100);
      return;
    }

    // 获取视频播放地址（这里需要根据实际的后端接口获取）
    const videoSource = currentResource.source_id 
      ? `https://www.bugbank.cn/video/blockchain.mp4` // 实际应该从后端获取播放地址
      : 'https://www.bugbank.cn/video/blockchain.mp4';

    const startTime = lastProgress > 0 ? (lastProgress / 100) * 180 : 0; // 假设视频时长180秒

    try {
      playerInstance.current = new window.Aliplayer({
        id: 'player-container',
        source: videoSource,
        height: '600px',
        width: '100%',
        autoplay: false,
        isLive: false,
        controlBarVisibility: 'hover',
        useH5Prism: true,
        skinLayout: getSkinLayout(),
      }, () => {
        console.log('播放器初始化成功');
        if (startTime > 0 && playerInstance.current) {
          setTimeout(() => {
            try {
              playerInstance.current.seek(startTime);
            } catch (e) {
              console.error('跳转到指定时间失败:', e);
            }
          }, 500);
        }
        disableProgressBar();
        setupPlayerEvents();
        startProgressTracking();
      });
    } catch (error) {
      console.error('初始化播放器失败:', error);
      message.error('初始化播放器失败，请刷新页面重试');
    }
  };

  const getSkinLayout = () => {
    return [
      { "name": "bigPlayButton", "align": "blabs", "x": 30, "y": 80 },
      { "name": "H5Loading", "align": "cc" },
      { "name": "errorDisplay", "align": "tlabs", "x": 0, "y": 0 },
      { 
        "name": "controlBar", 
        "align": "blabs", 
        "x": 0, 
        "y": 0,
        "children": [
          { "name": "playButton", "align": "tl", "x": 15, "y": 12 },
          { "name": "timeDisplay", "align": "tl", "x": 10, "y": 7 },
          { "name": "fullScreenButton", "align": "tr", "x": 10, "y": 12 },
          { "name": "volume", "align": "tr", "x": 5, "y": 10 }
        ]
      }
    ];
  };

  const disableProgressBar = () => {
    setTimeout(() => {
      const progressElements = document.querySelectorAll('.prg-progress, .progress');
      progressElements.forEach(el => {
        el.style.pointerEvents = 'none';
        el.style.opacity = '0.5';
      });
    }, 1000);
  };

  const setupPlayerEvents = () => {
    if (!playerInstance.current) return;

    playerInstance.current.on('seek', () => {
      if (playerInstance.current) {
        const currentTime = playerInstance.current.getCurrentTime();
        playerInstance.current.seek(currentTime);
      }
    });

    playerInstance.current.on('ended', () => {
      handleVideoEnded();
    });
  };

  const startProgressTracking = () => {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
    }

    progressTimer.current = setInterval(() => {
      if (playerInstance.current && currentResource) {
        const currentTime = playerInstance.current.getCurrentTime();
        const duration = playerInstance.current.getDuration();
        const progress = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
        
        updateVideoProgress(progress, currentTime);
      }
    }, 5000);
  };

  const updateVideoProgress = (progress, currentTime) => {
    if (!currentResource) return;
    const progressKey = `resource_progress_${currentResource.id}`;
    localStorage.setItem(progressKey, JSON.stringify({
      progress,
      currentTime,
      updateTime: Date.now(),
    }));
  };

  const handleVideoEnded = () => {
    if (!currentResource) return;
    const progressKey = `resource_progress_${currentResource.id}`;
    localStorage.setItem(progressKey, JSON.stringify({
      progress: 100,
      updateTime: Date.now(),
    }));

    // 如果开启了自动播放下一视频
    if (autoPlayNext) {
      playNextResource();
    }
  };

  const playNextResource = () => {
    // 找到当前资源的下一个资源
    if (!currentResource || !currentCourseId) return;

    let found = false;
    for (const chapter of chapters) {
      const chapterLessons = lessons[chapter.id] || [];
      for (const lesson of chapterLessons) {
        const lessonResources = resources[lesson.id] || [];
        for (let i = 0; i < lessonResources.length; i++) {
          if (lessonResources[i].id === currentResource.id && i < lessonResources.length - 1) {
            // 找到下一个资源
            navigate(`/player/resource/${lessonResources[i + 1].id}`);
            found = true;
            break;
          }
        }
        if (found) break;
      }
      if (found) break;
    }
  };

  const handleResourceClick = (resourceId) => {
    navigate(`/player/resource/${resourceId}`);
  };

  const handleChapterChange = (chapterId) => {
    const chapter = chapters.find(c => c.id === chapterId);
    if (chapter) {
      setCurrentChapter(chapter);
      // 切换到该章节的第一个课时
      const chapterLessons = lessons[chapterId] || [];
      if (chapterLessons.length > 0) {
        const firstLesson = chapterLessons[0];
        setCurrentLesson(firstLesson);
        // 切换到该课时的第一个资源
        const lessonResources = resources[firstLesson.id] || [];
        if (lessonResources.length > 0) {
          const firstResource = lessonResources.find(r => r.type === 1) || lessonResources[0];
          if (firstResource) {
            navigate(`/player/resource/${firstResource.id}`);
          }
        }
      }
    }
  };

  const handleLessonChange = (lessonId) => {
    const lesson = Object.values(lessons).flat().find(l => l.id === lessonId);
    if (lesson) {
      setCurrentLesson(lesson);
      // 找到该课时所属的章节
      const chapter = chapters.find(c => lessons[c.id]?.some(l => l.id === lessonId));
      if (chapter) {
        setCurrentChapter(chapter);
      }
      // 切换到该课时的第一个资源
      const lessonResources = resources[lessonId] || [];
      if (lessonResources.length > 0) {
        const firstResource = lessonResources.find(r => r.type === 1) || lessonResources[0];
        if (firstResource) {
          navigate(`/player/resource/${firstResource.id}`);
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="video-player-page">
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  if (!currentResource || currentResource.type !== 1) {
    return (
      <div className="video-player-page">
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <p>该资源不是视频，无法播放</p>
        </div>
      </div>
    );
  }

  // 构建所有课时的扁平列表（用于下拉框）
  const allLessons = chapters.flatMap(chapter => {
    const chapterLessons = lessons[chapter.id] || [];
    return chapterLessons.map(lesson => ({
      ...lesson,
      chapterTitle: chapter.title,
      chapterId: chapter.id,
    }));
  });

  return (
    <div className="video-player-page">
      <div className="player-layout">
        {/* 顶部面包屑导航 */}
        <div className="player-header">
          <Breadcrumb
            items={[
              { title: '课件' },
              {
                title: (
                  <Select
                    value={currentChapter?.id}
                    onChange={handleChapterChange}
                    style={{ width: 200 }}
                    dropdownMatchSelectWidth={false}
                    dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
                  >
                    {chapters.map(chapter => (
                      <Select.Option key={chapter.id} value={chapter.id}>
                        {chapter.title}
                      </Select.Option>
                    ))}
                  </Select>
                ),
              },
              {
                title: (
                  <Select
                    value={currentLesson?.id}
                    onChange={handleLessonChange}
                    style={{ width: 200 }}
                    dropdownMatchSelectWidth={false}
                    dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
                  >
                    {currentChapter && (lessons[currentChapter.id] || []).map(lesson => (
                      <Select.Option key={lesson.id} value={lesson.id}>
                        {lesson.title}
                      </Select.Option>
                    ))}
                  </Select>
                ),
              },
            ]}
            separator=">"
          />
        </div>

        {/* 右侧播放器 */}
        <div className="player-main">
          <div className="player-wrapper">
            <div 
              ref={playerRef}
              id="player-container"
              className="player-container"
            />
          </div>
          <div className="player-controls">
            <Checkbox
              checked={autoPlayNext}
              onChange={(e) => setAutoPlayNext(e.target.checked)}
            >
              自动播放下一视频
            </Checkbox>
            <a href="#" style={{ marginLeft: 'auto' }}>报告故障 &gt;</a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
