import api from './api';

/**
 * 分类服务
 * 参考后端文档：分类管理接口
 */
export const categoryService = {
    // 获取分页分类列表
    getCategoryList: (params = {}) => {
        return api.get('/category', { params });
    },
    
    // 获取分类详情
    getCategoryDetail: (id) => {
        return api.get(`/category/${id}`);
    },
    
    // 创建分类
    createCategory: (params = {}) => {
        return api.post('/category', params);
    },
    
    // 更新分类
    updateCategory: (id, params = {}) => {
        return api.patch(`/category/${id}`, params);
    },
    
    // 删除分类
    deleteCategory: (id) => {
        return api.delete(`/category/${id}`);
    },
};

