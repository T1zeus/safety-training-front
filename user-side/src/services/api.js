// src/services/api.js
import Request from '../utils/request';

// 创建 API 实例
const api = new Request({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 - 添加认证 token
api.useRequestInterceptor(async (config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers = {
      ...config.headers,
      'Authorization': `Bearer ${token}`,
    };
  }
  return config;
});

// 响应拦截器 - 统一处理错误
api.useResponseInterceptor(async (response) => {
  // 可以在这里处理通用的业务逻辑错误码
  if (response.data && response.data.code !== 0) {
    throw new Error(response.data.message || '业务逻辑错误');
  }
  return response;
});

// 错误拦截器 - 全局错误处理
api.useResponseInterceptor(async (response) => {
  return response;
}, true); // 第二个参数表示这是错误拦截器

export default api;