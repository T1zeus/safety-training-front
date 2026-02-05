import { message } from 'antd';
import { normalizeUserData, parseJWTPayload } from './dataHelpers';
import { authService } from '../services/auth';
import { userService } from '../services/user';
import { NETWORK } from '../constants';

/**
 * 登录流程辅助函数
 * 将 Login 页面中复杂的 OAuth 回调处理逻辑拆分为独立的函数
 */

/**
 * OAuth2 错误代码映射表
 */
const OAUTH_ERROR_MESSAGES = {
  'invalid_grant': '授权码无效或已过期，请重新登录',
  'invalid_client': '客户端认证失败',
  'invalid_request': '请求参数错误',
  'unauthorized_client': '客户端未授权',
  'unsupported_grant_type': '不支持的授权类型',
  'invalid_scope': '授权范围无效',
  'server_error': '服务器错误，请稍后重试',
  'temporarily_unavailable': '服务暂时不可用，请稍后重试',
};

/**
 * 解析 OAuth2 错误信息
 *
 * @param {Error} error - 错误对象
 * @returns {string} 友好的错误消息
 */
export function parseOAuthError(error) {
  if (!error) return '登录失败，请重试';

  // 检查 error.data
  if (error.data) {
    return parseErrorData(error.data);
  }

  // 检查 error.message
  if (error.message) {
    return error.message;
  }

  return '登录失败，请重试';
}

/**
 * 解析错误数据
 *
 * @param {*} data - 错误数据
 * @returns {string} 错误消息
 */
function parseErrorData(data) {
  // 如果是对象
  if (typeof data === 'object') {
    const oauthError = data.error;
    const oauthErrorDesc = data.error_description;

    if (oauthError) {
      return OAUTH_ERROR_MESSAGES[oauthError] || oauthErrorDesc || oauthError;
    }

    return data.error_description || data.error || data.message || JSON.stringify(data);
  }

  // 如果是字符串，尝试解析为 JSON
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parseErrorData(parsed);
    } catch {
      return data;
    }
  }

  return '登录失败，请重试';
}

/**
 * 从 JWT Token 中提取用户信息
 *
 * @param {Object} tokenData - Token 数据对象
 * @returns {Object} 提取的用户信息 { username, owner }
 */
export function extractUserInfoFromToken(tokenData) {
  const accessToken = tokenData?.access_token || tokenData?.accessToken;
  if (!accessToken) {
    return { username: null, owner: null };
  }

  const payload = parseJWTPayload(accessToken);
  if (!payload) {
    return { username: null, owner: null };
  }

  return {
    username: payload.name || payload.sub || null,
    owner: payload.owner || null,
  };
}

/**
 * 从 API 获取完整用户信息
 *
 * @param {string} owner - 组织标识
 * @param {string} username - 用户名
 * @returns {Promise<Object>} 完整的用户信息
 */
export async function fetchFullUserInfo(owner, username) {
  if (!owner || !username) {
    throw new Error('无法获取用户信息：缺少必要参数');
  }

  const response = await userService.getUserDetail(owner, username);

  if (!response?.data) {
    throw new Error('用户详情接口返回数据为空');
  }

  return normalizeUserData({
    ...response.data,
    name: response.data.name || username,
    display_name: response.data.display_name || response.data.name || username,
    username: response.data.name || username,
    owner: response.data.owner || owner,
    is_admin: response.data.is_admin === true ||
             response.data.is_admin === 1 ||
             response.data.is_admin === 'true' ||
             response.data.is_admin === '1',
    id: response.data.id,
  });
}

/**
 * 保存用户信息到本地存储
 *
 * @param {Object} tokenData - Token 数据
 * @param {Object} userInfo - 用户信息
 */
export function saveUserSession(tokenData, userInfo) {
  authService.saveToken(tokenData);
  authService.saveUserInfo(userInfo);
}

/**
 * 处理登录成功的后续操作
 *
 * @param {Function} navigate - React Router navigate 函数
 * @param {Object} location - React Router location 对象
 * @param {string} processedCodeKey - 已处理 code 的存储键
 */
export function handleLoginSuccess(navigate, location, processedCodeKey) {
  message.success('登录成功');

  // 清除 URL 参数
  window.history.replaceState({}, '', '/login');

  // 延迟清除已处理的 code 标记
  setTimeout(() => {
    sessionStorage.removeItem(processedCodeKey);
  }, NETWORK.TOKEN_REFRESH_DELAY);

  // 跳转到目标页面
  const from = location.state?.from?.pathname || '/companies';
  navigate(from, { replace: true });
}

/**
 * 处理 Token 响应中的用户信息
 *
 * @param {Object} tokenData - Token 数据
 * @returns {Promise<Object>} 标准化后的用户信息
 */
export async function processUserInfoFromToken(tokenData) {
  // 如果 token 中包含 user_info，直接使用
  if (tokenData.user_info) {
    return normalizeUserData(tokenData.user_info);
  }

  // 否则尝试从 JWT 中提取信息并获取完整用户数据
  const { username, owner } = extractUserInfoFromToken(tokenData);

  if (!username) {
    // 无法获取用户名，返回默认信息
    return {
      name: '管理员',
      display_name: '管理员',
      is_admin: false,
    };
  }

  // 尝试获取完整用户信息
  try {
    return await fetchFullUserInfo(owner, username);
  } catch {
    // 获取失败，使用 JWT 中的信息作为后备
    return createFallbackUserInfo(username, owner);
  }
}

/**
 * 创建后备用户信息
 *
 * @param {string} username - 用户名
 * @param {string} owner - 组织标识
 * @returns {Object} 后备用户信息
 */
function createFallbackUserInfo(username, owner) {
  const name = username || '管理员';
  return {
    name: name,
    display_name: name,
    owner: owner || undefined,
    is_admin: false,
  };
}

/**
 * 处理特殊错误情况（status 200 但被拦截器捕获）
 *
 * @param {Error} err - 错误对象
 * @param {Function} navigate - React Router navigate 函数
 * @param {Object} location - React Router location 对象
 * @returns {boolean} 是否已处理此错误
 */
export function handleSpecialErrorCase(err, navigate, location) {
  if (err.status === 200 && err.data && (err.data.access_token || err.data.accessToken)) {
    try {
      const userInfo = err.data.user_info
        ? normalizeUserData(err.data.user_info)
        : {
            name: '管理员',
            display_name: '管理员',
            is_admin: false
          };

      saveUserSession(err.data, userInfo);

      message.success('登录成功');
      window.history.replaceState({}, '', '/login');
      const from = location.state?.from?.pathname || '/companies';
      navigate(from, { replace: true });

      return true;
    } catch {
      // 处理失败，继续执行常规错误处理
    }
  }

  return false;
}

/**
 * 清理登录状态
 *
 * @param {string} processedCodeKey - 已处理 code 的存储键
 * @param {Object} processedCodeRef - 已处理 code 的 ref 对象
 * @param {string} currentCode - 当前 code
 */
export function cleanupLoginState(processedCodeKey, processedCodeRef, currentCode) {
  window.history.replaceState({}, '', '/login');

  if (processedCodeRef?.current === currentCode) {
    sessionStorage.removeItem(processedCodeKey);
    if (processedCodeRef) {
      processedCodeRef.current = null;
    }
  }
}
