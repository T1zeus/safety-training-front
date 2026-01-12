import api from './api';

export const userService = {
    // 获取分页用户列表
    getUserList: (params = {}) => api.get('/user', { params }),
    // 获取用户详情
    getUserDetail: (name) => api.get(`/user/${name}`),
    // 创建用户
    createUser: (params = {}) => api.post('/user', params),
    // 更新用户
    updateUser: (name, params = {}) => api.patch(`/user/${name}`, params),
    // 删除用户
    deleteUser: (name) => api.delete(`/user/${name}`),
};

