import dayjs from 'dayjs';

/**
 * 数据处理相关辅助函数
 */

/**
 * 从 API 响应中提取数据列表
 * 支持多种后端数据结构
 * @param {Object} response - API 响应对象
 * @returns {Array} 数据列表
 */
export const extractDataList = (response) => {
  if (!response || !response.data) {
    return [];
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (typeof response.data === 'object') {
    return response.data.rows || response.data.data || response.data.items || [];
  }

  return [];
};

/**
 * 从 API 响应中提取分页信息
 * @param {Object} response - API 响应对象
 * @returns {Object} 分页信息 { total, page, pageSize }
 */
export const extractPageInfo = (response) => {
  if (!response || !response.data) {
    return { total: 0, page: 1, pageSize: 10 };
  }

  const data = response.data;

  // 优先使用 page_info
  if (data.page_info) {
    return {
      total: data.page_info.total ?? 0,
      page: data.page_info.page ?? 1,
      pageSize: data.page_info.page_size ?? 10,
    };
  }

  // 尝试直接获取
  return {
    total: data.total ?? 0,
    page: data.page ?? 1,
    pageSize: data.page_size ?? 10,
  };
};

/**
 * 从 API 响应中提取单个数据对象
 * @param {Object} response - API 响应对象
 * @returns {Object|null} 数据对象
 */
export const extractData = (response) => {
  if (!response || !response.data) {
    return null;
  }

  // 如果 data 本身就是需要的数据
  if (typeof response.data === 'object' && !Array.isArray(response.data)) {
    // 如果有嵌套的 data.data，提取内层
    if (response.data.data && typeof response.data.data === 'object' && !Array.isArray(response.data.data)) {
      return response.data.data;
    }
    return response.data;
  }

  return null;
};

/**
 * 获取用户名（支持多种字段名）
 * 优先使用 user_info.display_name（用户昵称）
 * @param {Object} record - 数据记录
 * @returns {string} 用户名
 */
export const getUserName = (record) => {
  // 优先使用 user_info.display_name（API 返回的用户昵称）
  if (record.user_info?.display_name) {
    return record.user_info.display_name;
  }
  // 回退到其他字段
  return record.user_name || record.username || record.user || record.name || record.userName || '-';
};

/**
 * 安全的 JSON 解析
 * @param {string} jsonString - JSON 字符串
 * @param {*} defaultValue - 解析失败时的默认值
 * @returns {*} 解析结果或默认值
 */
export const safeJsonParse = (jsonString, defaultValue = null) => {
  if (!jsonString) return defaultValue;
  try {
    return JSON.parse(jsonString);
  } catch {
    return defaultValue;
  }
};

/**
 * 格式化日期时间
 * @param {string|Date} dateTimeStr - 日期时间字符串或对象
 * @param {string} format - 格式字符串，默认 'YYYY-MM-DD HH:mm:ss'
 * @returns {string} 格式化后的字符串
 */
export const formatDateTime = (dateTimeStr, format = 'YYYY-MM-DD HH:mm:ss') => {
  if (!dateTimeStr) return '-';
  try {
    return dayjs(dateTimeStr).format(format);
  } catch {
    return dateTimeStr;
  }
};

/**
 * 格式化时长（秒转时分秒）
 * @param {number} seconds - 秒数
 * @param {boolean} verbose - 是否显示完整格式（包含"秒"）
 * @returns {string} 格式化后的时长字符串
 */
export const formatDuration = (seconds, verbose = false) => {
  if (!seconds && seconds !== 0) return '-';

  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    if (verbose) {
      return `${hours}小时${minutes}分钟${secs}秒`;
    }
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  if (minutes > 0) {
    if (verbose) {
      return `${minutes}分钟${secs}秒`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  if (verbose) {
    return `${secs}秒`;
  }
  return `00:${secs.toString().padStart(2, '0')}`;
};

/**
 * 计算进度百分比
 * @param {number} current - 当前进度
 * @param {number} total - 总量
 * @returns {number} 百分比（0-100）
 */
export const calculateProgress = (current, total) => {
  if (!total || total === 0) return 0;
  return Math.min(100, Math.round((current / total) * 100));
};

/**
 * 获取状态标签颜色
 * @param {string|number} status - 状态值
 * @param {Object} colorMap - 状态到颜色的映射
 * @param {string} defaultColor - 默认颜色
 * @returns {string} 颜色值
 */
export const getStatusColor = (status, colorMap = {}, defaultColor = 'default') => {
  return colorMap[status] || defaultColor;
};

/**
 * 获取状态名称
 * @param {string|number} status - 状态值
 * @param {Object} nameMap - 状态到名称的映射
 * @param {string} defaultName - 默认名称
 * @returns {string} 状态名称
 */
export const getStatusName = (status, nameMap = {}, defaultName = '未知') => {
  return nameMap[status] || defaultName;
};
