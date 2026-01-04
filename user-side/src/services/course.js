import api from './api';

/**
 * 课程服务
 * 参考后端文档：课程管理接口
 */
export const courseService = {
    // 获取分页课程列表
    getCourseList: (params = {}) => {
        return api.get('/course', { params });
    },
    
    // 获取课程详情
    getCourseDetail: (id) => {
        return api.get(`/course/${id}`);
    },
    
    // 创建课程
    createCourse: (params = {}) => {
        return api.post('/course', params);
    },
    
    // 更新课程
    updateCourse: (id, params = {}) => {
        return api.patch(`/course/${id}`, params);
    },
    
    // 删除课程
    deleteCourse: (id) => {
        return api.delete(`/course/${id}`);
    },
};

