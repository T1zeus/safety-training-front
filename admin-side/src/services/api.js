// src/services/api.js
import Request from '../utils/request';
import { message } from 'antd';
import { authService } from './auth';

// API 版本前缀（根据后端接口文档，可能需要 /api/v1/ 前缀）
const API_VERSION = import.meta.env.VITE_API_VERSION || '/v1';
const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api';

// 创建 API 实例
const api = new Request({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://10.1.2.237:17890/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token 刷新标志，防止并发刷新
let isRefreshing = false;
let refreshPromise = null; 

// 请求拦截器 - 添加认证 token 和统一路径处理
api.useRequestInterceptor(async (config) => {
  // 刷新 token 的请求不需要添加 access_token，也不需要检查过期
  const isTokenRequest = config.url === '/auth/token';
  
  // 检查 token 是否过期，如果过期且不是刷新 token 的请求，则先刷新
  if (!isTokenRequest && authService.isTokenExpired()) {
    const refreshToken = authService.getRefreshToken();
    
    if (refreshToken && !isRefreshing) {
      // 开始刷新 token
      isRefreshing = true;
      refreshPromise = authService.refreshToken(refreshToken)
        .then(response => {
          if (response.data) {
            authService.saveToken(response.data);
            isRefreshing = false;
            refreshPromise = null;
            return response.data.access_token;
          }
          throw new Error('刷新 token 失败');
        })
        .catch(error => {
          isRefreshing = false;
          refreshPromise = null;
          // 刷新失败，清除 token 并跳转登录
          authService.clearToken();
          throw error;
        });
    }
    
    // 如果正在刷新，等待刷新完成
    if (isRefreshing && refreshPromise) {
      try {
        await refreshPromise;
      } catch (error) {
        // 刷新失败，清除 token 并跳转登录
        authService.clearToken();
        window.location.href = '/login';
        throw error;
      }
    }
  }

  // 添加认证 token（刷新 token 请求不需要）
  if (!isTokenRequest) {
    const token = authService.getToken();
    if (token) {
      config.headers = {
        ...config.headers,
        'Authorization': `Bearer ${token}`,
      };
    }
  }

  // 统一处理路径参数（将 {param} 替换为实际值）
  if (config.url && config.pathParams) {
    let url = config.url;
    Object.keys(config.pathParams).forEach(key => {
      url = url.replace(`{${key}}`, config.pathParams[key]);
    });
    config.url = url;
    delete config.pathParams; // 删除已处理的路径参数
  }

  return config;
});

// 响应拦截器 - 统一处理成功响应
api.useResponseInterceptor(async (response) => {
  // 如果响应数据是字符串，尝试解析为 JSON
  let responseData = response.data;
  if (typeof responseData === 'string') {
    try {
      responseData = JSON.parse(responseData);
      response.data = responseData;
    } catch (e) {
      // 如果解析失败，保持原样
      console.warn('响应数据不是有效的 JSON:', responseData);
    }
  }
  
  // 处理业务逻辑错误码（如果后端返回格式为 { code, message, data }）
  if (responseData && typeof responseData === 'object') {
    // 如果后端使用 code 字段表示业务状态
    if ('code' in responseData && responseData.code !== 0 && responseData.code !== 200) {
      const errorMsg = responseData.message || '业务逻辑错误';
      throw new Error(errorMsg);
    }
    
    // 如果后端直接返回数据，则直接返回
    // 如果后端使用 data 字段包装，则返回 data
    if ('data' in responseData) {
      return {
        ...response,
        data: responseData.data,
      };
    }
  }
  
  return response;
});

// 错误拦截器 - 全局错误处理
// 注意：错误拦截器需要在 request.js 中特殊处理
const errorInterceptor = async (error) => {
  // 如果状态码是 200-299，说明实际上是成功响应，不应该被当作错误处理
  // 这种情况可能是响应拦截器处理时出现了问题，但响应本身是成功的
  if (error.status && error.status >= 200 && error.status < 300) {
    // 如果是成功响应被误判为错误，直接返回响应对象，让调用方处理
    // 将错误对象转换为响应对象
    const response = {
      data: error.data || error,
      status: error.status,
      statusText: error.statusText || 'OK',
      headers: error.headers,
      config: error.config,
    };
    // 不抛出错误，直接返回响应
    return response;
  }
  
  // 处理 HTTP 错误（只处理非 2xx 状态码）
  if (error.status && error.status >= 400) {
    // 解析错误数据（可能是字符串格式的 JSON）
    let errorData = error.data;
    if (typeof errorData === 'string') {
      try {
        errorData = JSON.parse(errorData);
        error.data = errorData;
      } catch (e) {
        // 如果解析失败，保持原样
      }
    }
    
    // 提取错误信息
    const errorMessage = errorData?.message || errorData?.error || error.message;
    
    switch (error.status) {
      case 401:
        // 未授权，尝试使用 refresh_token 刷新
        const refreshToken = authService.getRefreshToken();
        if (refreshToken && !isRefreshing) {
          try {
            isRefreshing = true;
            const response = await authService.refreshToken(refreshToken);
            if (response.data) {
              authService.saveToken(response.data);
              isRefreshing = false;
              // 刷新成功，不跳转登录，让请求重试
              message.info('Token 已刷新，请重试');
              return;
            }
          } catch (refreshError) {
            console.error('刷新 token 失败:', refreshError);
            isRefreshing = false;
          }
        }
        
        // 刷新失败或没有 refresh_token，清除 token 并跳转登录
        authService.clearToken();
        message.error('登录已过期，请重新登录');
        // 延迟跳转，避免在组件卸载时跳转
        setTimeout(() => {
          window.location.href = '/login';
        }, 1000);
        break;
      case 403:
        console.error('没有权限访问该资源', errorMessage);
        break;
      case 404:
        console.error('请求的资源不存在', errorMessage);
        break;
      case 500:
        console.error('服务器内部错误，请稍后重试', errorMessage);
        break;
      case 502:
      case 503:
        console.error('服务暂时不可用，请稍后重试', errorMessage);
        break;
      default:
        console.error(`请求失败 (${error.status})`, errorMessage);
    }
  } else if (error.message) {
    // 处理业务逻辑错误或其他错误
    console.error('请求错误:', error.message);
  } else {
    console.error('网络请求失败，请检查网络连接');
  }
  
  throw error;
};

// 标记为错误拦截器
errorInterceptor._isErrorInterceptor = true;
api.useResponseInterceptor(errorInterceptor);

export default api;

