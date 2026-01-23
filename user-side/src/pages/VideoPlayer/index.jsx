import { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Spin, message } from 'antd';
import {
  ArrowLeftOutlined,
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

  useEffect(() => {
    if (resourceId) {
      loadResourceDetail();
    }
  }, [resourceId]);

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

      // 先保存完整的资源数据（包括 related_type 和 related_id）
      console.log('📦 [学习记录] 资源详情API响应（原始数据）:', resourceData);
      console.log('📦 [学习记录] 资源详情关键字段:', {
        id: resourceData.id,
        title: resourceData.title,
        type: resourceData.type,
        lesson_id: resourceData.lesson_id,
        related_type: resourceData.related_type,
        related_id: resourceData.related_id,
        source_id: resourceData.source_id,
      });
      
      // 根据文档：课时视频通过设置 related_type=lesson、related_id=课时ID 来关联
      // 获取课时ID：优先使用 lesson_id，如果没有则从 related_type 和 related_id 获取
      let lessonId = resourceData.lesson_id;
      console.log('📦 [学习记录] 第一步：检查 lesson_id:', lessonId);
      
      // 如果 lesson_id 不存在，尝试从 related_type 和 related_id 获取
      if (!lessonId) {
        console.log('📦 [学习记录] lesson_id 不存在，检查 related_type 和 related_id:', {
          related_type: resourceData.related_type,
          related_id: resourceData.related_id,
        });
        
        // 根据文档：当 related_type=lesson 时，related_id 就是课时ID
        if (resourceData.related_type === 'lesson' && resourceData.related_id) {
          lessonId = resourceData.related_id;
          console.log('✅ [学习记录] 从 related_id 获取课时ID（related_type=lesson）:', lessonId);
        } else {
          console.warn('⚠️ [学习记录] related_type 不是 "lesson" 或 related_id 为空:', {
            related_type: resourceData.related_type,
            related_id: resourceData.related_id,
          });
        }
      } else {
        console.log('✅ [学习记录] 使用 lesson_id 作为课时ID:', lessonId);
      }
      
      console.log('📦 [学习记录] 最终获取到的课时ID:', lessonId);
      
      // 先加载课时信息（在获取播放凭证之前，确保课时数据可用）
      if (lessonId) {
        console.log('📦 [学习记录] 准备调用 loadLessonAndCourse，课时ID:', lessonId);
        try {
          await loadLessonAndCourse(lessonId);
          console.log('✅ [学习记录] loadLessonAndCourse 调用完成');
        } catch (error) {
          console.error('❌ [学习记录] loadLessonAndCourse 调用失败:', error);
          console.error('❌ [学习记录] 错误详情:', {
            message: error.message,
            status: error.status,
            statusText: error.statusText,
            data: error.data,
          });
        }
      } else {
        console.error('❌ [学习记录] 无法获取课时ID，资源数据:', {
          lesson_id: resourceData.lesson_id,
          related_type: resourceData.related_type,
          related_id: resourceData.related_id,
          fullResourceData: resourceData,
        });
        message.warning('无法获取课时信息，学习记录功能可能无法正常使用');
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
    } catch (error) {
      console.error('加载资源详情失败:', error);
      message.error(error.message || '加载资源详情失败');
      setCurrentResource(null);
    } finally {
      setLoading(false);
    }
  };

  const loadLessonAndCourse = async (lessonId) => {
    console.log('📚 [学习记录] loadLessonAndCourse 函数被调用，课时ID:', lessonId);
    
    if (!lessonId) {
      console.error('❌ [学习记录] loadLessonAndCourse: 课时ID为空');
      return;
    }
    
    try {
      console.log('📚 [学习记录] 开始加载课时详情，调用 lessonService.getLessonDetail...');
      // 加载课时详情
      const lessonResponse = await lessonService.getLessonDetail(lessonId);
      console.log('📚 [学习记录] 课时详情API响应:', lessonResponse);
      
      const lessonData = lessonResponse.data;
      console.log('📚 [学习记录] 课时详情数据:', lessonData);
      
      if (!lessonData) {
        console.error('❌ [学习记录] 课时详情数据为空');
        message.error('课时不存在');
        return;
      }

      setCurrentLesson(lessonData);
      console.log('✅ [学习记录] currentLesson 已设置:', {
        id: lessonData.id,
        title: lessonData.title,
        chapter_id: lessonData.chapter_id,
      });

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
          // 加载课程详情和完整结构
          await loadCourseStructure(courseId);
        }
      }
    } catch (error) {
      console.error('加载课时和课程信息失败:', error);
      message.error(error.message || '加载课时和课程信息失败');
      setCurrentLesson(null);
      setCurrentChapter(null);
    }
  };

  const loadCourseStructure = async (courseId) => {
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
        chaptersData = chaptersResponse.data.data || chaptersResponse.data.items || [];
      }

      setChapters(chaptersData);

      // 加载每个章节的课时和资源
      for (const chapter of chaptersData) {
        await loadLessonsForChapter(chapter.id);
      }
    } catch (error) {
      console.error('加载课程结构失败:', error);
      message.error(error.message || '加载课程结构失败');
      setCourseInfo(null);
      setChapters([]);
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
      console.error('加载课时列表失败:', error);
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
      console.error('加载资源列表失败:', error);
      message.error(error.message || '加载资源列表失败');
      setResources(prev => ({
        ...prev,
        [lessonId]: [],
      }));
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
        height: '600px',
        width: '100%',
        autoplay: false,
        isLive: false,
        controlBarVisibility: 'hover',
        useH5Prism: true,
        skinLayout: getSkinLayout(),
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
      console.log('🎬 [学习记录] 视频开始播放事件触发');
      console.log('🎬 [学习记录] 当前状态:', {
        hasStartedLearning: hasStartedLearning.current,
        currentResource: currentResource ? { id: currentResource.id, title: currentResource.title } : null,
        currentLesson: currentLesson ? { id: currentLesson.id, title: currentLesson.title } : null,
      });
      // 只有在用户真正开始播放时才开始学习记录
      if (!hasStartedLearning.current) {
        console.log('🎬 [学习记录] 准备开始学习记录...');
        startLearningRecord();
      } else {
        console.log('🎬 [学习记录] 学习记录已开始，跳过');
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

  // 恢复播放位置
  const restorePlaybackPosition = () => {
    // 如果已经恢复过位置，不再重复恢复
    if (hasRestoredPosition.current) {
      return;
    }

    if (!playerInstance.current || !currentResource || lastProgress <= 0) {
      return;
    }

    try {
      const duration = playerInstance.current.getDuration();
      if (!duration || duration <= 0) {
        console.log('视频时长未加载，延迟恢复播放位置');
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
            console.warn('视频时长加载超时，放弃恢复播放位置');
          }
        }, 500);
        return;
      }

      let seekTime = 0;
      
      // 如果 lastProgress 是秒数（大于100），直接使用
      if (lastProgress > 100) {
        seekTime = Math.min(lastProgress, duration - 1); // 确保不超过视频时长
      } else {
        // 如果 lastProgress 是百分比（0-100），转换为秒数
        seekTime = Math.min((lastProgress / 100) * duration, duration - 1);
      }

      // 如果进度小于5秒，不跳转（可能是新视频或刚看完）
      if (seekTime < 5) {
        console.log('播放位置太靠前，不恢复:', seekTime);
        hasRestoredPosition.current = true; // 标记为已处理，避免重复尝试
        return;
      }

      console.log(`恢复播放位置: ${seekTime.toFixed(2)}秒 (${((seekTime / duration) * 100).toFixed(1)}%)`);
      
      // 跳转到指定位置
      setTimeout(() => {
        try {
          if (playerInstance.current) {
            playerInstance.current.seek(seekTime);
            console.log('已跳转到上次观看位置');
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
        const progress = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
        
        updateVideoProgress(progress, currentTime);
        
        // 如果已经开始学习，更新心跳（心跳定时器会单独处理，这里只是确保进度同步）
        if (hasStartedLearning.current && currentTime > 0) {
          // 心跳由独立的定时器处理，这里不需要重复调用
        }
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
    console.log('📝 [学习记录] startLearningRecord 函数被调用');
    console.log('📝 [学习记录] 检查条件:', {
      currentResource: currentResource ? { id: currentResource.id, title: currentResource.title, type: currentResource.type } : null,
      currentLesson: currentLesson ? { id: currentLesson.id, title: currentLesson.title } : null,
      hasStartedLearning: hasStartedLearning.current,
    });
    
    if (!currentResource) {
      console.warn('⚠️ [学习记录] 开始学习记录失败: currentResource 为空');
      return;
    }
    
    if (!currentLesson) {
      console.warn('⚠️ [学习记录] 开始学习记录失败: currentLesson 为空');
      return;
    }
    
    if (hasStartedLearning.current) {
      console.warn('⚠️ [学习记录] 开始学习记录失败: 学习记录已开始');
      return;
    }
    
    try {
      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
      };
      console.log('📝 [学习记录] 调用 startLearning API，参数:', params);
      
      const response = await learningRecordService.startLearning(params);
      console.log('✅ [学习记录] startLearning API 响应:', response);
      
      hasStartedLearning.current = true;
      console.log('✅ [学习记录] 学习记录已开始，hasStartedLearning 设置为 true');
      
      // 开始心跳上报（每5秒一次）
      console.log('📝 [学习记录] 准备开始心跳上报...');
      startHeartbeat();
    } catch (error) {
      console.error('❌ [学习记录] 开始学习记录失败:', error);
      console.error('❌ [学习记录] 错误详情:', {
        message: error.message,
        status: error.status,
        statusText: error.statusText,
        data: error.data,
      });
      
      // 输出后端返回的详细错误信息
      if (error.data) {
        console.error('❌ [学习记录] 后端错误详情:', {
          code: error.data.code,
          message: error.data.message,
          data: error.data.data, // 可能包含更详细的数据库错误信息
          fullData: error.data,
        });
        
        // 如果 error.data.data 中有更详细的错误信息，也输出
        if (error.data.data) {
          console.error('❌ [学习记录] 数据库错误详情:', error.data.data);
        }
      }
      
      // 500 错误通常是后端问题，不显示错误提示，避免影响用户体验
      // 但记录详细日志以便调试
      if (error.status === 500) {
        console.error('❌ [学习记录] 后端服务器错误（500），错误代码:', error.data?.code, '错误信息:', error.data?.message);
        console.error('❌ [学习记录] 这通常是后端数据库操作失败，请检查后端日志或联系管理员');
      }
    }
  };

  // 开始心跳上报
  const startHeartbeat = () => {
    console.log('💓 [学习记录] startHeartbeat 函数被调用');
    
    if (heartbeatTimer.current) {
      console.log('💓 [学习记录] 清除旧的心跳定时器');
      clearInterval(heartbeatTimer.current);
    }

    console.log('💓 [学习记录] 创建心跳定时器，间隔: 5秒');
    heartbeatTimer.current = setInterval(() => {
      console.log('💓 [学习记录] 心跳定时器触发');
      sendHeartbeat();
    }, 5000); // 每5秒上报一次
    console.log('✅ [学习记录] 心跳定时器已启动');
  };

  // 发送心跳
  const sendHeartbeat = async () => {
    console.log('💓 [学习记录] sendHeartbeat 函数被调用');
    console.log('💓 [学习记录] 检查条件:', {
      currentResource: currentResource ? { id: currentResource.id, title: currentResource.title } : null,
      currentLesson: currentLesson ? { id: currentLesson.id, title: currentLesson.title } : null,
      playerInstance: !!playerInstance.current,
    });
    
    if (!currentResource) {
      console.warn('⚠️ [学习记录] 心跳上报失败: currentResource 为空');
      return;
    }
    
    if (!currentLesson) {
      console.warn('⚠️ [学习记录] 心跳上报失败: currentLesson 为空');
      return;
    }
    
    if (!playerInstance.current) {
      console.warn('⚠️ [学习记录] 心跳上报失败: playerInstance 为空');
      return;
    }

    try {
      const currentTime = Math.floor(playerInstance.current.getCurrentTime() || 0);
      console.log('💓 [学习记录] 当前播放位置:', currentTime, '秒');
      
      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
        current_position: currentTime,
      };
      console.log('💓 [学习记录] 调用 heartbeat API，参数:', params);
      
      const response = await learningRecordService.heartbeat(params);
      console.log('✅ [学习记录] heartbeat API 响应:', response);
      console.log('✅ [学习记录] 心跳上报成功，位置:', currentTime, '秒');
    } catch (error) {
      console.error('❌ [学习记录] 心跳上报失败:', error);
      console.error('❌ [学习记录] 错误详情:', {
        message: error.message,
        status: error.status,
        statusText: error.statusText,
        data: error.data,
      });
      
      // 输出后端返回的详细错误信息
      if (error.data) {
        console.error('❌ [学习记录] 后端错误详情:', {
          code: error.data.code,
          message: error.data.message,
          data: error.data.data, // 可能包含更详细的数据库错误信息
          fullData: error.data,
        });
        
        // 如果 error.data.data 中有更详细的错误信息，也输出
        if (error.data.data) {
          console.error('❌ [学习记录] 数据库错误详情:', error.data.data);
        }
      }
      
      // 心跳失败不影响播放，只记录日志
      // 如果是 500 错误，可能是后端问题
      if (error.status === 500) {
        console.error('❌ [学习记录] 心跳上报后端服务器错误（500），错误代码:', error.data?.code, '错误信息:', error.data?.message);
        console.error('❌ [学习记录] 这通常是后端数据库操作失败，请检查后端日志或联系管理员');
      }
    }
  };

  // 完成学习记录
  const completeLearningRecord = async () => {
    console.log('🏁 [学习记录] completeLearningRecord 函数被调用');
    console.log('🏁 [学习记录] 检查条件:', {
      currentResource: currentResource ? { id: currentResource.id, title: currentResource.title } : null,
      currentLesson: currentLesson ? { id: currentLesson.id, title: currentLesson.title } : null,
      playerInstance: !!playerInstance.current,
    });
    
    if (!currentResource) {
      console.warn('⚠️ [学习记录] 完成学习记录失败: currentResource 为空');
      return;
    }
    
    if (!currentLesson) {
      console.warn('⚠️ [学习记录] 完成学习记录失败: currentLesson 为空');
      return;
    }

    try {
      let currentTime = 0;
      if (playerInstance.current) {
        currentTime = Math.floor(playerInstance.current.getCurrentTime() || 0);
      }
      console.log('🏁 [学习记录] 最终播放位置:', currentTime, '秒');

      const params = {
        lesson_id: currentLesson.id,
        resource_id: currentResource.id,
        current_position: currentTime,
      };
      console.log('🏁 [学习记录] 调用 completeLearning API，参数:', params);
      
      const response = await learningRecordService.completeLearning(params);
      console.log('✅ [学习记录] completeLearning API 响应:', response);
      console.log('✅ [学习记录] 学习记录已完成');
      
      // 停止心跳
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
        console.log('🏁 [学习记录] 心跳定时器已停止');
      }
      hasStartedLearning.current = false;
      console.log('🏁 [学习记录] hasStartedLearning 设置为 false');
    } catch (error) {
      console.error('❌ [学习记录] 完成学习记录失败:', error);
      console.error('❌ [学习记录] 错误详情:', {
        message: error.message,
        status: error.status,
        statusText: error.statusText,
        data: error.data,
      });
      
      // 输出后端返回的详细错误信息
      if (error.data) {
        console.error('❌ [学习记录] 后端错误详情:', {
          code: error.data.code,
          message: error.data.message,
          data: error.data.data, // 可能包含更详细的数据库错误信息
          fullData: error.data,
        });
        
        // 如果 error.data.data 中有更详细的错误信息，也输出
        if (error.data.data) {
          console.error('❌ [学习记录] 数据库错误详情:', error.data.data);
        }
      }
      
      // 500 错误通常是后端问题，不显示错误提示，避免影响用户体验
      // 但记录详细日志以便调试
      if (error.status === 500) {
        console.error('❌ [学习记录] 后端服务器错误（500），错误代码:', error.data?.code, '错误信息:', error.data?.message);
        console.error('❌ [学习记录] 这通常是后端数据库操作失败，请检查后端日志或联系管理员');
      }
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
        {/* 顶部返回按钮 */}
        <div className="player-header">
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={handleGoBack}
            type="text"
          >
            返回
          </Button>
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
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
