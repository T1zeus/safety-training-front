import api from './api';

/**
 * 考试服务
 * 参考后端文档：考试管理接口
 */
export const examService = {
    // 获取分页考试列表
    getExamList: (params = {}) => {
        return api.get('/exam', { params });
    },
    
    // 获取考试详情
    getExamDetail: (id) => {
        return api.get(`/exam/${id}`);
    },
    
    // 获取考试题目列表（含题目详情）
    getExamQuestions: (id) => {
        return api.get(`/exam/${id}/questions`);
    },
    
    // 创建考试
    createExam: (params = {}) => {
        return api.post('/exam', params);
    },
    
    // 更新考试
    updateExam: (id, params = {}) => {
        return api.patch(`/exam/${id}`, params);
    },
    
    // 删除考试
    deleteExam: (id) => {
        return api.delete(`/exam/${id}`);
    },
};

