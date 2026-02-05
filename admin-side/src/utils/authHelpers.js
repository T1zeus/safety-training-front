/**
 * 认证相关辅助函数
 */

// 默认用户信息
const DEFAULT_USER_INFO = {
  name: '管理员',
  display_name: '管理员',
  is_admin: false,
};

/**
 * 获取用户信息
 * @returns {Object} 用户信息对象
 */
export const getUserInfo = () => {
  const userInfoStr = localStorage.getItem('user_info');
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
