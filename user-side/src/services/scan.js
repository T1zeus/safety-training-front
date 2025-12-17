import api from './api';

export const scanService = {
    // 用户获取活动详情
    getEventDetail: (id) => api.get(`/api/v2/event/${id}`),
    // 用户获取企业详情
    getCompanyDetail: (id) => api.get(`/api/v2/enterprise/${id}`),
    // 用户参加活动
    createParticipant: (params= {}) => api.post(`/api/v2/participant`, params),
    // 用户抽奖
    EidtParticipant: (id, params= {}) => api.patch(`/api/v2/participant/${id}/prize_won`, params),
    // 用户获取参与详情
    getParticipantDetail: (id) => api.get(`/api/v2/participant/${id}`),
};