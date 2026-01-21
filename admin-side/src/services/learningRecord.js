import api from './api';

/**
 * 学习记录服务
 * 参考后端文档：学习记录模块接口
 */
export const learningRecordService = {
    /**
     * 获取学习记录列表
     * @param {Object} params - 查询参数
     * @param {string} params.lesson_id - 课时ID (可选)
     * @param {string} params.resource_id - 资源ID (可选)
     * @param {string} params.course_id - 课程ID (可选)
     * @param {string} params.chapter_id - 章节ID (可选)
     * @param {string} params.user_name - 用户名(精确查询) (可选)
     * @returns {Promise} 返回 { code, message, data: { rows: [...] } }
     */
    getLearningRecordList: (params = {}) => {
        return api.get('/learning-record', { params });
    },
};

