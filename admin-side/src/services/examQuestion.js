import api from './api';

/**
 * 考试题目关联服务
 * 参考后端文档：考试题目关联接口
 */
export const examQuestionService = {
    // 获取考试题目列表
    getExamQuestionList: (params = {}) => {
        return api.get('/exam-question', { params });
    },
    
    // 添加考试题目
    addExamQuestion: (params = {}) => {
        return api.post('/exam-question', params);
    },
    
    // 批量添加考试题目
    batchAddExamQuestion: (params = {}) => {
        return api.post('/exam-question/batch', params);
    },
    
    // 更新考试题目（分值/顺序）
    updateExamQuestion: (id, params = {}) => {
        return api.patch(`/exam-question/${id}`, params);
    },
    
    // 移除考试题目
    removeExamQuestion: (id) => {
        return api.delete(`/exam-question/${id}`);
    },
};

