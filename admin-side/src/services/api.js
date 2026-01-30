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
// 请求队列，用于存储等待token刷新完成的请求
let pendingRequests = []; 

// 请求拦截器 - 添加认证 token 和统一路径处理
api.useRequestInterceptor(async (config) => {
  // 刷新 token 的请求不需要添加 access_token，也不需要检查过期
  const isTokenRequest = config.url === '/auth/token';
  
  // 确保 GET/HEAD 请求没有 body
  const method = (config.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    // 移除可能存在的 data，避免 GET 请求带 body
    delete config.data;
    // 如果 data 存在且 params 不存在，将 data 转为 params（兼容某些库的用法）
    if (config.data && !config.params) {
      config.params = config.data;
      delete config.data;
    }
  }
  
  // 检查 token 是否过期，如果过期且不是刷新 token 的请求，则先刷新
  if (!isTokenRequest && authService.isTokenExpired()) {
    if (!isRefreshing) {
      // 开始刷新 token
      isRefreshing = true;
      refreshPromise = authService.refreshToken()
        .then(response => {
          if (response.data) {
            authService.saveToken(response.data);
            // 执行所有挂起的请求
            pendingRequests.forEach(callback => callback());
            pendingRequests = [];
            isRefreshing = false;
            refreshPromise = null;
            return response.data.access_token;
          }
          throw new Error('刷新 token 失败');
        })
        .catch(error => {
          // 刷新失败，清除所有挂起的请求
          pendingRequests = [];
          isRefreshing = false;
          refreshPromise = null;
          // 不在这里直接跳转登录，让错误拦截器处理401错误
          // 这样可以避免在请求拦截器中直接跳转，让错误处理更统一
          throw error;
        });
    }
    
    // 如果正在刷新，将当前请求加入队列
    if (isRefreshing && refreshPromise) {
      return new Promise((resolve, reject) => {
        // 保存原始配置，确保 URL 等信息不丢失
        const originalConfig = { ...config };
        // 明确保存 URL，防止丢失
        if (!originalConfig.url) {
          reject(new Error('请求 URL 不能为空'));
          return;
        }
        const savedUrl = originalConfig.url;
        
        pendingRequests.push((token) => {
          // 使用传入的 token 或重新获取
          const finalToken = token || authService.getToken();
          const retryConfig = {
            ...originalConfig,
            url: savedUrl, // 明确使用保存的 URL
            headers: {
              ...originalConfig.headers,
              ...(finalToken ? { 'Authorization': `Bearer ${finalToken}` } : {}),
            },
          };
          
          // 再次确保 URL 存在
          if (!retryConfig.url) {
            reject(new Error('重试请求时 URL 丢失'));
            return;
          }
          
          // 确保 GET/HEAD 请求没有 body
          const pendingMethod = (retryConfig.method || 'GET').toUpperCase();
          if (pendingMethod === 'GET' || pendingMethod === 'HEAD') {
            delete retryConfig.data;
          }
          
          // 重新执行请求
          api.request(retryConfig).then(resolve).catch(reject);
        });
      });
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
        // 获取原始请求配置（从错误对象的 config 字段）
        const originalRequest = error.config;
        
        // 如果当前请求就是刷新token的请求，说明refresh_token也过期了，直接跳转登录
        const isTokenRequest = originalRequest && originalRequest.url === '/auth/token';
        if (isTokenRequest) {
          authService.clearToken();
          message.error('登录已过期，请重新登录');
          setTimeout(() => {
            window.location.href = '/login';
          }, 1000);
          break;
        }
        
        // 如果正在刷新，将请求加入队列等待刷新完成
        if (isRefreshing && refreshPromise) {
          return new Promise((resolve, reject) => {
            // 保存原始请求配置，确保 URL 等信息不丢失
            if (!originalRequest || !originalRequest.url) {
              reject(new Error('无法重试请求：缺少原始请求配置或 URL'));
              return;
            }
            
            const savedRequest = {
              ...originalRequest,
              url: originalRequest.url, // 明确保存 URL
            };
            const savedUrl = originalRequest.url; // 额外保存 URL，防止丢失
            
            pendingRequests.push((token) => {
              // 使用传入的 token 或重新获取
              const finalToken = token || authService.getToken();
              if (!finalToken) {
                reject(new Error('无法重试请求：缺少 token'));
                return;
              }
              
              const retryRequest = {
                ...savedRequest,
                url: savedUrl, // 明确使用保存的 URL
                headers: {
                  ...savedRequest.headers,
                  'Authorization': `Bearer ${finalToken}`,
                },
                _retry: true,
              };
              
              // 再次确保 URL 存在
              if (!retryRequest.url) {
                reject(new Error('重试请求时 URL 丢失'));
                return;
              }
              
              // 确保 GET/HEAD 请求没有 body
              const retryMethod = (retryRequest.method || 'GET').toUpperCase();
              if (retryMethod === 'GET' || retryMethod === 'HEAD') {
                delete retryRequest.data;
              }
              
              // 重新发起请求
              api.request(retryRequest).then(resolve).catch(reject);
            });
          });
        }
        
        // 如果未在刷新，开始刷新token
        if (!isRefreshing && originalRequest) {
          // 标记请求已重试，避免无限循环
          if (!originalRequest._retry) {
            originalRequest._retry = true;
            
            try {
              isRefreshing = true;
              const response = await authService.refreshToken();
              
              if (response && response.data) {
                // 保存新的access_token和过期时间
                authService.saveToken(response.data);
                
                // 执行所有挂起的请求（传入新 token）
                const newToken = response.data.access_token || response.data.accessToken;
                pendingRequests.forEach(callback => {
                  try {
                    callback(newToken);
                  } catch (error) {
                    console.error('执行挂起请求失败:', error);
                  }
                });
                pendingRequests = [];
                isRefreshing = false;
                
                // 确保原始请求配置完整，特别是 URL
                if (!originalRequest || !originalRequest.url) {
                  throw new Error('无法重试请求：缺少原始请求配置或 URL');
                }
                
                // 重试当前请求，使用新的access_token
                const token = authService.getToken();
                if (!token) {
                  throw new Error('刷新token后未获取到新的access_token');
                }
                
                const retryRequest = {
                  ...originalRequest,
                  headers: {
                    ...originalRequest.headers,
                    'Authorization': `Bearer ${token}`,
                  },
                };
                
                // 确保 URL 存在
                if (!retryRequest.url) {
                  throw new Error('重试请求时 URL 丢失');
                }
                
                // 确保 GET/HEAD 请求没有 body
                const retryMethod = (retryRequest.method || 'GET').toUpperCase();
                if (retryMethod === 'GET' || retryMethod === 'HEAD') {
                  delete retryRequest.data;
                }
                
                // 清除重试标记，允许重试
                delete retryRequest._retry;
                
                return api.request(retryRequest);
              } else {
                throw new Error('刷新token响应数据无效');
              }
            } catch (refreshError) {
              // 刷新失败，清除所有挂起的请求
              pendingRequests.forEach(callback => {
                try {
                  callback();
                } catch (e) {
                  // 执行挂起请求失败，静默处理
                }
              });
              pendingRequests = [];
              isRefreshing = false;
              // 清除 token 并跳转登录
              authService.clearToken();
              message.error('登录已过期，请重新登录');
              setTimeout(() => {
                window.location.href = '/login';
              }, 1000);
              // 抛出错误，让调用方知道请求失败
              throw refreshError;
            }
          } else {
            // 如果已经重试过，说明刷新失败或出现循环，直接跳转登录
            authService.clearToken();
            message.error('登录已过期，请重新登录');
            setTimeout(() => {
              window.location.href = '/login';
            }, 1000);
            throw new Error('刷新token失败，已重试');
          }
        } else if (!originalRequest) {
          // 如果没有原始请求配置，无法重试，直接跳转登录
          authService.clearToken();
          message.error('登录已过期，请重新登录');
          setTimeout(() => {
            window.location.href = '/login';
          }, 1000);
          throw new Error('无法重试请求：缺少原始请求配置');
        }
        // 如果正在刷新中，返回Promise等待刷新完成
        break;
      case 403:
        break;
      case 404:
        break;
      case 500:
        break;
      case 502:
      case 503:
        break;
      default:
    }
  } else if (error.message) {
    // 处理业务逻辑错误或其他错误
  } else {
    // 网络请求失败
  }
  
  throw error;
};

// 标记为错误拦截器
errorInterceptor._isErrorInterceptor = true;
api.useResponseInterceptor(errorInterceptor);

export default api;

