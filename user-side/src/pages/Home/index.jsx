import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from 'antd';

import './index.less';

const { Meta } = Card;

function Home() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = () => {
    const mockCategories = [
      {
        id: 1,
        name: '安全意识培训',
        videos: [
          {
            id: 1,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 1,
          },
          {
            id: 2,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 1,
          },
        ],
      },
      {
        id: 2,
        name: 'WEB知识扫盲',
        videos: [
          {
            id: 3,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 2,
          },
          {
            id: 4,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 2,
          },
          {
            id: 5,
            title: '03课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 2,
          },
          {
            id: 6,
            title: '04课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 2,
          },
          {
            id: 7,
            title: '05课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 2,
          },
        ],
      },
      {
        id: 3,
        name: '信息安全技术沙龙',
        videos: [
          {
            id: 8,
            title: '01课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 3,
          },
          {
            id: 9,
            title: '02课 个人信息保护合规审计',
            cover: 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
            source: 'https://www.bugbank.cn/video/blockchain.mp4',
            duration: 3600,
            categoryId: 3,
          },
        ],
      },
    ];
    setCategories(mockCategories);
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

  const handleVideoClick = (videoId) => {
    navigate(`/player/${videoId}`);
  };

  const handleViewAll = (categoryId) => {
    navigate('/');
  };

  return (
    <div className='home'>
      {categories.map(category => (
        <Card
          key={category.id}
          title={category.name}
          extra={
            <span
              className="view-all-link"
              onClick={() => handleViewAll(category.id)}
            >
              全部 &gt;
            </span>
          }
          className='vedio-card'
        >
          <div className='vedio-list'>
            {category.videos.map(video => {
              const progress = getVideoProgress(video.id);
              return (
                <Card
                  key={video.id}
                  className='vedio-item'
                  hoverable
                  onClick={() => handleVideoClick(video.id)}
                  cover={
                    <img
                      draggable={false}
                      alt={video.title}
                      src={video.cover}
                    />
                  }
                >
                  <Meta
                    title={video.title}
                    description={`观看进度：${progress}%`}
                  />
                </Card>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}

export default Home