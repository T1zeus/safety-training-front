import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, message, Spin, Tag, Empty } from 'antd';
import { 
  BookOutlined, 
  PlayCircleOutlined
} from '@ant-design/icons';

import './index.less';
import { categoryService } from '../../services/category';
import { courseService } from '../../services/course';

const { Meta } = Card;

function Home() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [coursesByCategory, setCoursesByCategory] = useState({}); // { categoryId: [courses] }
  const [loading, setLoading] = useState(false);
  const hasLoadedRef = useRef(false); // 防止重复加载

  useEffect(() => {
    // 防止重复加载
    if (hasLoadedRef.current) {
      return;
    }
    hasLoadedRef.current = true;
    loadCategories();

    // 清理函数
    return () => {
      hasLoadedRef.current = false;
    };
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    try {
      // 获取所有分类（不分页）
      const response = await categoryService.getCategoryList({
        all: true,
        sort: 'order', // 按排序顺序排序
      });
      
      // 处理响应数据
      let responseData = [];
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      // 转换数据格式：后端格式 -> 前端格式
      const categoriesData = responseData.map(category => ({
        id: category.id || category.name,
        name: category.name,
        order: category.order || 0,
      }));

      setCategories(categoriesData);
      console.log('📚 加载的分类列表:', categoriesData);
      // 加载每个分类的课程
      for (const category of categoriesData) {
        await loadCoursesForCategory(category.id);
      }
    } catch (error) {
      console.error('加载分类列表失败:', error);
      message.error(error.message || '加载分类列表失败');
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  const loadCoursesForCategory = async (categoryId) => {
    try {
      const response = await courseService.getCourseList({
        category_id: categoryId,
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
      
      // 转换数据格式
      const coursesData = responseData.map(course => {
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

      setCoursesByCategory(prev => ({
        ...prev,
        [categoryId]: coursesData,
      }));
      console.log(`📦 分类 ${categoryId} 的课程:`, coursesData);
      // 不再在首页加载课程的详细统计信息，改为按需加载
    } catch (error) {
      console.error(`加载分类 ${categoryId} 的课程列表失败:`, error);
      
      // 如果是404错误，可能是后端在没有数据时返回404，视为空数据
      if (error.status === 404) {
        console.warn(`后端返回404，分类 ${categoryId} 可能没有课程数据`);
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: [],
        }));
        // 404时不显示错误提示，静默处理
      } else {
        // 其他错误显示错误提示
        message.error(error.message || `加载分类 ${categoryId} 的课程列表失败`);
        setCoursesByCategory(prev => ({
          ...prev,
          [categoryId]: [],
        }));
      }
    }
  };

  // 不再在首页加载课程的详细统计信息和学习进度
  // 这些数据将在课程详情页按需加载

  const handleCourseClick = (courseId) => {
    // 跳转到课程详情页面
    navigate(`/course/${courseId}`);
  };

  const handleViewAll = (categoryId, categoryName) => {
    // 跳转到分类详情页面，显示该分类下的所有课程
    // 使用 state 传递分类信息，或者使用 URL 参数
    navigate(`/category/${categoryId}`, { 
      state: { 
        categoryName,
        categoryId 
      } 
    });
  };

  // 首页不再检查课程是否有内容，直接显示所有课程
  // 详细内容检查在课程详情页进行

  if (loading) {
    return (
      <div className='home'>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
        </div>
      </div>
    );
  }

  // 首页直接显示所有分类和课程，不再过滤

  return (
    <div className='home'>
      {categories.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          暂无分类数据
        </div>
      ) : (
        categories
          .map(category => {
            const courses = coursesByCategory[category.id] || [];
            
            return (
              <div key={category.id} className='category-section'>
                <div className='category-card'>
                  <div className='category-header'>
                    <h2 className='category-title'>{category.name}</h2>
                    {courses.length > 0 && (
                      <span
                        className="view-all-link"
                        onClick={() => handleViewAll(category.id, category.name)}
                      >
                        全部 &gt;
                      </span>
                    )}
                  </div>
                  <div className='course-list'>
                  {courses.length > 0 ? (
                    courses.map(course => {
                      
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
                    })
                  ) : (
                    <div style={{ textAlign: 'center', padding: '20px 0', color: '#999' }}>
                      该分类下暂无课程
                    </div>
                  )}
                  </div>
                </div>
              </div>
            );
          })
      )}
    </div>
  );
}

export default Home;
