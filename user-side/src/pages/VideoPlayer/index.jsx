import { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Card, Menu, Breadcrumb } from 'antd';
import {
  ArrowLeftOutlined,
  FileTextOutlined,
  EditOutlined,
  BarChartOutlined,
} from '@ant-design/icons';

import './index.less';
import Exam from '../Exam';

const VideoPlayer = () => {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const playerRef = useRef(null);
  const playerInstance = useRef(null);
  const progressTimer = useRef(null);

  const [courseInfo, setCourseInfo] = useState(null);
  const [currentVideo, setCurrentVideo] = useState(null);
  const [videoList, setVideoList] = useState([]);
  const [activeMenu, setActiveMenu] = useState('courseware');
  const [lastProgress, setLastProgress] = useState(0);

  useEffect(() => {
    if (videoId) {
      loadCourseInfo();
    }
  }, [videoId]);

  useEffect(() => {
    if (currentVideo && activeMenu === 'courseware') {
      if (playerInstance.current) {
        playerInstance.current.dispose();
        playerInstance.current = null;
      }
      loadVideoProgress();
      setTimeout(() => {
        loadScript();
      }, 100);
    }
    return () => {
      if (playerInstance.current) {
        playerInstance.current.dispose();
        playerInstance.current = null;
      }
      if (progressTimer.current) {
        clearInterval(progressTimer.current);
      }
    };
  }, [currentVideo, activeMenu]);

  const loadCourseInfo = () => {
    const mockCourses = {
      1: {
        id: 1,
        title: '安全意识培训',
        categoryId: 1,
        videos: [
          {
            id: 1,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 1,
          },
          {
            id: 2,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 2,
          },
        ],
        hasExam: true,
      },
      2: {
        id: 2,
        title: 'WEB知识扫盲',
        categoryId: 2,
        videos: [
          {
            id: 3,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 1,
          },
          {
            id: 4,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 2,
          },
          {
            id: 5,
            title: '03课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 3,
          },
          {
            id: 6,
            title: '04课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 4,
          },
          {
            id: 7,
            title: '05课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 5,
          },
        ],
        hasExam: true,
      },
      3: {
        id: 3,
        title: '信息安全技术沙龙',
        categoryId: 3,
        videos: [
          {
            id: 8,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 1,
          },
          {
            id: 9,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            order: 2,
          },
        ],
        hasExam: false,
      },
    };

    const courseId = parseInt(videoId) || 1;
    const course = mockCourses[courseId] || mockCourses[1];
    setCourseInfo(course);
    setVideoList(course.videos || []);

    const targetVideo = course.videos.find(v => v.id === parseInt(videoId)) || course.videos[0];
    setCurrentVideo(targetVideo);
  };

  const loadVideoProgress = () => {
    if (!currentVideo) return;
    const progressKey = `video_progress_${currentVideo.id}`;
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
    if (window.Aliplayer) {
      initPlayer();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/aliplayer-min.js';
    script.onload = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/skins/default/aliplayer-min.css';
      document.head.appendChild(link);
      initPlayer();
    };
    document.head.appendChild(script);
  };

  const initPlayer = () => {
    if (!playerRef.current || playerInstance.current || !currentVideo) return;

    const startTime = lastProgress > 0 && currentVideo.duration 
      ? (lastProgress / 100) * currentVideo.duration 
      : 0;

    playerInstance.current = new window.Aliplayer({
      id: 'player-container',
      source: currentVideo.source,
      height: '600px',
      width: '100%',
      autoplay: false,
      isLive: false,
      controlBarVisibility: 'hover',
      useH5Prism: true,
      skinLayout: getSkinLayout(),
    }, () => {
      if (startTime > 0 && playerInstance.current) {
        setTimeout(() => {
          playerInstance.current.seek(startTime);
        }, 500);
      }
      disableProgressBar();
      setupPlayerEvents();
      startProgressTracking();
    });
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
        const newEl = el.cloneNode(true);
        el.parentNode.replaceChild(newEl, el);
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

    playerInstance.current.on('click', (e) => {
      if (e.target && (
        e.target.className.includes('prg-progress') || 
        e.target.className.includes('progress')
      )) {
        e.preventDefault();
        e.stopPropagation();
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
      if (playerInstance.current && currentVideo) {
        const currentTime = playerInstance.current.getCurrentTime();
        const duration = playerInstance.current.getDuration();
        const progress = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
        
        updateVideoProgress(progress, currentTime);
      }
    }, 5000);
  };

  const updateVideoProgress = (progress, currentTime) => {
    if (!currentVideo) return;
    const progressKey = `video_progress_${currentVideo.id}`;
    localStorage.setItem(progressKey, JSON.stringify({
      progress,
      currentTime,
      updateTime: Date.now(),
    }));
  };

  const handleVideoEnded = () => {
    if (!currentVideo) return;
    const progressKey = `video_progress_${currentVideo.id}`;
    localStorage.setItem(progressKey, JSON.stringify({
      progress: 100,
      currentTime: currentVideo.duration,
      updateTime: Date.now(),
    }));
  };

  const handleMenuClick = ({ key }) => {
    setActiveMenu(key);
  };

  const handleVideoClick = (video) => {
    setCurrentVideo(video);
    if (playerInstance.current) {
      playerInstance.current.dispose();
      playerInstance.current = null;
    }
    setLastProgress(0);
  };

  const getVideoProgress = (videoId) => {
    const progressKey = `video_progress_${videoId}`;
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

  const formatTime = (seconds) => {
    if (!seconds) return '00:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleGoBack = () => {
    navigate('/');
  };

  const handleBackToHome = () => {
    navigate('/');
  };

  const menuItems = [
    {
      key: 'courseware',
      icon: <FileTextOutlined />,
      label: '课件',
    },
    {
      key: 'exam',
      icon: <EditOutlined />,
      label: '考试',
      disabled: !courseInfo?.hasExam,
    },
    {
      key: 'record',
      icon: <BarChartOutlined />,
      label: '学习记录',
    },
  ];

  const renderContent = () => {
    if (activeMenu === 'courseware') {
      return (
        <div className="courseware-content">
          <Breadcrumb
            items={[
              { title: '课件' },
              { title: courseInfo?.title || '' },
              { title: currentVideo?.title || '' },
            ]}
            style={{ marginBottom: 16 }}
          />
          <Card className="player-card">
            <div 
              ref={playerRef}
              id="player-container"
              className="player-wrapper"
            />
          </Card>
          <div className="video-list-section">
            <h3 className="section-title">课程视频列表</h3>
            <div className="video-list">
              {videoList.map(video => {
                const progress = getVideoProgress(video.id);
                const isActive = currentVideo?.id === video.id;
                return (
                  <div
                    key={video.id}
                    className={`video-list-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleVideoClick(video)}
                  >
                    <div className="video-item-cover">
                      <img src={video.cover} alt={video.title} />
                      <div className="video-duration">{formatTime(video.duration)}</div>
                    </div>
                    <div className="video-item-info">
                      <div className="video-item-title">{video.title}</div>
                      <div className="video-item-progress">
                        观看进度：{progress}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeMenu === 'exam') {
      return (
        <div className="exam-content">
          <Breadcrumb
            items={[
              { title: '考试' },
              { title: courseInfo?.title || '' },
            ]}
            style={{ marginBottom: 16 }}
          />
          <Exam courseId={courseInfo?.id} />
        </div>
      );
    }

    if (activeMenu === 'record') {
      return (
        <div className="record-content">
          <Breadcrumb
            items={[
              { title: '学习记录' },
              { title: courseInfo?.title || '' },
            ]}
            style={{ marginBottom: 16 }}
          />
          <Card>
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <p>学习记录功能开发中...</p>
              <p style={{ color: '#8c8c8c', marginTop: 8 }}>
                后续将在此显示学习进度统计
              </p>
            </div>
          </Card>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="course-learning-page">
      <div className="course-navbar">
        <div className="navbar-left">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={handleBackToHome}
            className="back-button"
          >
            返回首页
          </Button>
          {courseInfo && (
            <h3 className="course-title">{courseInfo.title}</h3>
          )}
        </div>
        <Menu
          mode="horizontal"
          selectedKeys={[activeMenu]}
          items={menuItems}
          onClick={handleMenuClick}
          className="course-menu"
        />
      </div>
      <div className="course-content">
        {renderContent()}
      </div>
    </div>
  );
};

export default VideoPlayer;