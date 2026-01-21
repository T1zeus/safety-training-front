import api from './api';

/**
 * 章节服务
 * 参考后端文档：章节管理接口
 * 
 * API 文档：
 * - GET /api/v1/chapter - 获取分页章节列表
 *   Query参数：page, page_size, sort, course_id, title（模糊查询）, all
 *   返回：{ code, message, data: { page_info: {...}, rows: [{ id, course_id, title, description, order, created_at, updated_at, created_by, updated_by }] } }
 * 
 * - POST /api/v1/chapter - 创建章节
 *   Body参数：course_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, order（可选）
 *   返回：{ code, message, data: { id } }
 * 
 * - GET /api/v1/chapter/{id} - 获取章节详情
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: { id, course_id, title, description, order, created_at, updated_at, created_by, updated_by } }
 * 
 * - PATCH /api/v1/chapter/{id} - 更新章节
 *   Path参数：id（必需，UUID格式）
 *   Body参数：course_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, order（可选）
 *   返回：{ code, message, data: {} }
 * 
 * - DELETE /api/v1/chapter/{id} - 删除章节
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: {} }
 */
export const chapterService = {
    // 获取分页章节列表
    // 根据 API 文档：GET /api/v1/chapter
    // Query参数：page, page_size, sort, course_id, title（模糊查询）, all
    getChapterList: (params = {}) => {
        return api.get('/chapter', { params });
    },
    
    // 获取章节详情
    // 根据 API 文档：GET /api/v1/chapter/{id}
    // Path参数：id（必需，UUID格式）
    getChapterDetail: (id) => {
        return api.get(`/chapter/${id}`);
    },
    
    // 创建章节
    // 根据 API 文档：POST /api/v1/chapter
    // Body参数：course_id（必需，UUID格式）, title（必需，<=255字符）, description（可选，<=1000字符）, order（可选）
    createChapter: (params = {}) => {
        return api.post('/chapter', params);
    },
    
    // 更新章节
    // 根据 API 文档：PATCH /api/v1/chapter/{id}
    // Body参数：course_id（可选，UUID格式）, title（可选，<=255字符）, description（可选，<=1000字符）, order（可选）
    updateChapter: (id, params = {}) => {
        return api.patch(`/chapter/${id}`, params);
    },
    
    // 删除章节
    // 根据 API 文档：DELETE /api/v1/chapter/{id}
    // Path参数：id（必需，UUID格式）
    deleteChapter: (id) => {
        return api.delete(`/chapter/${id}`);
    },
};

