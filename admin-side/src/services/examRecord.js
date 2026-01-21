import api from './api';

/**
 * 考试记录服务
 * 参考后端文档：考试记录管理接口
 */
export const examRecordService = {
    // 获取分页考试记录列表
    getExamRecordList: (params = {}) => {
        return api.get('/exam-record', { params });
    },
    
    // 获取考试记录详情
    getExamRecordDetail: (id) => {
        return api.get(`/exam-record/${id}`);
    },
};

