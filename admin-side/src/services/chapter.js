import api from './api';

/**
 * 章节服务
 * 参考后端文档：章节管理接口
 */
export const chapterService = {
    // 获取分页章节列表
    getChapterList: (params = {}) => {
        return api.get('/chapter', { params });
    },
    
    // 获取章节详情
    getChapterDetail: (id) => {
        return api.get(`/chapter/${id}`);
    },
    
    // 创建章节
    createChapter: (params = {}) => {
        return api.post('/chapter', params);
    },
    
    // 更新章节
    updateChapter: (id, params = {}) => {
        return api.patch(`/chapter/${id}`, params);
    },
    
    // 删除章节
    deleteChapter: (id) => {
        return api.delete(`/chapter/${id}`);
    },
};

