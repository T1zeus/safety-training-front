// src/services/admin.js
import api from './api';

// 视频管理相关接口
export const getVideoList = (params) => {
  return api.get('/admin/videos', { params });
};

export const uploadVideo = (data) => {
  return api.post('/admin/videos', data);
};

export const updateVideo = (id, data) => {
  return api.put(`/admin/videos/${id}`, data);
};

export const deleteVideo = (id) => {
  return api.delete(`/admin/videos/${id}`);
};

export const getVideoCategories = () => {
  return api.get('/admin/video-categories');
};

export const createVideoCategory = (data) => {
  return api.post('/admin/video-categories', data);
};

// 上传文件到阿里云OSS
export const uploadToOSS = (file, onProgress) => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    const token = localStorage.getItem('auth_token');
    const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';
    const url = `${baseURL}/admin/upload/oss`;

    // 上传进度
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        const percent = Math.round((e.loaded * 100) / e.total);
        onProgress(percent);
      }
    });

    // 请求完成
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          resolve({ data: response });
        } catch (error) {
          resolve({ data: { url: xhr.responseText } });
        }
      } else {
        reject(new Error(`上传失败: ${xhr.status} ${xhr.statusText}`));
      }
    });

    // 请求错误
    xhr.addEventListener('error', () => {
      reject(new Error('上传失败：网络错误'));
    });

    // 请求中止
    xhr.addEventListener('abort', () => {
      reject(new Error('上传已取消'));
    });

    // 发送请求
    xhr.open('POST', url);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.send(formData);
  });
};

// 考试管理相关接口
export const getExamList = (params) => {
  return api.get('/admin/exams', { params });
};

export const createExam = (data) => {
  return api.post('/admin/exams', data);
};

export const updateExam = (id, data) => {
  return api.put(`/admin/exams/${id}`, data);
};

export const deleteExam = (id) => {
  return api.delete(`/admin/exams/${id}`);
};

// 员工管理相关接口
export const getEmployeeList = (params) => {
  return api.get('/admin/employees', { params });
};

export const getEmployeeProgress = (employeeId) => {
  return api.get(`/admin/employees/${employeeId}/progress`);
};

export const getEmployeeExamStatus = (employeeId) => {
  return api.get(`/admin/employees/${employeeId}/exams`);
};

// 企业设置相关接口
export const getEnterpriseSettings = () => {
  return api.get('/admin/settings');
};

export const updateEnterpriseSettings = (data) => {
  return api.put('/admin/settings', data);
};

