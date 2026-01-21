import api from './api';

/**
 * 课程服务
 * 参考后端文档：课程管理接口
 * 
 * API 文档：
 * - GET /api/v1/course - 获取分页课程列表
 *   Query参数：page, page_size, sort, category_id, title（模糊查询）, all
 *   返回：{ code, message, data: { page_info: {...}, rows: [{ id, title, description, cover_id, cover_url, categories: [{ id, name }], created_at, updated_at, created_by, updated_by }] } }
 * 
 * - POST /api/v1/course - 创建课程
 *   Body参数：title（必需，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, category_ids（可选，数组）
 *   返回：{ code, message, data: { id } }
 * 
 * - GET /api/v1/course/{id} - 获取课程详情
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: { id, title, description, cover_id, cover_url, categories: [{ id, name }], created_at, updated_at, created_by, updated_by } }
 * 
 * - PATCH /api/v1/course/{id} - 更新课程
 *   Path参数：id（必需，UUID格式）
 *   Body参数：title（可选，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, category_ids（可选，数组，传入则全量替换）
 *   返回：{ code, message, data: {} }
 * 
 * - DELETE /api/v1/course/{id} - 删除课程
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: {} }
 */
export const courseService = {
    // 获取分页课程列表
    // 根据 API 文档：GET /api/v1/course
    // Query参数：page, page_size, sort, category_id, title（模糊查询）, all
    getCourseList: (params = {}) => {
        return api.get('/course', { params });
    },
    
    // 获取课程详情
    // 根据 API 文档：GET /api/v1/course/{id}
    // Path参数：id（必需，UUID格式）
    getCourseDetail: (id) => {
        return api.get(`/course/${id}`);
    },
    
    // 创建课程
    // 根据 API 文档：POST /api/v1/course
    // Body参数：title（必需，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, category_ids（可选，数组）
    createCourse: (params = {}) => {
        return api.post('/course', params);
    },
    
    // 更新课程
    // 根据 API 文档：PATCH /api/v1/course/{id}
    // Body参数：title（可选，<=255字符）, description（可选，<=1000字符）, cover_id（可选，UUID格式）, category_ids（可选，数组，传入则全量替换）
    updateCourse: (id, params = {}) => {
        return api.patch(`/course/${id}`, params);
    },
    
    // 删除课程
    // 根据 API 文档：DELETE /api/v1/course/{id}
    // Path参数：id（必需，UUID格式）
    deleteCourse: (id) => {
        return api.delete(`/course/${id}`);
    },
};

