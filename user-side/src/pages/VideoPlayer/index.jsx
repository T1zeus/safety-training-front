import React, { useRef, useEffect, useState } from 'react';

const VideoPlayer = () => {
  const playerRef = useRef(null);
  const playerInstance = useRef(null);

  useEffect(() => {
    // 动态加载 Aliplayer 脚本
    const loadScript = () => {
      if (window.Aliplayer) {
        initPlayer();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/aliplayer-min.js';
      script.onload = () => {
        // 加载样式
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://g.alicdn.com/apsara-media-box/imp-web-player/2.28.5/skins/default/aliplayer-min.css';
        document.head.appendChild(link);
        
        initPlayer();
      };
      document.head.appendChild(script);
    };

    const initPlayer = () => {
      if (!playerRef.current || playerInstance.current) return;

      playerInstance.current = new window.Aliplayer({
        id: 'player-container',
        source: 'https://www.bugbank.cn/video/blockchain.mp4',
        height: '100vh',
        autoplay: false,
        isLive: false,
        controlBarVisibility: 'hover',
        useH5Prism: true,
        skinLayout: getSkinLayout(),
      }, () => {
        console.log('播放器初始化完成');
        
        // 初始化后禁用进度条
        disableProgressBar();
        
        // 设置事件监听
        setupPlayerEvents();
      });
    };

    const getSkinLayout = () => {
      // 自定义布局，不包含进度条组件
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
            // 注意：这里不包含 "progress" 组件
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
        // 确保播放器DOM已渲染
        const progressElements = document.querySelectorAll('.prg-progress, .progress');
        progressElements.forEach(el => {
          el.style.pointerEvents = 'none';
          el.style.opacity = '0.5';
          
          // 移除所有事件监听器
          const newEl = el.cloneNode(true);
          el.parentNode.replaceChild(newEl, el);
        });
      }, 1000);
    };

    const setupPlayerEvents = () => {
      if (!playerInstance.current) return;

      // 监听试图跳转的事件
      playerInstance.current.on('seek', () => {
        // 阻止所有跳转操作
        if (playerInstance.current) {
          const currentTime = playerInstance.current.getCurrentTime();
          playerInstance.current.seek(currentTime);
        }
      });

      // 监听点击事件
      playerInstance.current.on('click', (e) => {
        // 检查是否点击了进度条区域
        if (e.target && (
          e.target.className.includes('prg-progress') || 
          e.target.className.includes('progress')
        )) {
          e.preventDefault();
          e.stopPropagation();
        }
      });
    };

    loadScript();

    // 清理函数
    return () => {
      if (playerInstance.current) {
        playerInstance.current.dispose();
        playerInstance.current = null;
      }
    };
  }, []);

  return (
    <div className="native-player-container">
      {/* <h2>原生 Aliplayer 播放器（禁用进度条）</h2> */}
      
      <div 
        ref={playerRef}
        id="player-container"
        className="player-wrapper"
      />
    </div>
  );
};

export default VideoPlayer;