import api from './api';

/**
 * 资源服务
 * 参考后端文档：资源管理接口
 */
export const resourceService = {
    // 获取分页资源列表
    getResourceList: (params = {}) => {
        return api.get('/resource', { params });
    },
    
    // 获取资源详情
    getResourceDetail: (id) => {
        return api.get(`/resource/${id}`);
    },
    
    // 创建资源
    createResource: (params = {}) => {
        return api.post('/resource', params);
    },
    
    // 更新资源
    updateResource: (id, params = {}) => {
        return api.patch(`/resource/${id}`, params);
    },
    
    // 删除资源
    deleteResource: (id) => {
        return api.delete(`/resource/${id}`);
    },
    
    // 刷新资源上传凭证
    refreshUploadCredential: (sourceId) => {
        return api.post(`/resource/refresh-upload/${sourceId}`);
    },
    
    // 获取视频播放凭证
    getVideoPlayAuth: (sourceId) => {
        return api.get(`/resource/video-play-auth/${sourceId}`);
    },
};

