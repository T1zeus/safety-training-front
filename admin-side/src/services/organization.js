import api from './api';

export const organizationService = {
    // 获取分页组织列表
    getOrganizationList: (params = {}) => api.get('/api/v1/organization', { params }),
    // 获取组织详情
    getOrganizationDetail: (name) => api.get(`/api/v1/organization/${name}`),
    // 创建组织
    createOrganization: (params = {}) => api.post('/api/v1/organization', params),
    // 更新组织
    updateOrganization: (name, params = {}) => api.patch(`/api/v1/organization/${name}`, params),
};

