/**
 * 全局常量定义
 */

// 响应式断点（单位：px）
export const BREAKPOINTS = {
  MOBILE: 768,
  TABLET: 992,
  DESKTOP: 1200,
  LANDSCAPE: 900,
  SMALL_MOBILE: 480,
};

// 侧边栏宽度（单位：px）
export const SIDER_WIDTH = {
  EXPANDED: 240,
  COLLAPSED: 80,
  TABLET: 200,
};

// 顶部栏高度（单位：px）
export const HEADER_HEIGHT = {
  DESKTOP: 64,
  MOBILE: 56,
  LANDSCAPE: 48,
};

// 颜色
export const COLORS = {
  PRIMARY: '#0958d9',
  DARK_BG: '#001529',
  DARK_BG_HOVER: '#002c4d',
  DARK_BG_ACTIVE: '#002140',
  WHITE: '#ffffff',
  TEXT_PRIMARY: '#262626',
  TEXT_SECONDARY: '#595959',
  TEXT_DISABLED: '#8c8c8c',
  BORDER: '#f0f0f0',
  BG_LIGHT: '#f0f2f5',
  BG_HOVER: '#f5f5f5',
};

// 本地存储键名
// 注意：refresh_token 存储在 HttpOnly Cookie 中，由后端处理，前端不存储
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  TOKEN_EXPIRES_AT: 'token_expires_at',
  USER_INFO: 'user_info',
  LOGIN_TIME: 'login_time',
  OAUTH_STATE: 'oauth_state',
  OAUTH_REDIRECT_URI: 'oauth_redirect_uri',
};

// 默认用户信息
export const DEFAULT_USER_INFO = {
  name: '用户',
  is_admin: false,
};

// 分页大小
export const PAGE_SIZE = {
  DEFAULT: 10,
  SMALL: 5,
  LARGE: 20,
  ALL: 1000, // 用于获取全部数据
};

// 时间间隔（毫秒）
export const TIME_INTERVALS = {
  SECOND: 1000,
  FIVE_SECONDS: 5000,
  TEN_SECONDS: 10000,
  MINUTE: 60000,
  FIVE_MINUTES: 300000,
};

// 考试状态
export const EXAM_STATUS = {
  ONGOING: 0,
  SUBMITTED: 1,
  GRADED: 2,
};

// 学习记录状态
export const LEARNING_STATUS = {
  NOT_STARTED: 'not_started',
  STARTED: 'started',
  LEARNING: 'learning',
  COMPLETED: 'completed',
};
