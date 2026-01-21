import api from './api';

/**
 * 课时服务
 * 参考后端文档：课时管理接口
 * 
 * API 文档：
 * - GET /api/v1/lesson - 获取分页课时列表
 *   Query参数：page, page_size, sort, chapter_id, title（模糊查询）, all
 *   返回：{ code, message, data: { page_info: {...}, rows: [{ id, chapter_id, title, description, cover_id, cover_url, order, created_at, updated_at, created_by, updated_by }] } }
 * 
 * - POST /api/v1/lesson - 创建课时
 *   Body参数：chapter_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
 *   返回：{ code, message, data: { id } }
 * 
 * - GET /api/v1/lesson/{id} - 获取课时详情
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: { id, chapter_id, title, description, cover_id, cover_url, order, created_at, updated_at, created_by, updated_by } }
 * 
 * - PATCH /api/v1/lesson/{id} - 更新课时
 *   Path参数：id（必需，UUID格式）
 *   Body参数：chapter_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
 *   返回：{ code, message, data: {} }
 * 
 * - DELETE /api/v1/lesson/{id} - 删除课时
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: {} }
 */
export const lessonService = {
    // 获取分页课时列表
    // 根据 API 文档：GET /api/v1/lesson
    // Query参数：page, page_size, sort, chapter_id, title（模糊查询）, all
    getLessonList: (params = {}) => {
        return api.get('/lesson', { params });
    },
    
    // 获取课时详情
    // 根据 API 文档：GET /api/v1/lesson/{id}
    // Path参数：id（必需，UUID格式）
    getLessonDetail: (id) => {
        return api.get(`/lesson/${id}`);
    },
    
    // 创建课时
    // 根据 API 文档：POST /api/v1/lesson
    // Body参数：chapter_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
    createLesson: (params = {}) => {
        return api.post('/lesson', params);
    },
    
    // 更新课时
    // 根据 API 文档：PATCH /api/v1/lesson/{id}
    // Body参数：chapter_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, order（可选）
    updateLesson: (id, params = {}) => {
        return api.patch(`/lesson/${id}`, params);
    },
    
    // 删除课时
    // 根据 API 文档：DELETE /api/v1/lesson/{id}
    // Path参数：id（必需，UUID格式）
    deleteLesson: (id) => {
        return api.delete(`/lesson/${id}`);
    },
};

