import { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Spin, message } from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  RightOutlined,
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
  const [watchProgress, setWatchProgress] = useState(0); // 观看进度百分比
  const [resourceProgress, setResourceProgress] = useState({}); // { resourceId: progressPercentage }
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // 侧边栏收放状态

  useEffect(() => {
    if (resourceId) {
      loadResourceDetail();
    }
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
    if (allDataLoaded && chapters.length > 0) {
      loadAllResourceProgress();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters, lessons, resources, currentCourseId]);

  useEffect(() => {
    if (currentResource && currentResource.type === 1) {
      // 重置恢复位置标志，允许新资源恢复位置
      hasRestoredPosition.current = false;
      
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
            }).catch(err => {
              console.error('离开页面时心跳上报失败:', err);
            });
          }
        } catch (error) {
          console.error('离开页面时获取播放位置失败:', error);
        }
      }
      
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
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
      hasStartedLearning.current = false;
      hasRestoredPosition.current = false;
    };
  }, [currentResource]);

  const loadResourceDetail = async () => {
    setLoading(true);
    try {
      // 加载资源详情
      const resourceResponse = await resourceService.getResourceDetail(resourceId);
      const resourceData = resourceResponse.data;
      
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
          console.log('[目录加载] 开始加载课时和课程信息，lessonId:', lessonId);
          await loadLessonAndCourse(lessonId);
          console.log('[目录加载] 课时和课程信息加载完成');
        } catch (error) {
          console.error('[目录加载] 加载课时和课程信息失败:', error);
          // 不静默处理，让用户知道目录加载失败
          message.warning('目录加载失败，可能无法显示课程目录');
        }
      } else {
        console.warn('[目录加载] 无法获取课时ID，无法加载目录');
        message.warning('无法获取课时信息，目录功能可能无法正常使用');
      }
      
      // 如果资源有 source_id，先获取视频播放凭证，然后再设置资源数据
      // 这样可以确保 currentResource 状态包含播放凭证，避免播放器初始化时找不到凭证
      if (resourceData.source_id && resourceData.type === 1) {
        try {
          console.log('📦 [播放凭证] 开始获取视频播放凭证，source_id:', resourceData.source_id);
          const playAuthResponse = await resourceService.getVideoPlayAuth(resourceData.source_id);
          console.log('📦 [播放凭证] 播放凭证API响应:', playAuthResponse);
          
          // 根据 API 文档，返回格式：{ code, message, data: { play_auth } }
          if (playAuthResponse.data && playAuthResponse.data.play_auth) {
            // 将播放凭证保存到资源数据中
            resourceData.playAuth = playAuthResponse.data.play_auth;
            console.log('✅ [播放凭证] 播放凭证已获取并保存到资源数据');
          } else if (playAuthResponse.data) {
            // 兼容其他可能的返回格式
            resourceData.playAuth = playAuthResponse.data.playAuth || playAuthResponse.data.play_auth || playAuthResponse.data;
            console.log('✅ [播放凭证] 播放凭证已获取并保存（兼容格式）');
          } else {
            console.warn('⚠️ [播放凭证] 播放凭证响应中没有 data 字段');
          }
        } catch (error) {
          console.error('❌ [播放凭证] 获取视频播放凭证失败:', error);
          console.error('❌ [播放凭证] 错误详情:', {
            message: error.message,
            status: error.status,
            statusText: error.statusText,
            data: error.data,
          });
          const errorMessage = error.data?.message || '获取视频播放凭证失败';
          message.warning(`获取视频播放凭证失败: ${errorMessage}。视频可能尚未完成处理，请稍后再试。`);
        }
      }
      
      // 设置资源数据（包含播放凭证，如果已获取）
      console.log('📦 [资源] 设置 currentResource，包含 playAuth:', !!resourceData.playAuth);
      setCurrentResource(resourceData);
      
      // 查询学习记录（如果有课时ID和资源ID）
      if (lessonId && resourceData.id) {
        await loadLearningRecord(lessonId, resourceData.id);
      }
    } catch (error) {
      console.error('加载资源详情失败:', error);
      message.error(error.message || '加载资源详情失败');
      setCurrentResource(null);
    } finally {
      setLoading(false);
    }
  };

  const loadLessonAndCourse = async (lessonId) => {
    if (!lessonId) {
      console.warn('[目录加载] lessonId 为空，无法加载');
      return;
    }
    
    try {
      console.log('[目录加载] 加载课时详情，lessonId:', lessonId);
      // 加载课时详情
      const lessonResponse = await lessonService.getLessonDetail(lessonId);
      const lessonData = lessonResponse.data;
      
      if (!lessonData) {
        console.error('[目录加载] 课时数据为空');
        message.error('课时不存在');
        return;
      }

      console.log('[目录加载] 课时详情加载成功:', lessonData.title);
      setCurrentLesson(lessonData);

      const chapterId = lessonData.chapter_id;
      console.log('[目录加载] 章节ID:', chapterId);
      if (chapterId) {
        // 加载章节详情
        const chapterResponse = await chapterService.getChapterDetail(chapterId);
        const chapterData = chapterResponse.data;
        
        if (!chapterData) {
          console.error('[目录加载] 章节数据为空');
          message.error('章节不存在');
          return;
        }

        console.log('[目录加载] 章节详情加载成功:', chapterData.title);
        setCurrentChapter(chapterData);

        const courseId = chapterData.course_id;
        console.log('[目录加载] 课程ID:', courseId);
        if (courseId) {
          setCurrentCourseId(courseId);
          // 加载课程详情和完整结构
          console.log('[目录加载] 开始加载课程结构');
          await loadCourseStructure(courseId);
        } else {
          console.warn('[目录加载] 章节数据中没有 course_id');
        }
      } else {
        console.warn('[目录加载] 课时数据中没有 chapter_id');
      }
    } catch (error) {
      console.error('[目录加载] 加载课时和课程信息失败:', error);
      console.error('[目录加载] 错误详情:', {
        message: error.message,
        status: error.status,
        data: error.data,
      });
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
        
        // 不管什么状态，只要有学习位置就设置（用于续看）
        if (latestRecord.current_position && latestRecord.current_position > 0) {
          setLastProgress(latestRecord.current_position);
          // 同时保存到 ref，避免闭包问题
          learningRecordPositionRef.current = latestRecord.current_position;
        } else {
          setLastProgress(0);
          learningRecordPositionRef.current = 0;
        }
        
        // 计算观看进度百分比
        // 如果已完成，进度固定为100%
        if (latestRecord.completed_at) {
          setWatchProgress(100);
        } else if (latestRecord.max_position && latestRecord.max_position > 0) {
          // 未完成时，根据 current_position / max_position 计算
          const progress = Math.min(100, Math.round((latestRecord.current_position / latestRecord.max_position) * 100));
          setWatchProgress(progress);
        } else {
          setWatchProgress(0);
        }
      } else {
        // 没有学习记录
        setLearningRecord(null);
        setLastProgress(0);
        learningRecordPositionRef.current = 0;
        setWatchProgress(0);
      }
    } catch (error) {
      // 静默处理错误，不影响视频播放
      setLearningRecord(null);
      setLastProgress(0);
      learningRecordPositionRef.current = 0;
    }
  };

  const loadCourseStructure = async (courseId) => {
    console.log('[目录加载] loadCourseStructure 开始，courseId:', courseId);
    setDirectoryLoading(true); // 开始加载目录
    try {
      // 加载课程详情
      console.log('[目录加载] 加载课程详情');
      const courseResponse = await courseService.getCourseDetail(courseId);
      const courseData = courseResponse.data;
      if (!courseData) {
        console.error('[目录加载] 课程数据为空');
        message.error('课程不存在');
        return;
      }
      console.log('[目录加载] 课程详情加载成功:', courseData.title);
      setCourseInfo(courseData);

      // 加载章节
      console.log('[目录加载] 加载章节列表');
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

      console.log('[目录加载] 章节列表加载成功，数量:', chaptersData.length, chaptersData);
      setChapters(chaptersData);

      // 加载每个章节的课时和资源
      console.log('[目录加载] 开始加载课时和资源');
      for (const chapter of chaptersData) {
        console.log('[目录加载] 加载章节的课时，chapterId:', chapter.id, 'title:', chapter.title);
        await loadLessonsForChapter(chapter.id);
      }
      
      console.log('[目录加载] 所有课时和资源加载完成');
      console.log('[目录加载] 当前状态:', {
        chapters: chapters.length,
        lessons: Object.keys(lessons).length,
        resources: Object.keys(resources).length,
      });
      
      // 所有数据加载完成后，加载进度信息
      await loadAllResourceProgress();
      console.log('[目录加载] 进度信息加载完成');
    } catch (error) {
      console.error('[目录加载] 加载课程结构失败:', error);
      console.error('[目录加载] 错误详情:', {
        message: error.message,
        status: error.status,
        data: error.data,
      });
      message.error(error.message || '加载课程结构失败');
      setCourseInfo(null);
      setChapters([]);
    } finally {
      setDirectoryLoading(false); // 目录加载完成
      console.log('[目录加载] loadCourseStructure 完成');
    }
  };

  const loadLessonsForChapter = async (chapterId) => {
    try {
      console.log('[目录加载] 加载课时列表，chapterId:', chapterId);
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

      console.log('[目录加载] 课时列表加载成功，数量:', lessonsData.length, lessonsData);
      setLessons(prev => ({
        ...prev,
        [chapterId]: lessonsData,
      }));

      // 加载每个课时的资源
      for (const lesson of lessonsData) {
        console.log('[目录加载] 加载课时的资源，lessonId:', lesson.id, 'title:', lesson.title);
        await loadResourcesForLesson(lesson.id);
      }
    } catch (error) {
      console.error('[目录加载] 加载课时列表失败:', error);
      console.error('[目录加载] 错误详情:', {
        chapterId,
        message: error.message,
        status: error.status,
        data: error.data,
      });
      message.error(error.message || '加载课时列表失败');
      setLessons(prev => ({
        ...prev,
        [chapterId]: [],
      }));
    }
  };

  const loadResourcesForLesson = async (lessonId) => {
    try {
      console.log('[目录加载] 加载资源列表，lessonId:', lessonId);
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

      console.log('[目录加载] 资源列表加载成功，数量:', resourcesData.length, resourcesData);
      setResources(prev => ({
        ...prev,
        [lessonId]: resourcesData,
      }));
    } catch (error) {
      console.error('[目录加载] 加载资源列表失败:', error);
      console.error('[目录加载] 错误详情:', {
        lessonId,
        message: error.message,
        status: error.status,
        data: error.data,
      });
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
          // 未完成时，根据 current_position / max_position 计算
          const current = record.current_position || 0;
          const max = record.max_position || 0;
          
          if (max > 0) {
            const progress = Math.min(100, Math.round((current / max) * 100));
            // 如果该资源已有进度记录，取较大值
            if (!progressMap[resourceId] || progressMap[resourceId] < progress) {
              progressMap[resourceId] = progress;
            }
          }
        }
      });

      setResourceProgress(progressMap);
    } catch (error) {
      console.error('加载资源进度失败:', error);
      // 静默处理错误，不影响页面显示
    }
  };

  const loadVideoProgress = () => {
    if (!currentResource) return;
    const progressKey = `resource_progress_${currentResource.id}`;
    const savedProgress = localStorage.getItem(progressKey);
    if (savedProgress) {
      try {
        const progressData = JSON.parse(savedProgress);
        // 优先使用 currentTime，如果没有则使用 progress 计算
        if (progressData.currentTime && progressData.currentTime > 0) {
          setLastProgress(progressData.currentTime);
        } else if (progressData.progress && progressData.progress > 0) {
          // 如果没有 currentTime，先保存 progress，等视频加载完成后再计算
          setLastProgress(progressData.progress);
        } else {
          setLastProgress(0);
        }
      } catch (error) {
        console.error('解析进度数据失败:', error);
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

    // 获取视频播放地址或播放凭证
    // 根据阿里云 VOD 播放器 SDK，需要使用 vid 和 playauth
    let videoVid = null;
    let videoPlayAuth = null;
    
    if (currentResource.source_id && currentResource.playAuth) {
      // 如果有 source_id 和播放凭证，使用阿里云 VOD 播放方式
      videoVid = currentResource.source_id;
      videoPlayAuth = currentResource.playAuth; // playAuth 是字符串
      console.log('✅ [播放器] 使用阿里云 VOD 播放，vid:', videoVid, 'hasPlayAuth:', !!videoPlayAuth);
    } else if (currentResource.source_id) {
      // 如果没有播放凭证但有 source_id，说明获取播放凭证失败了或还在加载中
      console.warn('⚠️ [播放器] 有 source_id 但没有播放凭证，无法播放视频');
      console.warn('⚠️ [播放器] currentResource 状态:', {
        source_id: currentResource.source_id,
        playAuth: currentResource.playAuth,
        type: currentResource.type,
      });
      message.warning('无法获取视频播放凭证，视频可能尚未完成处理，请稍后再试');
      return; // 不初始化播放器
    } else {
      // 默认地址（用于测试）
      console.warn('⚠️ [播放器] 使用默认测试视频地址');
    }

    try {
      // 构建播放器配置
      const playerConfig = {
        id: 'player-container',
        height: '100%',
        width: '100%',
        autoplay: false,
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
        console.log('使用阿里云 VOD 播放配置，encryptType=1');
      } else {
        // 使用普通视频地址播放（测试用）
        playerConfig.source = 'https://www.bugbank.cn/video/blockchain.mp4';
        console.log('使用默认测试视频地址');
      }
      
      playerInstance.current = new window.Aliplayer(playerConfig, () => {
        console.log('✅ [播放器] 播放器初始化成功');
        console.log('✅ [播放器] 播放器配置:', {
          vid: playerConfig.vid || '无',
          hasPlayAuth: !!playerConfig.playauth,
          source: playerConfig.source || '无',
        });
        disableProgressBar();
        console.log('📝 [播放器] 设置播放器事件监听...');
        setupPlayerEvents();
        startProgressTracking();
        // 恢复播放位置
        restorePlaybackPosition();
        // 注意：学习记录应该在用户真正开始播放视频时才开始，而不是在播放器初始化时
        console.log('📝 [播放器] 播放器初始化完成，等待用户开始播放...');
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
    if (!playerInstance.current) {
      console.warn('⚠️ [播放器] setupPlayerEvents: playerInstance 为空');
      return;
    }

    console.log('📝 [播放器] 开始设置播放器事件监听器');

    // 监听视频准备就绪事件
    playerInstance.current.on('ready', () => {
      console.log('✅ [播放器] 视频准备就绪事件触发');
      // 视频元数据加载完成后，恢复播放位置
      restorePlaybackPosition();
    });

    // 监听视频加载完成事件
    playerInstance.current.on('loadedmetadata', () => {
      console.log('✅ [播放器] 视频元数据加载完成事件触发');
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
      const seekTime = Math.min(targetTime, duration - 1);

      // 如果进度小于5秒，不跳转（可能是新视频或刚看完）
      if (seekTime < 5) {
        hasRestoredPosition.current = true; // 标记为已处理，避免重复尝试
        return;
      }

      // 自动跳转到上次观看位置
      setTimeout(() => {
        try {
          if (playerInstance.current) {
            playerInstance.current.seek(seekTime);
            hasRestoredPosition.current = true; // 标记为已恢复
          }
        } catch (e) {
          console.error('跳转到指定时间失败:', e);
        }
      }, 300);
    } catch (error) {
      console.error('恢复播放位置失败:', error);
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
        
        // 如果学习记录已完成，进度固定为100%
        if (learningRecord && learningRecord.completed_at) {
          setWatchProgress(100);
          // 已完成时，仍然保存当前播放位置（用于续看），但进度显示为100%
          updateVideoProgress(100, currentTime);
        } else {
          // 未完成时，根据当前播放位置计算进度
        const progress = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
          setWatchProgress(progress);
        updateVideoProgress(progress, currentTime);
        }
        
        // 如果已经开始学习，更新心跳（心跳定时器会单独处理，这里只是确保进度同步）
        if (hasStartedLearning.current && currentTime > 0) {
          // 心跳由独立的定时器处理，这里不需要重复调用
        }
      }
    }, 1000); // 改为每秒更新一次，使进度显示更流畅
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
          }).catch(err => {
            console.error('视频结束时心跳上报失败:', err);
          });
        }
      } catch (error) {
        console.error('视频结束时处理失败:', error);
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
    } catch (error) {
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
    } catch (error) {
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
      
      // 进度固定为100%
      setWatchProgress(100);
      
      // 停止心跳
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
      hasStartedLearning.current = false;
    } catch (error) {
      // 静默处理错误，不影响用户体验
    }
  };


  const handleResourceClick = (resourceId) => {
    navigate(`/player/resource/${resourceId}`);
  };

  const handleGoBack = () => {
    navigate(-1);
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

  // 构建扁平化的资源列表（用于目录显示）
  const allResourcesFlat = chapters.flatMap(chapter => {
    const chapterLessons = lessons[chapter.id] || [];
    return chapterLessons.flatMap(lesson => {
      const lessonResources = resources[lesson.id] || [];
      return lessonResources.map(resource => ({
        ...resource,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
      }));
    });
  });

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
            <span className="course-breadcrumb">
              | {courseInfo.title}
            </span>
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
                {(() => {
                  console.log('[目录渲染] 开始渲染目录，chapters:', chapters.length, 'lessons keys:', Object.keys(lessons), 'resources keys:', Object.keys(resources));
                  return null;
                })()}
                {chapters.map((chapter, chapterIndex) => {
                  const chapterLessons = lessons[chapter.id] || [];
                  console.log('[目录渲染] 章节:', chapter.title, '课时数量:', chapterLessons.length);
                  
                  // 过滤掉没有资源的课时
                  const validLessons = chapterLessons.filter(lesson => {
                    const lessonResources = resources[lesson.id] || [];
                    return lessonResources.length > 0;
                  });
                  
                  // 如果章节下没有有效的课时，不显示该章节
                  if (validLessons.length === 0) {
                    return null;
                  }
                  
                  return (
                    <div key={chapter.id} className="directory-chapter">
                      {/* 显示章节标题 */}
                      <div className="chapter-header">
                        <div className="chapter-number">{chapterIndex + 1}.</div>
                        <div className="chapter-title">{chapter.title}</div>
                      </div>
                      
                      {/* 显示课时和资源 - 合并到一行 */}
                      {validLessons.map(lesson => {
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
                            <div className="resource-title">
                              {lesson.title}
                            </div>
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
                                  <div className="progress-bar">
                                    <div 
                                      className="progress-fill"
                                      style={{ width: `${progress}%` }}
                                    />
                                  </div>
                                  <span className="progress-text">{progress}%</span>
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
