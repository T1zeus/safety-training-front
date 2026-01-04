import api from './api';

export const userService = {
    // 获取分页用户列表
    getUserList: (params = {}) => api.get('/api/v1/user', { params }),
    // 获取用户详情
    getUserDetail: (name) => api.get(`/api/v1/user/${name}`),
    // 创建用户
    createUser: (params = {}) => api.post('/api/v1/user', params),
    // 更新用户
    updateUser: (name, params = {}) => api.patch(`/api/v1/user/${name}`, params),
    // 删除用户
    deleteUser: (name) => api.delete(`/api/v1/user/${name}`),
};

