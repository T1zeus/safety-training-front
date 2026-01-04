import api from './api';

/**
 * OAuth2 认证服务
 * 参考后端文档：OAuth2 授权端点和令牌端点
 */
export const authService = {
    /**
     * 获取授权 URL
     * @param {Object} params - 授权参数
     * @param {string} params.client_id - 组织唯一标识（可选）
     * @param {string} params.redirect_uri - 重定向URI（可选）
     * @param {string} params.state - 状态参数，用于CSRF防护（可选）
     * @param {string} params.scope - 授权范围，默认 "profile"（可选）
     * @returns {string} 授权 URL
     */
    getAuthorizeUrl: (params = {}) => {
        const {
            client_id,
            redirect_uri = window.location.origin + '/login',
            state = generateState(),
            scope = 'profile',
        } = params;

        // 保存 state 到 sessionStorage，用于回调时验证
        sessionStorage.setItem('oauth_state', state);

        const queryParams = new URLSearchParams({
            response_type: 'code',
            ...(client_id && { client_id }),
            ...(redirect_uri && { redirect_uri }),
            state,
            scope,
        });

        // 授权端点需要使用完整的后端 URL
        const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:17890';
        const apiPrefix = import.meta.env.VITE_API_PREFIX || '/api';
        const apiVersion = import.meta.env.VITE_API_VERSION || '/v1';
        
        // 如果 baseURL 是完整 URL，直接使用；否则拼接
        const authorizeBase = baseURL.startsWith('http') 
            ? baseURL 
            : `${window.location.protocol}//${window.location.host}${baseURL}`;
        
        return `${authorizeBase}${apiPrefix}${apiVersion}/auth/authorize?${queryParams.toString()}`;
    },

    /**
     * 使用授权码换取 token
     * @param {Object} params - Token 请求参数
     * @param {string} params.code - 授权码（grant_type=authorization_code 时必填）
     * @param {string} params.state - 状态参数（可选）
     * @returns {Promise} Token 响应
     */
    getTokenByCode: (params = {}) => {
        const { code, state } = params;
        
        return api.post('/auth/token', {
            grant_type: 'authorization_code',
            code,
            ...(state && { state }),
        });
    },

    /**
     * 使用 refresh_token 刷新 token
     * @param {string} refreshToken - 刷新令牌
     * @returns {Promise} Token 响应
     */
    refreshToken: (refreshToken) => {
        return api.post('/auth/token', {
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
        });
    },

    /**
     * 保存 token 到 localStorage
     * @param {Object} tokenData - Token 数据
     * @param {string} tokenData.access_token - 访问令牌
     * @param {string} tokenData.refresh_token - 刷新令牌（可选）
     * @param {number} tokenData.expires_in - 过期时间（秒）
     */
    saveToken: (tokenData) => {
        const { access_token, refresh_token, expires_in } = tokenData;
        
        localStorage.setItem('auth_token', access_token);
        
        if (refresh_token) {
            localStorage.setItem('refresh_token', refresh_token);
        }
        
        // 计算过期时间戳
        if (expires_in) {
            const expiresAt = Date.now() + expires_in * 1000;
            localStorage.setItem('token_expires_at', expiresAt.toString());
        }
    },

    /**
     * 清除 token
     */
    clearToken: () => {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('token_expires_at');
        localStorage.removeItem('user_info');
    },

    /**
     * 检查 token 是否过期
     * @returns {boolean} 是否过期
     */
    isTokenExpired: () => {
        const expiresAt = localStorage.getItem('token_expires_at');
        if (!expiresAt) {
            return true; // 如果没有过期时间，认为已过期
        }
        return Date.now() >= parseInt(expiresAt, 10);
    },

    /**
     * 获取当前 token
     * @returns {string|null} 访问令牌
     */
    getToken: () => {
        return localStorage.getItem('auth_token');
    },

    /**
     * 获取 refresh token
     * @returns {string|null} 刷新令牌
     */
    getRefreshToken: () => {
        return localStorage.getItem('refresh_token');
    },
};

/**
 * 生成随机 state 参数，用于 CSRF 防护
 * @returns {string} 随机 state 字符串
 */
function generateState() {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

