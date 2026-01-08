import api from './api';

export const organizationService = {
    // 获取分页组织列表
    getOrganizationList: (params = {}) => api.get('/organization', { params }),
    // 获取组织详情
    getOrganizationDetail: (name) => api.get(`/organization/${name}`),
    // 创建组织
    createOrganization: (params = {}) => {
        console.log('=== 创建组织请求 ===');
        console.log('请求路径: POST /organization');
        console.log('请求参数:', params);
        return api.post('/organization', params);
    },
    // 更新组织
    updateOrganization: (name, params = {}) => api.patch(`/organization/${name}`, params),
};

