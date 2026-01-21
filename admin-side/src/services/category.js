import api from './api';

/**
 * 分类服务
 * 参考后端文档：分类管理接口
 * 
 * API 文档：
 * - GET /api/v1/category - 获取分页分类列表
 *   Query参数：page, page_size, sort, name（模糊查询）, all（是否获取全部）
 *   返回：{ code, message, data: { page_info: {...}, rows: [...] } }
 * 
 * - POST /api/v1/category - 创建分类
 *   Body参数：name（必需，<=100字符）, order（可选）
 *   返回：{ code, message, data: { id } }
 * 
 * - GET /api/v1/category/{id} - 获取分类详情
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: { id, name, order, created_at, updated_at, created_by, updated_by } }
 * 
 * - PATCH /api/v1/category/{id} - 更新分类
 *   Path参数：id（必需，UUID格式）
 *   Body参数：name（可选，<=100字符）, order（可选）
 *   返回：{ code, message, data: {} }
 * 
 * - DELETE /api/v1/category/{id} - 删除分类
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: {} }
 */
export const categoryService = {
    // 获取分页分类列表
    // 根据 API 文档：GET /api/v1/category
    // Query参数：page, page_size, sort, name（模糊查询）, all（是否获取全部）
    getCategoryList: (params = {}) => {
        return api.get('/category', { params });
    },
    
    // 获取分类详情
    // 根据 API 文档：GET /api/v1/category/{id}
    // Path参数：id（必需，UUID格式）
    getCategoryDetail: (id) => {
        return api.get(`/category/${id}`);
    },
    
    // 创建分类
    // 根据 API 文档：POST /api/v1/category
    // Body参数：name（必需，<=100字符）, order（可选）
    createCategory: (params = {}) => {
        return api.post('/category', params);
    },
    
    // 更新分类
    // 根据 API 文档：PATCH /api/v1/category/{id}
    // Body参数：name（可选，<=100字符）, order（可选）
    updateCategory: (id, params = {}) => {
        return api.patch(`/category/${id}`, params);
    },
    
    // 删除分类
    // 根据 API 文档：DELETE /api/v1/category/{id}
    // Path参数：id（必需，UUID格式）
    deleteCategory: (id) => {
        return api.delete(`/category/${id}`);
    },
};

