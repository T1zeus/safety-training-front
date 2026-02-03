// src/utils/request.js
class Request {
  constructor(baseConfig = {}) {
    this.baseURL = baseConfig.baseURL || '';
    this.timeout = baseConfig.timeout || 10000;
    this.headers = baseConfig.headers || {
      'Content-Type': 'application/json',
    };
    this.interceptors = {
      request: [],
      response: [],
    };
  }

  // 添加请求拦截器
  useRequestInterceptor(interceptor) {
    this.interceptors.request.push(interceptor);
  }

  // 添加响应拦截器
  useResponseInterceptor(interceptor) {
    this.interceptors.response.push(interceptor);
  }

  // 执行拦截器链
  async executeInterceptors(interceptors, data) {
    let result = data;
    for (const interceptor of interceptors) {
      result = await interceptor(result);
    }
    return result;
  }

  // 构建带参数的URL
  buildURLWithParams(url, params) {
    if (!params || Object.keys(params).length === 0) {
      return url;
    }

    const searchParams = new URLSearchParams();

    Object.keys(params).forEach(key => {
      const value = params[key];
      if (value !== null && value !== undefined) {
        if (Array.isArray(value)) {
          // 处理数组参数：key[]=value1&key[]=value2
          value.forEach(item => {
            searchParams.append(`${key}[]`, item);
          });
        } else {
          searchParams.append(key, value);
        }
      }
    });

    const queryString = searchParams.toString();
    return queryString ? `${url}?${queryString}` : url;
  }

  // 核心请求方法
  async request(config) {
    try {
      // 验证 URL 是否存在
      if (!config || !config.url) {
        throw new Error(`请求配置无效：URL 不能为空。配置: ${JSON.stringify(config)}`);
      }
      
      // 合并配置
      const mergedConfig = {
        baseURL: this.baseURL,
        timeout: this.timeout,
        headers: this.headers,
        ...config,
      };

      // 处理GET请求参数
      let url = mergedConfig.url;
      if (!url) {
        throw new Error(`请求 URL 不能为空。配置: ${JSON.stringify(mergedConfig)}`);
      }
      
      if (mergedConfig.method?.toUpperCase() === 'GET' && mergedConfig.params) {
        url = this.buildURLWithParams(url, mergedConfig.params);
      }

      // 请求拦截器
      let requestConfig = await this.executeInterceptors(
        this.interceptors.request,
        { ...mergedConfig, url }
      );

      // 创建 AbortController 用于超时控制
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), requestConfig.timeout);

      // 构建完整 URL
      const fullUrl = `${requestConfig.baseURL}${requestConfig.url}`;
      
      // 确定请求方法
      const requestMethod = (requestConfig.method || 'GET').toUpperCase();
      
      // GET 和 HEAD 请求不能有 body
      const shouldHaveBody = requestMethod !== 'GET' && requestMethod !== 'HEAD';
      
      // 发起请求
      // 设置 credentials: 'include' 以携带 Cookie（包括 HttpOnly Cookie）
      const response = await fetch(
        fullUrl,
        {
          method: requestMethod,
          headers: requestConfig.headers,
          body: shouldHaveBody && requestConfig.data ? JSON.stringify(requestConfig.data) : undefined,
          signal: controller.signal,
          credentials: 'include', // 携带 Cookie，包括 HttpOnly Cookie
          ...requestConfig.extraOptions,
        }
      );

      clearTimeout(timeoutId);

      // 处理响应数据
      let responseData;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        responseData = await response.json();
      } else {
        responseData = await response.text();
      }

      // 构建响应对象
      const responseObj = {
        data: responseData,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        config: requestConfig,
      };

      // 检查 HTTP 状态码
      if (!response.ok) {
        // 构建错误对象，包含状态码和响应数据
        const errorObj = {
          status: response.status,
          statusText: response.statusText,
          data: responseData,
          message: responseData?.message || `HTTP error! status: ${response.status}`,
          config: requestConfig, // 保存原始请求配置，用于重试
        };
        
        // 抛出错误，让 catch 块处理
        throw errorObj;
      }

      // 响应拦截器（成功响应）
      const finalResponse = await this.executeInterceptors(
        this.interceptors.response,
        responseObj
      );

      return finalResponse;

    } catch (error) {
      // 错误处理 - 执行错误拦截器
      // 错误拦截器是响应拦截器的一种，通过 _isErrorInterceptor 属性标识
      const errorInterceptors = this.interceptors.response.filter(
        (interceptor) => interceptor._isErrorInterceptor === true
      );
      
      // 处理特殊错误类型
      if (error.name === 'AbortError') {
        const timeoutError = new Error('请求超时');
        // 如果有错误拦截器，执行它们
        if (errorInterceptors.length > 0) {
          const result = await this.executeInterceptors(errorInterceptors, timeoutError);
          // 如果错误拦截器返回了响应对象（说明是成功响应被误判），直接返回
          if (result && result.status && result.status >= 200 && result.status < 300) {
            return result;
          }
        }
        throw timeoutError;
      }

      // 如果有错误拦截器，执行它们
      if (errorInterceptors.length > 0) {
        const result = await this.executeInterceptors(errorInterceptors, error);
        // 如果错误拦截器返回了响应对象（说明是成功响应被误判），直接返回
        if (result && result.status && result.status >= 200 && result.status < 300) {
          return result;
        }
      }
      
      // 抛出错误
      throw error;
    }
  }

  // 快捷方法
  get(url, config = {}) {
    return this.request({ ...config, method: 'GET', url });
  }

  post(url, data = {}, config = {}) {
    return this.request({ ...config, method: 'POST', url, data });
  }

  put(url, data = {}, config = {}) {
    return this.request({ ...config, method: 'PUT', url, data });
  }

  delete(url, config = {}) {
    return this.request({ ...config, method: 'DELETE', url });
  }

  patch(url, data = {}, config = {}) {
    return this.request({ ...config, method: 'PATCH', url, data });
  }
}

export default Request;

