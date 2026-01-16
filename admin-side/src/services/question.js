import api from './api';

/**
 * 题目服务
 * 参考后端文档：题库管理接口
 */
export const questionService = {
    // 获取分页题目列表
    getQuestionList: (params = {}) => {
        return api.get('/question', { params });
    },
    
    // 获取题目详情
    getQuestionDetail: (id) => {
        return api.get(`/question/${id}`);
    },
    
    // 创建题目
    createQuestion: (params = {}) => {
        return api.post('/question', params);
    },
    
    // 更新题目
    updateQuestion: (id, params = {}) => {
        return api.patch(`/question/${id}`, params);
    },
    
    // 删除题目
    deleteQuestion: (id) => {
        return api.delete(`/question/${id}`);
    },
    
    // 批量创建题目
    batchCreateQuestion: (params = {}) => {
        return api.post('/question/batch', params);
    },
    
    // 批量更新题目（批量设置标签）
    batchUpdateQuestion: (params = {}) => {
        return api.patch('/question/batch', params);
    },
};

