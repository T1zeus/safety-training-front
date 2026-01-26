import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Card, message, Spin, Tag, Empty, Button } from 'antd';
import { ArrowLeftOutlined, BookOutlined, PlayCircleOutlined } from '@ant-design/icons';

import './index.less';
import { categoryService } from '../../services/category';
import { courseService } from '../../services/course';

const { Meta } = Card;

function CategoryDetail() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [category, setCategory] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false); // 防止重复加载

  useEffect(() => {
    // 防止重复加载
    if (loadingRef.current) {
      return;
    }
    if (!categoryId) {
      return;
    }
    
    loadingRef.current = true;
    loadCategoryAndCourses();

    // 清理函数
    return () => {
      loadingRef.current = false;
    };
  }, [categoryId, location.pathname]);

  const loadCategoryAndCourses = async () => {
    setLoading(true);
    try {
      // 从 location.state 获取分类信息，如果没有则从 API 获取
      const categoryName = location.state?.categoryName;
      const stateCategoryId = location.state?.categoryId;
      
      let actualCategoryId = categoryId; // 默认使用 URL 参数中的 categoryId
      
      if (categoryName && stateCategoryId) {
        // 如果 state 中有分类信息，使用 state 中的 ID（更准确）
        actualCategoryId = stateCategoryId;
        setCategory({ id: actualCategoryId, name: categoryName });
      } else {
        // 获取分类详情，确保使用正确的分类 ID
        try {
          const categoryResponse = await categoryService.getCategoryDetail(categoryId);
          const categoryData = categoryResponse.data;
          actualCategoryId = categoryData.id || categoryId; // 优先使用 API 返回的 ID
          setCategory({
            id: actualCategoryId,
            name: categoryData.name,
          });
        } catch (error) {
          console.error('加载分类详情失败:', error);
          // 如果获取失败，使用 URL 参数和 state 中的信息
          if (categoryName) {
            setCategory({ id: categoryId, name: categoryName });
          }
        }
      }

      // 加载该分类下的所有课程，使用实际的分类 ID
      await loadCourses(actualCategoryId);
    } catch (error) {
      console.error('加载分类数据失败:', error);
      message.error('加载分类数据失败');
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  const loadCourses = async (actualCategoryId = categoryId) => {
    try {
      const response = await courseService.getCourseList({
        category_id: actualCategoryId,
        all: true,
        sort: '-created_at',
      });
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 转换数据格式并过滤出属于当前分类的课程
      const coursesDataBeforeFilter = responseData.map(course => {
        // 处理分类ID
        // 后端可能返回 categories（对象数组）或 category_ids（ID数组）
        let categoryIds = [];
        
        // 优先处理 categories 字段（对象数组）
        if (course.categories && Array.isArray(course.categories)) {
          // 从 categories 对象数组中提取 id
          categoryIds = course.categories
            .map(cat => cat.id || cat.category_id)
            .filter(id => id)
            .map(id => String(id));
        } 
        // 如果没有 categories，尝试使用 category_ids
        else if (course.category_ids) {
          if (Array.isArray(course.category_ids)) {
            categoryIds = course.category_ids.map(id => String(id)).filter(id => id);
          } else if (typeof course.category_ids === 'string') {
            try {
              const parsed = JSON.parse(course.category_ids);
              categoryIds = Array.isArray(parsed) 
                ? parsed.map(id => String(id)).filter(id => id)
                : [String(course.category_ids)];
            } catch (e) {
              categoryIds = [String(course.category_ids)];
            }
          }
        }
        
        return {
          id: course.id,
          title: course.title,
          description: course.description || '',
          coverImage: course.cover_image || course.cover_url || 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png',
          categoryIds: categoryIds,
        };
      });
      
      const actualCategoryIdStr = String(actualCategoryId);
      
      const coursesData = coursesDataBeforeFilter.filter(course => {
        // 过滤出属于当前分类的课程
        // actualCategoryId 可能是 UUID 或 name，需要同时匹配
        return course.categoryIds.some(cid => 
          String(cid) === actualCategoryIdStr || 
          String(cid) === String(actualCategoryId)
        );
      });

      setCourses(coursesData);
      // 不再在分类详情页加载课程的详细统计信息，改为按需加载
    } catch (error) {
      console.error('加载课程列表失败:', error);
      
      // 如果是404错误，可能是后端在没有数据时返回404，视为空数据
      if (error.status === 404) {
        console.warn('后端返回404，可能是没有课程数据');
        setCourses([]);
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
        message.error(error.message || '加载课程列表失败');
        setCourses([]);
      }
    }
  };

  // 不再在分类详情页加载课程的详细统计信息
  // 这些数据将在课程详情页按需加载

  const getCourseProgress = (courseId) => {
    const progressKey = `course_progress_${courseId}`;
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

  const handleCourseClick = (courseId) => {
    navigate(`/course/${courseId}`);
  };

  // 分类详情页不再检查课程是否有内容，直接显示所有课程
  // 详细内容检查在课程详情页进行

  if (loading) {
    return (
      <div className='category-detail'>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  return (
    <div className='category-detail'>
      <div className="category-header">
        <Button 
          type="text" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/')}
          className="back-button"
        >
          返回首页
        </Button>
        <h1 className="category-title">{category?.name || '分类详情'}</h1>
      </div>

      {courses.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <Empty description="该分类下暂无课程" />
        </div>
      ) : (
        <div className='course-grid'>
          {courses.map(course => {
            // 生成随机背景色和图标
            const colorSchemes = [
              { bg: 'linear-gradient(135deg, #FFD89B 0%, #19547B 100%)', icon: <BookOutlined /> },
              { bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', icon: <PlayCircleOutlined /> },
              { bg: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', icon: <BookOutlined /> },
              { bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', icon: <PlayCircleOutlined /> },
              { bg: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', icon: <BookOutlined /> },
            ];
            const colorScheme = colorSchemes[course.id.charCodeAt(0) % colorSchemes.length];
            const hasImage = course.coverImage && course.coverImage !== 'https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png';
            
            return (
              <Card
                key={course.id}
                className='course-item'
                hoverable
                onClick={() => handleCourseClick(course.id)}
                cover={
                  <div 
                    className="course-cover"
                    style={{ 
                      position: 'relative',
                      width: '100%',
                      height: '180px',
                      overflow: 'hidden',
                      background: hasImage ? 'transparent' : colorScheme.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {hasImage ? (
                      <img
                        draggable={false}
                        alt={course.title}
                        src={course.coverImage}
                        style={{ 
                          width: '100%', 
                          height: '100%', 
                          objectFit: 'cover',
                          display: 'block'
                        }}
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.parentElement.style.background = colorScheme.bg;
                        }}
                      />
                    ) : (
                      <div style={{
                        fontSize: '64px',
                        color: 'rgba(255, 255, 255, 0.9)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {colorScheme.icon}
                      </div>
                    )}
                    <Tag 
                      className="course-tag"
                      color="success"
                      style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        margin: 0,
                        borderRadius: '12px',
                        padding: '4px 12px',
                        border: 'none',
                        background: 'rgba(82, 196, 26, 0.95)',
                        color: '#fff',
                        fontWeight: 600,
                        fontSize: '12px',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
                      }}
                    >
                      原创课
                    </Tag>
                  </div>
                }
              >
                <div className="course-content">
                  <div className="course-title">{course.title}</div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CategoryDetail;

