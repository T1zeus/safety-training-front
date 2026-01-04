import api from './api';

/**
 * 课时服务
 * 参考后端文档：课时管理接口
 */
export const lessonService = {
    // 获取分页课时列表
    getLessonList: (params = {}) => {
        return api.get('/lesson', { params });
    },
    
    // 获取课时详情
    getLessonDetail: (id) => {
        return api.get(`/lesson/${id}`);
    },
    
    // 创建课时
    createLesson: (params = {}) => {
        return api.post('/lesson', params);
    },
    
    // 更新课时
    updateLesson: (id, params = {}) => {
        return api.patch(`/lesson/${id}`, params);
    },
    
    // 删除课时
    deleteLesson: (id) => {
        return api.delete(`/lesson/${id}`);
    },
};

