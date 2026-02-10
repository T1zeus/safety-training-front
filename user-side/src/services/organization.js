import api from './api';

export const organizationService = {
    // 获取分页组织列表
    getOrganizationList: (params = {}) => api.get('/organization', { params }),
    // 获取组织详情
    getOrganizationDetail: (name) => api.get(`/organization/${name}`),
    // 更新组织
    updateOrganization: (name, params = {}) => api.patch(`/organization/${name}`, params),
};

