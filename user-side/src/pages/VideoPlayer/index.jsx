import { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Spin, message, Tooltip } from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
} from '@ant-design/icons';

import './index.less';
import { resourceService } from '../../services/resource';
import { courseService } from '../../services/course';
import { chapterService } from '../../services/chapter';
import { lessonService } from '../../services/lesson';
import { learningRecordService } from '../../services/learningRecord';

const VideoPlayer = () => {
  const { resourceId } = useParams();
  const navigate = useNavigate();
  const playerRef = useRef(null);
  const playerInstance = useRef(null);
  const progressTimer = useRef(null);
  const heartbeatTimer = useRef(null);
  const hasStartedLearning = useRef(false);
  const hasRestoredPosition = useRef(false);
  const learningRecordPositionRef = useRef(0); // 使用 ref 存储学习记录位置，避免闭包问题
  const currentResourceIdRef = useRef(null); // 追踪当前资源 ID，确保使用正确的学习位置

  const [courseInfo, setCourseInfo] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState({}); // { chapterId: [lessons] }
  const [resources, setResources] = useState({}); // { lessonId: [resources] }
  const [currentResource, setCurrentResource] = useState(null);
  const [currentChapter, setCurrentChapter] = useState(null);
  const [currentLesson, setCurrentLesson] = useState(null);
  const [currentCourseId, setCurrentCourseId] = useState(null);
  const [lastProgress, setLastProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [directoryLoading, setDirectoryLoading] = useState(false); // 目录数据加载状态
  const [learningRecord, setLearningRecord] = useState(null); // 学习记录信息
  const [resourceProgress, setResourceProgress] = useState({}); // { resourceId: progressPercentage }
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // 侧边栏收放状态
  const [expandedChapters, setExpandedChapters] = useState([]); // 展开的章节 ID 数组
  const progressLoadedRef = useRef(false); // 使用 ref 跟踪进度是否已加载
  const loadingResourceIdRef = useRef(null); // 跟踪正在加载的资源 ID，用于取消过期请求

  useEffect(() => {
    if (resourceId) {
      // 保存当前正在加载的资源 ID
      loadingResourceIdRef.current = resourceId;
      loadResourceDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceId]);

  // 当章节、课时、资源数据加载完成后，自动加载进度
  useEffect(() => {
    if (chapters.length === 0 || !currentCourseId) {
      return;
    }

    // 检查是否所有数据都已加载完成
    let allDataLoaded = true;

    chapters.forEach(chapter => {
      const chapterLessons = lessons[chapter.id];
      if (chapterLessons === undefined) {
        allDataLoaded = false;
        return;
      }

      chapterLessons.forEach(lesson => {
        const lessonResources = resources[lesson.id];
        if (lessonResources === undefined) {
          allDataLoaded = false;
          return;
        }
      });
    });

    // 只有当所有数据都加载完成后，才加载进度
    if (allDataLoaded && chapters.length > 0 && !progressLoadedRef.current) {
      loadAllResourceProgress();
      progressLoadedRef.current = true; // 标记进度已加载，避免重复加载
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters, lessons, resources, currentCourseId]);

  useEffect(() => {
    if (currentResource && currentResource.type === 1) {
      // 检查当前资源 ID 是否匹配（防止旧资源触发）
      if (currentResource.id !== currentResourceIdRef.current) {
        return;
      }

      // 重置恢复位置标志，允许新资源恢复位置
      hasRestoredPosition.current = false;

      if (playerInstance.current) {
        try {
          playerInstance.current.dispose();
        } catch {
          // 销毁播放器失败，静默处理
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
      // 在组件卸载时，如果已经开始学习，发送最后一次心跳确保位置更新
      if (hasStartedLearning.current && currentResource && currentLesson && playerInstance.current) {
        try {
          const currentTime = Math.floor(playerInstance.current.getCurrentTime() || 0);
          if (currentTime > 0) {
            // 同步发送最后一次心跳（不等待响应）
            learningRecordService.heartbeat({
              lesson_id: currentLesson.id,
              resource_id: currentResource.id,
              current_position: currentTime,
            }).catch(() => {
              // 离开页面时心跳上报失败，静默处理
            });
          }
        } catch {
          // 离开页面时获取播放位置失败，静默处理
        }
      }

      if (playerInstance.current) {
        try {
          playerInstance.current.dispose();
        } catch {
          // 清理播放器失败，静默处理
        }
        playerInstance.current = null;
      }
      if (progressTimer.current) {
        clearInterval(progressTimer.current);
        progressTimer.current = null;
      }
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
      hasStartedLearning.current = false;
      hasRestoredPosition.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentResource, currentLesson]);

  // 根据当前资源自动展开对应章节
  useEffect(() => {
    if (currentResource && currentChapter) {
      setExpandedChapters(prev => {
        if (!prev.includes(currentChapter.id)) {
          return [...prev, currentChapter.id];
        }
        return prev;
      });
    }
  }, [currentResource, currentChapter]);

  const loadResourceDetail = async () => {
    setLoading(true);
    try {
      // 加载资源详情
      const resourceResponse = await resourceService.getResourceDetail(resourceId);
      const resourceData = resourceResponse.data;

      // 检查请求是否已过期（用户已切换到其他资源）
      if (loadingResourceIdRef.current !== resourceId) {
        return; // 请求已过期，丢弃结果
      }

      if (!resourceData) {
        message.error('资源不存在');
        return;
      }

      // 获取课时ID：优先使用 lesson_id，如果没有则从 related_type 和 related_id 获取
      let lessonId = resourceData.lesson_id;

      // 如果 lesson_id 不存在，尝试从 related_type 和 related_id 获取
      if (!lessonId) {
        // 根据文档：当 related_type=lesson 时，related_id 就是课时ID
        if (resourceData.related_type === 'lesson' && resourceData.related_id) {
          lessonId = resourceData.related_id;
        }
      }

      // 先加载课时信息（在获取播放凭证之前，确保课时数据可用）
      if (lessonId) {
        try {
          await loadLessonAndCourse(lessonId);
        } catch {
          // 不静默处理，让用户知道目录加载失败
          message.warning('目录加载失败，可能无法显示课程目录');
        }
      } else {
        message.warning('无法获取课时信息，目录功能可能无法正常使用');
      }

      // 如果资源有 source_id，先获取视频播放凭证，然后再设置资源数据
      // 这样可以确保 currentResource 状态包含播放凭证，避免播放器初始化时找不到凭证
      if (resourceData.source_id && resourceData.type === 1) {
        try {
          const playAuthResponse = await resourceService.getVideoPlayAuth(resourceData.source_id);

          // 再次检查请求是否已过期（获取播放凭证是异步操作）
          if (loadingResourceIdRef.current !== resourceId) {
            return; // 请求已过期，丢弃结果
          }

          // 根据 API 文档，返回格式：{ code, message, data: { play_auth } }
          if (playAuthResponse.data && playAuthResponse.data.play_auth) {
            // 将播放凭证保存到资源数据中
            resourceData.playAuth = playAuthResponse.data.play_auth;
          } else if (playAuthResponse.data) {
            // 兼容其他可能的返回格式
            resourceData.playAuth = playAuthResponse.data.playAuth || playAuthResponse.data.play_auth || playAuthResponse.data;
          }
        } catch (error) {
          // 检查是否已过期，如果已过期则不显示错误
          if (loadingResourceIdRef.current !== resourceId) {
            return;
          }
          // 获取视频播放凭证失败，静默处理
          const errorMessage = error.data?.message || '获取视频播放凭证失败';
          message.warning(`获取视频播放凭证失败: ${errorMessage}。视频可能尚未完成处理，请稍后再试。`);
        }
      }

      // 先设置资源数据（不触发播放器初始化）
      // 使用一个标志标记学习记录是否已加载
      currentResourceIdRef.current = resourceData.id;

      // 重置播放位置相关状态，防止使用上个视频的位置
      learningRecordPositionRef.current = 0;
      setLastProgress(0);
      setLearningRecord(null);

      // 查询学习记录（如果有课时ID和资源ID）
      if (lessonId && resourceData.id) {
        await loadLearningRecord(lessonId, resourceData.id);
      }

      // 最后检查一次，确保在设置 currentResource 之前请求没有过期
      if (loadingResourceIdRef.current !== resourceId) {
        return; // 请求已过期，丢弃结果
      }

      // 学习记录加载完成后，再设置 currentResource 触发播放器初始化
      setCurrentResource(resourceData);
    } catch (error) {
      message.error(error.message || '加载资源详情失败');
      setCurrentResource(null);
    } finally {
      setLoading(false);
    }
  };

  const loadLessonAndCourse = async (lessonId) => {
    if (!lessonId) {
      return;
    }

    try {
      // 加载课时详情
      const lessonResponse = await lessonService.getLessonDetail(lessonId);
      const lessonData = lessonResponse.data;

      if (!lessonData) {
        message.error('课时不存在');
        return;
      }

      setCurrentLesson(lessonData);

      const chapterId = lessonData.chapter_id;
      if (chapterId) {
        // 加载章节详情
        const chapterResponse = await chapterService.getChapterDetail(chapterId);
        const chapterData = chapterResponse.data;

        if (!chapterData) {
          message.error('章节不存在');
          return;
        }

        setCurrentChapter(chapterData);

        const courseId = chapterData.course_id;
        if (courseId) {
          setCurrentCourseId(courseId);
          progressLoadedRef.current = false; // 重置进度加载标志
          // 加载课程详情和完整结构
          await loadCourseStructure(courseId);
        }
      }
    } catch (error) {
      message.error(error.message || '加载课时和课程信息失败');
      setCurrentLesson(null);
      setCurrentChapter(null);
      throw error; // 重新抛出错误，让调用者知道失败
    }
  };

  // 加载学习记录
  const loadLearningRecord = async (lessonId, resourceId) => {
    try {
      const response = await learningRecordService.getLearningRecordList({
        lesson_id: lessonId,
        resource_id: resourceId,
      });

      let records = [];
      if (response.data && typeof response.data === 'object') {
        records = response.data.rows || response.data.data || response.data.items || [];
      } else if (Array.isArray(response.data)) {
        records = response.data;
      }

      // 获取最新的学习记录（如果有）
      if (records && records.length > 0) {
        const latestRecord = records[0]; // 假设按时间倒序排列
        setLearningRecord(latestRecord);

        // 直接设置学习位置（参数 resourceId 就是当前请求的资源）
        if (latestRecord.current_position && latestRecord.current_position > 0) {
          setLastProgress(latestRecord.current_position);
          learningRecordPositionRef.current = latestRecord.current_position;
        } else {
          setLastProgress(0);
          learningRecordPositionRef.current = 0;
        }

        // 计算观看进度百分比
        // 如果已完成，进度固定为100%
        if (latestRecord.completed_at) {
          // 已完成，不需要额外操作
        }
        // 进度计算由 startProgressTracking 实时处理
      } else {
        // 没有学习记录
        setLearningRecord(null);
        setLastProgress(0);
        learningRecordPositionRef.current = 0;
      }
    } catch {
      // 静默处理错误，不影响视频播放
      setLearningRecord(null);
      setLastProgress(0);
      learningRecordPositionRef.current = 0;
    }
  };

  const loadCourseStructure = async (courseId) => {
    setDirectoryLoading(true); // 开始加载目录
    try {
      // 加载课程详情
      const courseResponse = await courseService.getCourseDetail(courseId);
      const courseData = courseResponse.data;
      if (!courseData) {
        message.error('课程不存在');
        return;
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
        // 支持多种后端数据结构，优先使用 rows（分页格式）
        chaptersData = chaptersResponse.data.rows || chaptersResponse.data.data || chaptersResponse.data.items || [];
      }

      setChapters(chaptersData);

      // 加载每个章节的课时和资源
      for (const chapter of chaptersData) {
        await loadLessonsForChapter(chapter.id);
      }

      setDirectoryLoading(false); // 目录加载完成
    } catch (error) {
      message.error(error.message || '加载课程结构失败');
      setCourseInfo(null);
      setChapters([]);
    } finally {
      setDirectoryLoading(false); // 目录加载完成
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
        // 支持多种后端数据结构
        lessonsData = response.data.rows || response.data.data || response.data.items || [];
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
      message.error(error.message || '加载课时列表失败');
      setLessons(prev => ({
        ...prev,
        [chapterId]: [],
      }));
    }
  };

  const loadResourcesForLesson = async (lessonId) => {
    try {
      const response = await resourceService.getResourceList({
        related_type: 'lesson',
        related_id: lessonId,
        all: true,
      });

      let resourcesData = [];
      if (Array.isArray(response.data)) {
        resourcesData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        resourcesData = response.data.rows || response.data.data || response.data.items || [];
      }

      setResources(prev => ({
        ...prev,
        [lessonId]: resourcesData,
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

      if (!userName || !currentCourseId) {
        return;
      }

      // 获取该课程的所有学习记录
      const response = await learningRecordService.getLearningRecordList({
        course_id: currentCourseId,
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

          // 如果没有观看位置，设置为0%（未开始）
          if (maxPosition === 0) {
            progressMap[resourceId] = 0;
            return;
          }

          // 尝试从多个位置获取 duration
          let duration = record.duration ?? record.duration_seconds ?? 0;
          // 如果记录中没有 duration，从 resources 中查找
          if (duration === 0) {
            for (const lessonResources of Object.values(resources)) {
              const found = lessonResources.find(r => r.id === resourceId);
              if (found) {
                duration = found.duration ?? found.duration_seconds ?? 0;
                break;
              }
            }
          }

          // 如果 duration 存在，计算准确进度
          if (duration > 0) {
            const progress = Math.min(100, Math.round((maxPosition / duration) * 100));
            progressMap[resourceId] = progress;
          } else {
            // 如果 duration 不存在但有观看记录，设置一个合理的进度
            // 使用 10% 作为"已观看"的标记，让用户知道有进度
            progressMap[resourceId] = 10;
          }
        }
      });

      // 直接使用后端返回的数据，不保留本地进度
      setResourceProgress(progressMap);
    } catch {
      // 静默处理错误，不影响页面显示
    }
  };

  const loadVideoProgress = () => {
    if (!currentResource) return;

    // 不要重置 learningRecordPositionRef，它会在 loadLearningRecord 中设置
    // localStorage 只作为备用，优先使用后端数据

    const progressKey = `resource_progress_${currentResource.id}`;
    const savedProgress = localStorage.getItem(progressKey);
    if (savedProgress) {
      try {
        const progressData = JSON.parse(savedProgress);
        // 只设置 lastProgress，不覆盖 learningRecordPositionRef
        if (progressData.currentTime && progressData.currentTime > 0) {
          setLastProgress(progressData.currentTime);
        } else if (progressData.progress && progressData.progress > 0) {
          setLastProgress(progressData.progress);
        } else {
          setLastProgress(0);
        }
      } catch {
        setLastProgress(0);
      }
    } else {
      setLastProgress(0);
    }
  };

  // 降级方案：直接加载原始脚本（fetch 失败时使用）
  const fallbackToDirectLoad = () => {
    const script = document.createElement('script');
    script.src = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.4/aliplayer-min.js';
    script.setAttribute('data-aliplayer', 'fallback');

    script.onload = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.4/skins/default/aliplayer-min.css';
      document.head.appendChild(link);
      setTimeout(() => {
        initPlayer();
      }, 100);
    };

    script.onerror = () => {
      message.error('加载播放器失败，请刷新页面重试');
    };

    document.head.appendChild(script);
  };

  const loadScript = async () => {
    // 确保 DOM 元素存在
    if (!playerRef.current || !document.getElementById('player-container')) {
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
    const existingScript = document.querySelector('script[data-aliplayer="loading"]');
    if (existingScript) {
      const checkInterval = setInterval(() => {
        if (window.Aliplayer) {
          clearInterval(checkInterval);
          initPlayer();
        }
      }, 100);
      return;
    }

    try {
      // Fetch 脚本内容并移除 debugger（解决 Aliyun Player SDK 的反调试问题）
      const scriptUrl = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.4/aliplayer-min.js';

      const response = await fetch(scriptUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch script: ${response.status}`);
      }

      let scriptContent = await response.text();

      // 移除各种形式的 debugger 语句
      scriptContent = scriptContent.replace(/debugger\s*;?/gi, '');
      scriptContent = scriptContent.replace(/(["'])debugger\1/g, '$1$1');
      scriptContent = scriptContent.replace(/eval\s*\(\s*["']debugger["']\s*\)/gi, 'eval("")');
      scriptContent = scriptContent.replace(/isOpen\s*:\s*function\s*\(\)\s*\{[^}]*debugger[^}]*\}/gi, 'isOpen:function(){return!1}');

      // 创建 Blob URL
      const blob = new Blob([scriptContent], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);

      // 创建并执行脚本
      const script = document.createElement('script');
      script.src = blobUrl;
      script.setAttribute('data-aliplayer', 'loading');

      script.onload = () => {
        URL.revokeObjectURL(blobUrl); // 清理 Blob URL
        script.setAttribute('data-aliplayer', 'loaded');

        // 加载样式
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.4/skins/default/aliplayer-min.css';
        document.head.appendChild(link);

        setTimeout(() => {
          initPlayer();
        }, 100);
      };

      script.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        script.remove();
        fallbackToDirectLoad(); // 降级到直接加载
      };

      document.head.appendChild(script);

    } catch (error) {
      console.error('Failed to load AliPlayer script:', error);
      fallbackToDirectLoad(); // 降级到直接加载
    }
  };

  const initPlayer = () => {
    // 检查必要的条件
    const container = playerRef.current || document.getElementById('player-container');
    if (!container) {
      setTimeout(() => {
        initPlayer();
      }, 100);
      return;
    }

    if (playerInstance.current) {
      try {
        playerInstance.current.dispose();
      } catch {
        // 销毁旧播放器失败，静默处理
      }
      playerInstance.current = null;
    }

    if (!currentResource || currentResource.type !== 1) {
      return;
    }

    if (!window.Aliplayer) {
      setTimeout(() => {
        initPlayer();
      }, 100);
      return;
    }

    // 获取视频播放地址或播放凭证
    // 根据阿里云 VOD 播放器 SDK，需要使用 vid 和 playauth
    let videoVid = null;
    let videoPlayAuth = null;

    if (currentResource.source_id && currentResource.playAuth) {
      // 如果有 source_id 和播放凭证，使用阿里云 VOD 播放方式
      videoVid = currentResource.source_id;
      videoPlayAuth = currentResource.playAuth; // playAuth 是字符串
    } else if (currentResource.source_id) {
      // 如果没有播放凭证但有 source_id，说明获取播放凭证失败了或还在加载中
      message.warning('无法获取视频播放凭证，视频可能尚未完成处理，请稍后再试');
      return; // 不初始化播放器
    }

    try {
      // 构建播放器配置
      const playerConfig = {
        id: 'player-container',
        height: '100%',
        width: '100%',
        autoplay: true, // 自动播放
        isLive: false,
        controlBarVisibility: 'hover',
        useH5Prism: true,
        skinLayout: getSkinLayout(),
        playsinline: true,
      };

      // 根据是否有 vid 和 playAuth 来决定使用哪种播放方式
      if (videoVid && videoPlayAuth) {
        // 使用阿里云 VOD 播放方式（需要 vid 和 playauth）
        playerConfig.vid = videoVid;
        playerConfig.playauth = videoPlayAuth;
        // 设置加密类型为1，用于播放私有加密视频
        playerConfig.encryptType = 1;
      }

      playerInstance.current = new window.Aliplayer(playerConfig, () => {
        disableProgressBar();
        setupPlayerEvents();
        startProgressTracking();
        // 恢复播放位置
        restorePlaybackPosition();
        // 注意：学习记录应该在用户真正开始播放视频时才开始，而不是在播放器初始化时
      });
    } catch {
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
    if (!playerInstance.current) {
      return;
    }

    // 监听视频准备就绪事件
    playerInstance.current.on('ready', () => {
      // 视频元数据加载完成后，恢复播放位置
      restorePlaybackPosition();
    });

    // 监听视频加载完成事件
    playerInstance.current.on('loadedmetadata', () => {
      // 再次尝试恢复播放位置
      restorePlaybackPosition();
    });

    // 监听视频开始播放事件 - 在用户真正开始播放时才记录学习
    playerInstance.current.on('play', () => {
      // 如果还没有恢复位置，尝试恢复（可能在播放时视频时长才加载完成）
      if (!hasRestoredPosition.current) {
        restorePlaybackPosition();
      }

      // 只有在用户真正开始播放时才开始学习记录
      if (!hasStartedLearning.current) {
        startLearningRecord();
      }
    });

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

  // 恢复播放位置（自动续看）
  const restorePlaybackPosition = () => {
    // 如果已经恢复过位置，不再重复恢复
    if (hasRestoredPosition.current) {
      return;
    }

    if (!playerInstance.current || !currentResource) {
      return;
    }

    // 验证当前资源 ID 是否匹配，防止旧资源触发恢复
    if (currentResource.id !== currentResourceIdRef.current) {
      return;
    }

    // 优先使用学习记录的位置（从 ref 读取，避免闭包问题），如果没有则使用 localStorage 的进度
    let targetTime = 0;

    // 优先使用 ref 中的学习记录位置（避免闭包问题）
    if (learningRecordPositionRef.current > 0) {
      targetTime = learningRecordPositionRef.current;
    } else if (learningRecord && learningRecord.current_position && learningRecord.current_position > 0) {
      targetTime = learningRecord.current_position;
    } else if (lastProgress > 0) {
      // 如果 lastProgress 是秒数（大于100），直接使用
      if (lastProgress > 100) {
        targetTime = lastProgress;
      }
      // 如果是百分比，需要视频时长才能转换，会在下面处理
    }

    try {
      const duration = playerInstance.current.getDuration();

      // 如果 current_position 等于或超过视频时长，重置为 0（重新观看）
      if (targetTime > 0 && duration > 0 && targetTime >= duration) {
        targetTime = 0;
      }

      if (!duration || duration <= 0) {
        // 如果视频时长还没加载，延迟重试（最多重试10次）
        let retryCount = 0;
        const maxRetries = 10;
        const retryInterval = setInterval(() => {
          retryCount++;
          const currentDuration = playerInstance.current?.getDuration();
          if (currentDuration && currentDuration > 0) {
            clearInterval(retryInterval);
            restorePlaybackPosition();
          } else if (retryCount >= maxRetries) {
            clearInterval(retryInterval);
          }
        }, 500);
        return;
      }

      // 如果 targetTime 还是 0，但 lastProgress 是百分比，则转换
      if (targetTime <= 0 && lastProgress > 0 && lastProgress <= 100) {
        targetTime = (lastProgress / 100) * duration;
      }

      if (targetTime <= 0) {
        return;
      }

      // 确保不超过视频时长
      let seekTime = Math.min(targetTime, duration);

      // 自动跳转到上次观看位置（所有视频都从 current_position 继续播放）
      setTimeout(() => {
        try {
          if (playerInstance.current) {
            playerInstance.current.seek(seekTime);
            hasRestoredPosition.current = true; // 标记为已恢复
          }
        } catch {
          // 跳转到指定时间失败，静默处理
        }
      }, 300);
    } catch {
      // 恢复播放位置失败，静默处理
    }
  };

  const startProgressTracking = () => {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
    }

    progressTimer.current = setInterval(() => {
      if (playerInstance.current && currentResource) {
        const currentTime = playerInstance.current.getCurrentTime();
        const duration = playerInstance.current.getDuration();

        // 根据当前播放位置计算进度
        const progress = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
        updateVideoProgress(progress, currentTime);

        // 实时更新目录中的进度显示
        // 使用函数式更新，确保获取到最新的 resourceProgress 值
        setResourceProgress(prev => {
          const currentProgress = prev[currentResource.id];
          // 只有当前进度小于 100% 时才更新（已完成的视频保持 100% 不变）
          if (currentProgress === undefined || currentProgress < 100) {
            return {
              ...prev,
              [currentResource.id]: progress
            };
          }
          return prev; // 已完成的视频，不更新
        });
      }
    }, 1000); // 每秒更新一次，使进度显示更流畅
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

  const handleVideoEnded = async () => {
    if (!currentResource) return;
    const progressKey = `resource_progress_${currentResource.id}`;
    localStorage.setItem(progressKey, JSON.stringify({
      progress: 100,
      updateTime: Date.now(),
    }));

    // 视频播放完成时，先发送最后一次心跳，确保位置更新
    if (hasStartedLearning.current && currentResource && currentLesson && playerInstance.current) {
      try {
        let finalTime = 0;
        const currentTime = playerInstance.current.getCurrentTime();
        const duration = playerInstance.current.getDuration();

        // 优先使用当前时间，如果获取不到则使用视频总时长
        if (currentTime && currentTime > 0) {
          finalTime = Math.floor(currentTime);
        } else if (duration && duration > 0) {
          finalTime = Math.floor(duration);
        }

        if (finalTime > 0) {
          // 发送最后一次心跳
          await learningRecordService.heartbeat({
            lesson_id: currentLesson.id,
            resource_id: currentResource.id,
            current_position: finalTime,
          }).catch(() => {
            // 视频结束时心跳上报失败，静默处理
          });
        }
      } catch {
        // 视频结束时处理失败，静默处理
      }
    }

    // 完成学习记录
    completeLearningRecord();
  };

  // 开始学习记录
  const startLearningRecord = async () => {
    if (!currentResource || !currentLesson || hasStartedLearning.current) {
      return;
    }

    try {
      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
      };

      await learningRecordService.startLearning(params);
      hasStartedLearning.current = true;
      startHeartbeat();
    } catch {
      // 静默处理错误，不影响视频播放
    }
  };

  // 开始心跳上报
  const startHeartbeat = () => {
    if (heartbeatTimer.current) {
      clearInterval(heartbeatTimer.current);
    }

    heartbeatTimer.current = setInterval(() => {
      sendHeartbeat();
    }, 5000); // 每5秒上报一次
  };

  // 发送心跳
  const sendHeartbeat = async () => {
    if (!currentResource || !currentLesson || !playerInstance.current) {
      return;
    }

    try {
      const currentTime = Math.floor(playerInstance.current.getCurrentTime() || 0);

      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
        current_position: currentTime,
      };

      await learningRecordService.heartbeat(params);
    } catch {
      // 心跳失败不影响播放，静默处理
    }
  };

  // 完成学习记录
  const completeLearningRecord = async () => {
    if (!currentResource || !currentLesson) {
      return;
    }

    try {
      let currentTime = 0;
      if (playerInstance.current) {
        currentTime = Math.floor(playerInstance.current.getCurrentTime() || 0);
      }

      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
        current_position: currentTime,
      };

      await learningRecordService.completeLearning(params);

      // 更新学习记录状态，标记为已完成
      setLearningRecord(prev => ({
        ...prev,
        completed_at: new Date().toISOString(),
      }));

      // 更新目录中的进度显示为100%
      setResourceProgress(prev => ({
        ...prev,
        [currentResource.id]: 100,
      }));

      // 停止心跳
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
      hasStartedLearning.current = false;
    } catch {
      // 静默处理错误，不影响用户体验
    }
  };


  const handleGoBack = () => {
    // 始终使用路由导航，避免浏览器历史记录循环问题
    if (currentCourseId) {
      navigate(`/course/${currentCourseId}`);
    } else {
      // 如果没有课程ID，返回到首页
      navigate('/');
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

  // 格式化时长（秒转时分秒，精确到秒）
  const formatDuration = (seconds) => {
    if (!seconds && seconds !== 0) return '';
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

  // 处理资源点击
  const handleResourceItemClick = (resource) => {
    if (resource.type === 1) {
      navigate(`/player/resource/${resource.id}`);
    }
  };

  // 切换章节展开/收起状态
  const toggleChapter = (chapterId) => {
    setExpandedChapters(prev => {
      if (prev.includes(chapterId)) {
        return prev.filter(id => id !== chapterId);
      } else {
        return [...prev, chapterId];
      }
    });
  };

  return (
    <div className="video-player-page">
      {/* 顶部导航栏 */}
      <div className="player-top-nav">
        <div className="nav-left">
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={handleGoBack}
            type="text"
            className="back-btn"
          >
            返回课程
          </Button>
          {courseInfo && (
            <Tooltip title={courseInfo.title}>
              <span className="course-breadcrumb">
                {courseInfo.title}
              </span>
            </Tooltip>
          )}
        </div>
      </div>

      {/* 主内容区域：左侧播放器 + 右侧目录 */}
      <div className="player-content-layout">
        {/* 左侧播放器区域 */}
        <div className="player-main-area">
          <div className="player-wrapper">
            <div
              ref={playerRef}
              id="player-container"
              className="player-container"
            />
          </div>
        </div>

        {/* 右侧目录区域 */}
        <div className={`player-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-header">
            <Button
              type="text"
              icon={sidebarCollapsed ? <RightOutlined /> : <LeftOutlined />}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="sidebar-toggle-btn"
              title={sidebarCollapsed ? '展开目录' : '收起目录'}
            />
            {!sidebarCollapsed && <span className="sidebar-title">目录</span>}
          </div>
          {!sidebarCollapsed && (
            <div className="sidebar-content">
              {directoryLoading ? (
                <div className="empty-directory">
                  <Spin size="small" /> 加载中...
                </div>
              ) : chapters.length === 0 ? (
                <div className="empty-directory">
                  暂无目录
                  {currentCourseId && (
                    <div style={{ fontSize: '11px', color: '#666', marginTop: '8px' }}>
                      课程ID: {currentCourseId}
                    </div>
                  )}
                </div>
              ) : (
                <div className="directory-list">
                  {chapters.map((chapter) => {
                    const chapterLessons = lessons[chapter.id] || [];

                    // 过滤掉没有资源的课时
                    const validLessons = chapterLessons.filter(lesson => {
                      const lessonResources = resources[lesson.id] || [];
                      return lessonResources.length > 0;
                    });

                    // 如果章节下没有有效的课时，不显示该章节
                    if (validLessons.length === 0) {
                      return null;
                    }

                    const isExpanded = expandedChapters.includes(chapter.id);
                    const isActiveChapter = currentChapter && currentChapter.id === chapter.id;

                    return (
                      <div key={chapter.id} className={`directory-chapter ${isActiveChapter ? 'active' : ''}`}>
                        {/* 显示章节标题 - 可点击展开/收起 */}
                        <div
                          className="chapter-header"
                          onClick={() => toggleChapter(chapter.id)}
                        >
                          <span className="chapter-toggle-icon">
                            {isExpanded ? <DownOutlined /> : <RightOutlined />}
                          </span>
                          <Tooltip title={chapter.title} placement="right">
                            <div className="chapter-title">{chapter.title}</div>
                          </Tooltip>
                        </div>

                        {/* 显示课时和资源 - 合并到一行，只有展开时才显示 */}
                        {isExpanded && validLessons.map(lesson => {
                          const lessonResources = resources[lesson.id] || [];

                          if (lessonResources.length === 0) {
                            return null;
                          }

                          // 每个课时只显示第一个资源（课时和资源合并到一行）
                          const firstResource = lessonResources[0];
                          const isActive = firstResource.id === resourceId;
                          const duration = firstResource.duration || firstResource.duration_seconds || 0;
                          const progress = resourceProgress[firstResource.id] || 0;
                          const isCompleted = progress >= 100;

                          return (
                            <div
                              key={lesson.id}
                              className={`resource-item ${isActive ? 'active' : ''} ${firstResource.type === 1 ? 'resource-video' : 'resource-doc'}`}
                              onClick={() => handleResourceItemClick(firstResource)}
                            >
                              <div className="resource-icon">
                                {getResourceIcon(firstResource.type)}
                              </div>
                              <Tooltip title={lesson.title} placement="left">
                                <div className="resource-title">
                                  {lesson.title}
                                </div>
                              </Tooltip>
                              <div className="resource-info">
                                {duration > 0 && (
                                  <div className="resource-duration">{formatDuration(duration)}</div>
                                )}
                              </div>
                              <div className="resource-progress">
                                {isCompleted && (
                                  <CheckCircleOutlined
                                    style={{ color: '#52c41a', fontSize: '12px', marginRight: '4px' }}
                                  />
                                )}
                                {progress > 0 && (
                                  <>
                                    <div className={`progress-bar ${isCompleted ? 'completed' : ''}`}>
                                      <div
                                        className="progress-fill"
                                        style={{
                                          width: `${progress}%`,
                                          background: isCompleted
                                            ? 'linear-gradient(90deg, #52c41a 0%, #389e0d 100%)'
                                            : undefined
                                        }}
                                      />
                                    </div>
                                    <span className="progress-text" style={{
                                      color: isCompleted ? '#52c41a' : undefined
                                    }}>{progress}%</span>
                                  </>
                                )}
                                {progress === 0 && <span className="progress-text">0%</span>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
