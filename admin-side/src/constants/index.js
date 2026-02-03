/**
 * 全局常量配置
 * 集中管理所有魔法数字和字符串
 */

// ==================== 网络请求 ====================
export const NETWORK = {
  TIMEOUT: 15000,           // 请求超时时间（毫秒）
  TOKEN_REFRESH_DELAY: 1000, // Token刷新延迟（毫秒）
};

// ==================== 分页配置 ====================
export const PAGINATION = {
  DEFAULT_PAGE: 1,          // 默认页码
  DEFAULT_PAGE_SIZE: 10,    // 默认每页条数
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100], // 可选页面大小
};

// ==================== 验证规则 ====================
export const VALIDATION = {
  CATEGORY_NAME_MAX_LENGTH: 100,    // 分类名称最大长度
  COMPANY_NAME_MAX_LENGTH: 100,     // 公司名称最大长度
  EMPLOYEE_NAME_MAX_LENGTH: 50,     // 员工姓名最大长度
  VIDEO_TITLE_MAX_LENGTH: 200,      // 视频标题最大长度
  QUESTION_CONTENT_MAX_LENGTH: 500, // 问题内容最大长度
};

// ==================== 考试配置 ====================
export const EXAM = {
  DEFAULT_TOTAL_SCORE: 100,   // 默认总分
  DEFAULT_PASS_SCORE: 60,     // 默认及格分
  MIN_PASS_SCORE: 0,          // 最低及格分
  MAX_PASS_SCORE: 100,        // 最高及格分
};

// ==================== 文件类型 ====================
export const FILE_TYPES = {
  VIDEO: ['mp4', 'mov', 'avi', 'mkv', 'flv', 'wmv'],
  IMAGE: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
  DOCUMENT: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'],
};

// ==================== 用户状态 ====================
export const USER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
};

// ==================== 考试状态 ====================
export const EXAM_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
};

// ==================== 数据字段标准化 ====================
export const DATA_NORMALIZATION = {
  BOOLEAN_FIELDS: ['is_admin', 'is_active', 'is_deleted', 'is_published'],
  TRUE_VALUES: [1, '1', true, 'true'],
  FALSE_VALUES: [0, '0', false, 'false'],
};

// ==================== 错误消息 ====================
export const ERROR_MESSAGES = {
  NETWORK_ERROR: '网络请求失败，请检查网络连接',
  TIMEOUT_ERROR: '请求超时，请稍后重试',
  UNAUTHORIZED_ERROR: '登录已过期，请重新登录',
  SERVER_ERROR: '服务器错误，请稍后重试',
  UNKNOWN_ERROR: '发生未知错误，请稍后重试',
  TOKEN_REFRESH_FAILED: 'Token刷新失败，请重新登录',
};

// ==================== OAuth 相关 ====================
export const OAUTH = {
  STATE_LENGTH: 32,           // state 参数长度
  CODE_VERIFIER_LENGTH: 43,   // PKCE code_verifier 长度
};

// ==================== 本地存储键 ====================
export const STORAGE_KEYS = {
  TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_INFO: 'user_info',
  REMEMBER_ME: 'remember_me',
};
