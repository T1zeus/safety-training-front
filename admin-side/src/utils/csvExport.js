import { message } from 'antd';

/**
 * 导出数据为CSV文件（支持中文，支持复杂列渲染）
 * @param {Array} data - 要导出的数据数组
 * @param {Array} columns - 列定义数组
 * @param {string} filename - 文件名（不含扩展名）
 * @param {Object} customRenderers - 自定义渲染器对象，格式：{ dataIndex: (value, record) => string }
 */
export const exportToCSV = (data, columns, filename = 'export', customRenderers = {}) => {
  if (!data || data.length === 0) {
    message.warning('没有数据可导出');
    return;
  }

  // 过滤出需要导出的列（有title和dataIndex/key的列，排除操作列）
  const exportColumns = columns.filter(col => {
    // 排除操作列（key为'action'或title为'操作'的列）
    if (col.key === 'action' || col.title === '操作') {
      return false;
    }
    return col.title && (col.dataIndex || col.key);
  });

  if (exportColumns.length === 0) {
    message.warning('没有可导出的列');
    return;
  }

  // 构建CSV头部
  const headers = exportColumns.map(col => col.title).join(',');

  // 构建CSV数据行
  const rows = data.map(record => {
    return exportColumns.map(col => {
      const dataIndex = col.dataIndex || col.key;
      let value = record[dataIndex];
      
      // 如果有自定义渲染器，优先使用它（即使value可能是undefined）
      if (customRenderers[dataIndex]) {
        value = customRenderers[dataIndex](value, record);
      } else if (col.render) {
        // 如果有render函数但没有自定义渲染器，尝试执行render函数
        // 注意：render函数可能返回React元素，我们需要提取文本
        try {
          const rendered = col.render(value, record);
          // 如果返回的是React元素，尝试提取文本
          if (rendered && typeof rendered === 'object' && rendered.props) {
            // 如果是Tag组件，尝试获取children
            if (rendered.props.children) {
              value = String(rendered.props.children);
            } else {
              value = value !== undefined && value !== null ? String(value) : '';
            }
          } else if (rendered !== null && rendered !== undefined) {
            value = String(rendered);
          } else {
            value = value !== undefined && value !== null ? String(value) : '';
          }
        } catch (error) {
          // 如果render函数执行失败，使用原始值
          value = value !== undefined && value !== null ? String(value) : '';
        }
      } else {
        value = value !== undefined && value !== null ? String(value) : '';
      }
      
      // 处理特殊字符
      if (String(value).includes(',') || String(value).includes('"') || String(value).includes('\n')) {
        return `"${String(value).replace(/"/g, '""')}"`;
      }
      return String(value);
    }).join(',');
  });

  // 组合CSV内容
  const csvContent = [headers, ...rows].join('\n');

  // 添加BOM以支持中文在Excel中正确显示
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

  // 创建下载链接
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  message.success('导出成功');
};

