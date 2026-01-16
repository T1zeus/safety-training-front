import api from './api';

/**
 * 标签服务
 * 参考后端文档：标签管理接口
 */
export const tagService = {
    // 获取分页标签列表
    getTagList: (params = {}) => {
        return api.get('/tag', { params });
    },
    
    // 获取标签详情
    getTagDetail: (id) => {
        return api.get(`/tag/${id}`);
    },
    
    // 创建标签
    createTag: (params = {}) => {
        return api.post('/tag', params);
    },
    
    // 更新标签
    updateTag: (id, params = {}) => {
        return api.patch(`/tag/${id}`, params);
    },
    
    // 删除标签
    deleteTag: (id) => {
        return api.delete(`/tag/${id}`);
    },
};

