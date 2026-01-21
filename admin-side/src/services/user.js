import api from './api';

export const userService = {
    // 获取分页用户列表
    // 根据 API 文档：GET /api/v1/user
    // Query参数：page, page_size, sort
    // 返回：{ code, message, data: { page_info: {...}, rows: [...] } }
    getUserList: (params = {}) => api.get('/user', { params }),
    
    // 获取用户详情
    // 根据 API 文档：GET /api/v1/user/{name}
    // Path参数：name (必需)
    // 返回：{ code, message, data: { id, name, display_name, owner, is_admin, blocked, created_at, updated_at } }
    getUserDetail: (name) => api.get(`/user/${name}`),
    
    // 更新用户
    // 根据 API 文档：PATCH /api/v1/user/{name}
    // Path参数：name (必需)
    // Body参数：blocked (可选，boolean)
    // 返回：{ code, message, data: {} }
    updateUser: (name, params = {}) => api.patch(`/user/${name}`, params),
};

