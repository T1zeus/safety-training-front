import api from './api';

/**
 * 资源服务
 * 参考后端文档：资源管理接口
 * 
 * API 文档：
 * - GET /api/v1/resource - 获取分页资源列表
 *   Query参数：related_type（枚举：chapter, course, lesson）, related_id（UUID格式）, all, page, page_size, sort, type
 *   返回：{ code, message, data: { page_info: {...}, rows: [{ id, title, description, related_type, related_id, type, source, source_id, duration, cover_image, url, source_status, created_at, updated_at, created_by, updated_by }] } }
 * 
 * - POST /api/v1/resource - 创建资源
 *   Body参数：title（必需，<=120字符）, description（可选）, related_type（可选，枚举：chapter, course, lesson）, related_id（可选，UUID格式）, type（必需，枚举：1=视频, 2=图片）, source（必需，枚举：vod=阿里云VOD）, file_name（必需）
 *   返回：{ code, message, data: { id, source_id, upload_address, upload_auth } }
 * 
 * - GET /api/v1/resource/{id} - 获取资源详情
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: { id, title, description, related_type, related_id, type, source, source_id, duration, cover_image, url, source_status, created_at, updated_at, created_by, updated_by } }
 * 
 * - PATCH /api/v1/resource/{id} - 更新资源
 *   Path参数：id（必需，UUID格式）
 *   Body参数：title（可选，<=120字符）, description（可选）, related_type（可选，枚举：chapter, course, lesson）, related_id（可选，UUID格式）
 *   返回：{ code, message, data: {} }
 * 
 * - DELETE /api/v1/resource/{id} - 删除资源
 *   Path参数：id（必需，UUID格式）
 *   返回：{ code, message, data: {} }
 * 
 * - POST /api/v1/resource/refresh-upload/{source_id} - 刷新上传凭证
 *   Path参数：source_id（必需）
 *   返回：{ code, message, data: { upload_address, upload_auth } }
 * 
 * - GET /api/v1/resource/video-play-auth/{source_id} - 获取视频播放凭证
 *   Path参数：source_id（必需）
 *   返回：{ code, message, data: { play_auth } }
 */
export const resourceService = {
    // 获取分页资源列表
    // 根据 API 文档：GET /api/v1/resource
    // Query参数：related_type（枚举：chapter, course, lesson）, related_id（UUID格式）, all, page, page_size, sort, type
    getResourceList: (params = {}) => {
        return api.get('/resource', { params });
    },
    
    // 获取资源详情
    // 根据 API 文档：GET /api/v1/resource/{id}
    // Path参数：id（必需，UUID格式）
    getResourceDetail: (id) => {
        return api.get(`/resource/${id}`);
    },
    
    // 创建资源
    // 根据 API 文档：POST /api/v1/resource
    // Body参数：title（必需，<=120字符）, description（可选）, related_type（可选，枚举：chapter, course, lesson）, related_id（可选，UUID格式）, type（必需，枚举：1=视频, 2=图片）, source（必需，枚举：vod=阿里云VOD）, file_name（必需）
    createResource: (params = {}) => {
        return api.post('/resource', params);
    },
    
    // 更新资源
    // 根据 API 文档：PATCH /api/v1/resource/{id}
    // Body参数：title（可选，<=120字符）, description（可选）, related_type（可选，枚举：chapter, course, lesson）, related_id（可选，UUID格式）
    updateResource: (id, params = {}) => {
        return api.patch(`/resource/${id}`, params);
    },
    
    // 删除资源
    // 根据 API 文档：DELETE /api/v1/resource/{id}
    // Path参数：id（必需，UUID格式）
    deleteResource: (id) => {
        return api.delete(`/resource/${id}`);
    },
    
    // 刷新资源上传凭证
    // 根据 API 文档：POST /api/v1/resource/refresh-upload/{source_id}
    // Path参数：source_id（必需）
    refreshUploadCredential: (sourceId) => {
        return api.post(`/resource/refresh-upload/${sourceId}`);
    },
    
    // 获取视频播放凭证
    // 根据 API 文档：GET /api/v1/resource/video-play-auth/{source_id}
    // Path参数：source_id（必需）
    getVideoPlayAuth: (sourceId) => {
        return api.get(`/resource/video-play-auth/${sourceId}`);
    },
};

