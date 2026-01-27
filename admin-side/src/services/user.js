import api from './api';

export const userService = {
    // 获取分页用户列表
    // 根据 API 文档：GET /api/v1/user
    // Query参数：page, page_size, sort, owner (可选，所属组织精确查询)
    // 返回：{ code, message, data: { page_info: {...}, rows: [...] } }
    getUserList: (params = {}) => api.get('/user', { params }),
    
    // 获取用户详情
    // 根据 API 文档：GET /api/v1/user/{owner}/{name}
    // Path参数：owner (所属组织，必需), name (用户名，必需)
    // 返回：{ code, message, data: { id, name, display_name, owner, is_admin, blocked, created_at, updated_at } }
    getUserDetail: (owner, name) => api.get(`/user/${owner}/${name}`),
    
    // 更新用户
    // 根据 API 文档：PATCH /api/v1/user/{owner}/{name}
    // Path参数：owner (所属组织，必需), name (用户名，必需)
    // Body参数：blocked (可选，boolean)
    // 返回：{ code, message, data: {} }
    updateUser: (owner, name, params = {}) => api.patch(`/user/${owner}/${name}`, params),
};

