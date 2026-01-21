import api from './api';

/**
 * 考试记录服务
 * 参考后端文档：考试记录管理接口
 */
export const examRecordService = {
    // 获取分页考试记录列表（管理端使用）
    getExamRecordList: (params = {}) => {
        return api.get('/exam-record', { params });
    },
    
    // 获取分页我的考试记录（用户端使用）
    // 使用 /exam-record 接口，通过 exam_id 和 status 参数筛选
    getMyExamRecords: (params = {}) => {
        return api.get('/exam-record', { params });
    },
    
    // 开始考试
    // 参数: { exam_id: string }
    startExam: (params = {}) => {
        return api.post('/exam-record/start', params);
    },
    
    // 获取考试记录详情
    getExamRecordDetail: (id) => {
        return api.get(`/exam-record/${id}`);
    },
    
    // 提交考试
    // 参数: { answers: [{ question_id: string, answer: any }] }
    submitExam: (id, params = {}) => {
        return api.post(`/exam-record/${id}/submit`, params);
    },
};

