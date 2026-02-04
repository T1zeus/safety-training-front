import { authService } from '../services/auth';
import { DEFAULT_USER_INFO, STORAGE_KEYS } from './constants';

/**
 * 认证相关辅助函数
 */

/**
 * 判断用户是否为管理员
 * 支持多种 is_admin 格式：boolean、number、string
 * @param {Object} userInfo - 用户信息对象
 * @returns {boolean} 是否为管理员
 */
export const isAdmin = (userInfo) => {
  if (!userInfo) return false;
  const adminFlag = userInfo.is_admin;
  return adminFlag === true || adminFlag === 1 || adminFlag === 'true' || adminFlag === '1';
};

/**
 * 获取用户信息
 * @returns {Object} 用户信息对象
 */
export const getUserInfo = () => {
  const userInfoStr = localStorage.getItem(STORAGE_KEYS.USER_INFO);
  if (!userInfoStr) {
    return { ...DEFAULT_USER_INFO };
  }
  try {
    return JSON.parse(userInfoStr);
  } catch {
    return { ...DEFAULT_USER_INFO };
  }
};

/**
 * 保存用户信息
 * @param {Object} userInfo - 用户信息对象
 */
export const saveUserInfo = (userInfo) => {
  if (userInfo) {
    localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(userInfo));
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
  }
};

/**
 * 检查是否已认证（有有效的 token）
 * @returns {boolean} 是否已认证
 */
export const isAuthenticated = () => {
  return authService.isAuthenticated();
};

/**
 * 检查 token 是否过期
 * @returns {boolean} token 是否过期
 */
export const isTokenExpired = () => {
  return authService.isTokenExpired();
};

/**
 * 获取当前 token
 * @returns {string|null} 访问令牌
 */
export const getToken = () => {
  return authService.getToken();
};

/**
 * 清除所有认证信息
 */
export const clearAuth = () => {
  authService.clearToken();
};

/**
 * 获取当前登录用户名
 * @returns {string} 用户名
 */
export const getCurrentUserName = () => {
  const userInfo = getUserInfo();
  return userInfo?.name || userInfo?.username || '';
};

/**
 * 判断当前用户是否为系统管理员
 * @returns {boolean} 是否为系统管理员
 */
export const isSystemAdmin = () => {
  const userInfo = getUserInfo();
  return userInfo?.owner === 'built-in' && isAdmin(userInfo);
};

/**
 * 判断当前用户是否为企业管理员
 * @returns {boolean} 是否为企业管理员
 */
export const isEnterpriseAdmin = () => {
  const userInfo = getUserInfo();
  return userInfo?.owner && userInfo?.owner !== 'built-in' && isAdmin(userInfo);
};

/**
 * 判断当前用户是否为管理员（系统或企业）
 * @returns {boolean} 是否为管理员
 */
export const isCurrentUserAdmin = () => {
  return isSystemAdmin() || isEnterpriseAdmin();
};
