import api from './api';

/**
 * 考试答案服务
 * 参考后端文档：考试答案管理接口
 */
export const examAnswerService = {
    // 获取考试答案列表（按记录ID）
    getExamAnswerList: (params = {}) => {
        return api.get('/exam-answer', { params });
    },
    
    // 获取答案详情
    getExamAnswerDetail: (id) => {
        return api.get(`/exam-answer/${id}`);
    },
};

