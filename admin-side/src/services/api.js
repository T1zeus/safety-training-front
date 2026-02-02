// src/services/api.js
import Request from '../utils/request';
import { message } from 'antd';
import { authService } from './auth';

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
    } catch {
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
      } catch {
        // 如果解析失败，保持原样
      }
    }
    
    // 提取错误信息
    const errorMessage = errorData?.message || errorData?.error || error.message;
    
    switch (error.status) {
      case 401: {
        // 401 错误静默处理，不显示错误提示（token 刷新机制自动处理）
        const originalRequest = error.config;

        const isTokenRequest = originalRequest && originalRequest.url === '/auth/token';
        if (isTokenRequest) {
          authService.clearToken();
          setTimeout(() => {
            window.location.href = '/login';
          }, 1000);
          break;
        }

        if (isRefreshing && refreshPromise) {
          return new Promise((resolve, reject) => {
            if (!originalRequest || !originalRequest.url) {
              reject(new Error('无法重试请求：缺少原始请求配置或 URL'));
              return;
            }

            const savedRequest = {
              ...originalRequest,
              url: originalRequest.url,
            };
            const savedUrl = originalRequest.url;

            pendingRequests.push((token) => {
              const finalToken = token || authService.getToken();
              if (!finalToken) {
                reject(new Error('无法重试请求：缺少 token'));
                return;
              }

              const retryRequest = {
                ...savedRequest,
                url: savedUrl,
                headers: {
                  ...savedRequest.headers,
                  'Authorization': `Bearer ${finalToken}`,
                },
                _retry: true,
              };

              if (!retryRequest.url) {
                reject(new Error('重试请求时 URL 丢失'));
                return;
              }

              const retryMethod = (retryRequest.method || 'GET').toUpperCase();
              if (retryMethod === 'GET' || retryMethod === 'HEAD') {
                delete retryRequest.data;
              }

              api.request(retryRequest).then(resolve).catch(reject);
            });
          });
        }

        if (!isRefreshing && originalRequest) {
          if (!originalRequest._retry) {
            originalRequest._retry = true;

            try {
              isRefreshing = true;
              const response = await authService.refreshToken();

              if (response && response.data) {
                authService.saveToken(response.data);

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

                if (!originalRequest || !originalRequest.url) {
                  throw new Error('无法重试请求：缺少原始请求配置或 URL');
                }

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

                if (!retryRequest.url) {
                  throw new Error('重试请求时 URL 丢失');
                }

                const retryMethod = (retryRequest.method || 'GET').toUpperCase();
                if (retryMethod === 'GET' || retryMethod === 'HEAD') {
                  delete retryRequest.data;
                }

                delete retryRequest._retry;

                return api.request(retryRequest);
              } else {
                throw new Error('刷新token响应数据无效');
              }
            } catch (refreshError) {
              pendingRequests.forEach(callback => {
                try {
                  callback();
                } catch {
                  // 执行挂起请求失败，静默处理
                }
              });
              pendingRequests = [];
              isRefreshing = false;
              authService.clearToken();
              setTimeout(() => {
                window.location.href = '/login';
              }, 1000);
              throw refreshError;
            }
          } else {
            authService.clearToken();
            setTimeout(() => {
              window.location.href = '/login';
            }, 1000);
            throw new Error('刷新token失败，已重试');
          }
        } else if (!originalRequest) {
          authService.clearToken();
          setTimeout(() => {
            window.location.href = '/login';
          }, 1000);
          throw new Error('无法重试请求：缺少原始请求配置');
        }
        break;
      }
      case 403: {
        // 检查是否是订阅相关的错误
        const errorDataStr = typeof errorData === 'string' ? errorData : JSON.stringify(errorData || {});
        const isSubscriptionError = errorMessage && (
          errorMessage.includes('订阅') ||
          errorMessage.includes('subscription') ||
          errorDataStr.includes('订阅') ||
          errorDataStr.includes('subscription') ||
          errorDataStr.includes('未订阅') ||
          errorDataStr.includes('已过期')
        );

        if (isSubscriptionError) {
          message.error('该应用未订阅或订阅已过期，无法使用');
        } else {
          message.error(errorMessage || '没有权限访问该资源');
        }
        break;
      }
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

