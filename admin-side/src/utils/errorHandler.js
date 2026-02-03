/**
 * 错误处理工具函数
 * 用于解析后端返回的错误信息，特别是关联约束错误
 */

import { message } from 'antd';
import { ERROR_MESSAGES } from '../constants';

/**
 * 通用的 API 错误处理器
 * 自动提取错误信息并显示给用户
 *
 * @param {Error} error - 错误对象
 * @param {string} defaultMessage - 默认错误消息
 * @returns {string} 提取的错误消息
 */
export const handleApiError = (error, defaultMessage = ERROR_MESSAGES.UNKNOWN_ERROR) => {
  const errorMessage = extractErrorMessage(error);

  // 根据错误类型显示不同的提示
  if (error.name === 'TypeError' && error.message.includes('fetch')) {
    message.error(ERROR_MESSAGES.NETWORK_ERROR);
  } else if (error.name === 'AbortError') {
    message.error(ERROR_MESSAGES.TIMEOUT_ERROR);
  } else {
    message.error(errorMessage || defaultMessage);
  }

  return errorMessage;
};

/**
 * 从错误对象中提取错误消息
 * 支持多种错误格式
 *
 * @param {Error} error - 错误对象
 * @returns {string} 错误消息
 */
export const extractErrorMessage = (error) => {
  if (!error) {
    return '';
  }

  // 检查 error.data
  if (error.data) {
    if (typeof error.data === 'string') {
      return error.data;
    }
    if (error.data.message) {
      return error.data.message;
    }
    if (error.data.error) {
      return error.data.error;
    }
  }

  // 检查 error.response.data
  if (error.response?.data) {
    const responseData = error.response.data;
    if (typeof responseData === 'string') {
      return responseData;
    }
    if (responseData.message) {
      return responseData.message;
    }
    if (responseData.error) {
      return responseData.error;
    }
  }

  // 检查 error.message
  if (error.message) {
    return error.message;
  }

  return '';
};

/**
 * 解析删除操作的关联约束错误
 * 根据后端文档，删除操作会检查关联数据，存在关联时将拒绝删除
 *
 * @param {Error} error - 错误对象
 * @param {string} entityType - 实体类型（course, chapter, lesson, question, tag, resource, category）
 * @returns {string} - 友好的错误提示信息
 */
export const parseDeleteError = (error, entityType) => {
  // 提取错误信息
  let errorMessage = '';
  
  if (error.data) {
    if (typeof error.data === 'string') {
      errorMessage = error.data;
    } else if (error.data.message) {
      errorMessage = error.data.message;
    } else if (error.data.error) {
      errorMessage = error.data.error;
    }
  } else if (error.message) {
    errorMessage = error.message;
  } else if (error.response?.data) {
    const responseData = error.response.data;
    if (typeof responseData === 'string') {
      errorMessage = responseData;
    } else if (responseData.message) {
      errorMessage = responseData.message;
    } else if (responseData.error) {
      errorMessage = responseData.error;
    }
  }

  // 如果没有错误信息，使用默认提示
  if (!errorMessage) {
    return '删除失败，请稍后重试';
  }

  // 定义实体类型的中文名称和关联约束说明
  const entityInfo = {
    course: {
      name: '课程',
      constraints: [
        { keyword: '章节', message: '该课程下存在关联章节，无法删除。请先删除所有章节后再删除课程。' },
        { keyword: '考试', message: '该课程下存在关联考试，无法删除。请先删除所有关联考试后再删除课程。' },
      ],
    },
    chapter: {
      name: '章节',
      constraints: [
        { keyword: '课时', message: '该章节下存在关联课时，无法删除。请先删除所有课时后再删除章节。' },
        { keyword: '考试', message: '该章节下存在关联考试，无法删除。请先删除所有关联考试后再删除章节。' },
      ],
    },
    lesson: {
      name: '课时',
      constraints: [
        { keyword: '考试', message: '该课时下存在关联考试，无法删除。请先删除所有关联考试后再删除课时。' },
        { keyword: '学习记录', message: '该课时下存在学习记录，无法删除。请先删除所有学习记录后再删除课时。' },
      ],
    },
    question: {
      name: '题目',
      constraints: [
        { keyword: '考试', message: '该题目已被关联到考试中，无法删除。请先从所有关联的考试中移除该题目后再删除。' },
      ],
    },
    tag: {
      name: '标签',
      constraints: [
        { keyword: '题目', message: '该标签已被关联到题目中，无法删除。请先从所有关联的题目中移除该标签后再删除。' },
      ],
    },
    resource: {
      name: '资源',
      constraints: [
        { keyword: '封面', message: '该资源被课程或课时引用为封面，无法删除。请先取消封面引用后再删除。' },
        { keyword: '课程', message: '该资源被课程引用为封面，无法删除。请先取消封面引用后再删除。' },
        { keyword: '课时', message: '该资源被课时引用为封面，无法删除。请先取消封面引用后再删除。' },
        { keyword: '学习记录', message: '该资源下存在学习记录，无法删除。请先删除所有学习记录后再删除资源。' },
      ],
    },
    category: {
      name: '分类',
      constraints: [
        { keyword: '课程', message: '该分类下存在关联课程，无法删除。请先从所有关联的课程中移除该分类后再删除。' },
      ],
    },
    exam: {
      name: '考试',
      constraints: [
        { keyword: '考试记录', message: '该考试下存在考试记录，无法删除。请先删除所有考试记录后再删除考试。' },
        { keyword: '记录', message: '该考试下存在考试记录，无法删除。请先删除所有考试记录后再删除考试。' },
      ],
    },
  };

  const info = entityInfo[entityType];
  if (!info) {
    return errorMessage;
  }

  // 检查错误信息中是否包含关联约束关键词
  const lowerErrorMessage = errorMessage.toLowerCase();
  for (const constraint of info.constraints) {
    if (lowerErrorMessage.includes(constraint.keyword.toLowerCase())) {
      return constraint.message;
    }
  }

  // 如果没有匹配到具体的约束，检查是否包含通用的关联错误关键词
  const commonKeywords = ['关联', '引用', '依赖', '约束', 'constraint', 'foreign key', 'reference'];
  for (const keyword of commonKeywords) {
    if (lowerErrorMessage.includes(keyword.toLowerCase())) {
      return `${info.name}存在关联数据，无法删除。${errorMessage}`;
    }
  }

  // 返回原始错误信息
  return errorMessage;
};

/**
 * 解析更新操作的关联约束错误
 * 
 * @param {Error} error - 错误对象
 * @param {string} entityType - 实体类型
 * @returns {string} - 友好的错误提示信息
 */
export const parseUpdateError = (error, entityType) => {
  // 更新操作通常不会有关联约束错误，但保留此函数以备将来使用
  return parseDeleteError(error, entityType);
};

