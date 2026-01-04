import api from './api';

/**
 * 考试记录服务
 * 参考后端文档：考试记录管理接口
 */
export const examRecordService = {
    // 获取分页考试记录列表（管理）
    getExamRecordList: (params = {}) => {
        return api.get('/exam-record', { params });
    },
    
    // 获取分页我的考试记录
    getMyExamRecords: (params = {}) => {
        return api.get('/exam-record/my', { params });
    },
    
    // 开始考试
    startExam: (params = {}) => {
        return api.post('/exam-record/start', params);
    },
    
    // 获取考试记录详情
    getExamRecordDetail: (id) => {
        return api.get(`/exam-record/${id}`);
    },
    
    // 提交考试
    submitExam: (id, params = {}) => {
        return api.post(`/exam-record/${id}/submit`, params);
    },
};

