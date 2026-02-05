import { DATA_NORMALIZATION } from '../constants';

/**
 * 数据处理工具函数
 * 解决代码中重复的数据转换和标准化逻辑
 */

/**
 * 将值标准化为布尔值
 * 支持多种格式：1, '1', true, 'true' -> true
 *            0, '0', false, 'false', null, undefined -> false
 *
 * @param {*} value - 需要转换的值
 * @returns {boolean} 标准化后的布尔值
 *
 * @example
 * normalizeBoolean(1) // true
 * normalizeBoolean('0') // false
 * normalizeBoolean('true') // true
 */
export function normalizeBoolean(value) {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value === 1;
  }
  if (typeof value === 'string') {
    const lowerValue = value.toLowerCase().trim();
    return lowerValue === 'true' || lowerValue === '1';
  }
  return false;
}

/**
 * 标准化对象中的布尔字段
 * 将指定的字段转换为布尔值
 *
 * @param {Object} data - 原始数据对象
 * @param {string[]} fields - 需要标准化的字段名数组
 * @returns {Object} 标准化后的数据对象
 *
 * @example
 * normalizeBooleanFields({ is_admin: '1', name: 'test' }, ['is_admin'])
 * // { is_admin: true, name: 'test' }
 */
export function normalizeBooleanFields(data, fields = DATA_NORMALIZATION.BOOLEAN_FIELDS) {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const result = { ...data };
  fields.forEach(field => {
    if (field in result) {
      result[field] = normalizeBoolean(result[field]);
    }
  });
  return result;
}

/**
 * 从 API 响应中提取数据
 * 处理不同的响应格式：response.data.rows / response.data.data / response.data.items
 *
 * @param {Object} response - API 响应对象
 * @param {string} defaultField - 默认提取的字段名，默认 'rows'
 * @returns {Array|Object|null} 提取的数据
 */
export function extractResponseData(response, defaultField = 'rows') {
  if (!response || !response.data) {
    return null;
  }

  const { data } = response;

  // 优先级：rows > data > items
  if (Array.isArray(data.rows)) {
    return data.rows;
  }
  if (Array.isArray(data.data)) {
    return data.data;
  }
  if (Array.isArray(data.items)) {
    return data.items;
  }
  if (data.data !== undefined) {
    return data.data;
  }
  if (data[defaultField] !== undefined) {
    return data[defaultField];
  }

  return null;
}

/**
 * 提取分页数据
 *
 * @param {Object} response - API 响应对象
 * @returns {Object} 包含 total 和 rows 的对象
 */
export function extractPaginatedData(response) {
  const data = response?.data || {};
  return {
    total: data.total || data.count || 0,
    rows: extractResponseData(response) || [],
  };
}

/**
 * 标准化用户数据
 * 统一处理用户信息中的字段转换
 *
 * @param {Object} userData - 原始用户数据
 * @returns {Object} 标准化后的用户数据
 */
export function normalizeUserData(userData) {
  if (!userData || typeof userData !== 'object') {
    return userData;
  }

  return normalizeBooleanFields({
    ...userData,
    name: userData.name || userData.username || '',
    display_name: userData.display_name || userData.displayName || userData.name || '',
    username: userData.username || userData.name || '',
    owner: userData.owner || '',
    id: userData.id || '',
  }, ['is_admin', 'is_active', 'is_deleted']);
}

/**
 * 解析 JWT Token 的 payload
 *
 * @param {string} token - JWT Token
 * @returns {Object|null} 解析后的 payload，失败返回 null
 */
export function parseJWTPayload(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    return JSON.parse(atob(parts[1]));
  } catch {
    return null;
  }
}

/**
 * 从 JWT Token 中提取指定字段
 *
 * @param {string} token - JWT Token
 * @param {string} fieldName - 字段名
 * @returns {*} 字段值，不存在返回 null
 */
export function getJWTField(token, fieldName) {
  const payload = parseJWTPayload(token);
  return payload?.[fieldName] || null;
}

/**
 * 深度合并对象
 * 用于合并配置或状态对象
 *
 * @param {Object} target - 目标对象
 * @param {Object} source - 源对象
 * @returns {Object} 合并后的对象
 */
export function deepMerge(target, source) {
  if (!source || typeof source !== 'object') {
    return target;
  }

  const result = { ...target };

  Object.keys(source).forEach(key => {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  });

  return result;
}

/**
 * 安全的 JSON 解析
 *
 * @param {string} jsonString - JSON 字符串
 * @param {*} defaultValue - 解析失败时的默认值
 * @returns {*} 解析结果或默认值
 */
export function safeJSONParse(jsonString, defaultValue = null) {
  if (typeof jsonString !== 'string') {
    return defaultValue;
  }

  try {
    return JSON.parse(jsonString);
  } catch {
    return defaultValue;
  }
}

/**
 * 格式化文件大小
 *
 * @param {number} bytes - 字节数
 * @param {number} decimals - 小数位数
 * @returns {string} 格式化后的文件大小
 */
export function formatFileSize(bytes, decimals = 2) {
  if (!bytes || bytes === 0) {
    return '0 Bytes';
  }

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * 验证文件类型
 *
 * @param {File} file - 文件对象
 * @param {string[]} allowedTypes - 允许的文件类型数组（扩展名）
 * @returns {boolean} 是否为允许的类型
 */
export function validateFileType(file, allowedTypes) {
  if (!file || !file.name) {
    return false;
  }

  const extension = file.name.split('.').pop()?.toLowerCase();
  return allowedTypes.includes(extension);
}

/**
 * 防抖函数
 *
 * @param {Function} func - 需要防抖的函数
 * @param {number} wait - 等待时间（毫秒）
 * @returns {Function} 防抖后的函数
 */
export function debounce(func, wait = 300) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * 节流函数
 *
 * @param {Function} func - 需要节流的函数
 * @param {number} limit - 时间限制（毫秒）
 * @returns {Function} 节流后的函数
 */
export function throttle(func, limit = 300) {
  let inThrottle;
  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * 获取用户名（支持多种字段名）
 * 优先使用 user_info.display_name（用户昵称）
 * @param {Object} record - 数据记录
 * @returns {string} 用户名
 */
export function getUserName(record) {
  // 优先使用 user_info.display_name（API 返回的用户昵称）
  if (record.user_info?.display_name) {
    return record.user_info.display_name;
  }
  // 回退到其他字段
  return record.user_name || record.username || record.user || record.name || record.userName || '-';
}

/**
 * 从 API 响应中提取数据列表
 * @param {Object} response - API 响应对象
 * @returns {Array} 数据列表
 */
export function extractDataList(response) {
  if (!response || !response.data) {
    return [];
  }
  const { data } = response;
  // 优先级：rows > data > items
  if (Array.isArray(data.rows)) {
    return data.rows;
  }
  if (Array.isArray(data.data)) {
    return data.data;
  }
  if (Array.isArray(data.items)) {
    return data.items;
  }
  if (data.data !== undefined) {
    return data.data;
  }
  return [];
}

/**
 * 从 API 响应中提取分页信息
 * @param {Object} response - API 响应对象
 * @returns {Object} 包含 total 的对象
 */
export function extractPageInfo(response) {
  if (!response || !response.data) {
    return { total: 0 };
  }
  const { data } = response;
  // 优先使用 page_info.total
  if (data.page_info?.total !== undefined) {
    return { total: data.page_info.total };
  }
  // 回退到 data.total
  if (data.total !== undefined) {
    return { total: data.total };
  }
  return { total: 0 };
}

/**
 * 格式化日期时间
 * @param {string|Date} dateTimeStr - 日期时间字符串或对象
 * @param {string} format - 格式字符串，默认 'YYYY-MM-DD HH:mm:ss'
 * @returns {string} 格式化后的字符串
 */
export function formatDateTime(dateTimeStr, format = 'YYYY-MM-DD HH:mm:ss') {
  if (!dateTimeStr) return '-';
  try {
    // 动态导入 dayjs
    return require('dayjs')(dateTimeStr).format(format);
  } catch {
    return dateTimeStr;
  }
}
