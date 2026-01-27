import { useState, useEffect, Fragment } from 'react';
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select,
  Radio,
  Checkbox,
  message, 
  Space, 
  Popconfirm,
  Spin,
  Card,
  Tag,
  Descriptions,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined, TagOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';

import './index.less';
import dayjs from 'dayjs';
import { questionService } from '../../services/question';
import { tagService } from '../../services/tag';

const { Option } = Select;
const { TextArea } = Input;

function Questions() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [originalCorrectAnswerFormat, setOriginalCorrectAnswerFormat] = useState(null); // 保存原始答案格式：'value' 或 'label'
  const [viewingQuestion, setViewingQuestion] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [selectedType, setSelectedType] = useState(null);
  const [selectedTags, setSelectedTags] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagLoading, setTagLoading] = useState(false);
  const [tagModalVisible, setTagModalVisible] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [tagEditModalVisible, setTagEditModalVisible] = useState(false);
  const [tagEditForm] = Form.useForm();
  const [tagCreateModalVisible, setTagCreateModalVisible] = useState(false);
  const [tagCreateForm] = Form.useForm();
  const [tagSearchText, setTagSearchText] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [batchTagModalVisible, setBatchTagModalVisible] = useState(false);
  const [batchTagForm] = Form.useForm();
  const [batchCreateModalVisible, setBatchCreateModalVisible] = useState(false);
  const [batchCreateForm] = Form.useForm();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  useEffect(() => {
    loadTags();
    loadQuestions(pagination.current, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTags = async (searchName = '') => {
    setTagLoading(true);
    try {
      const params = {
        all: true,
        sort: 'name',
      };
      
      if (searchName) {
        params.name = searchName;
      }
      
      const response = await tagService.getTagList(params);
      
      let responseData = [];
      if (Array.isArray(response.data)) {
        responseData = response.data;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.rows || response.data.data || response.data.items || [];
      }
      
      setTags(responseData.map(tag => ({
        id: tag.id,
        name: tag.name,
      })));
    } catch (error) {
      message.error(error.message || '加载标签列表失败');
      setTags([]);
    } finally {
      setTagLoading(false);
    }
  };

  const loadQuestions = async (page = 1, pageSize = 10, typeFilter = null, tagFilter = null) => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      // 如果明确传入了参数（包括 null），使用传入的值；否则使用 state
      // 使用 undefined 来区分"没有传入"和"明确传入 null"
      const type = typeFilter !== undefined ? typeFilter : selectedType;
      const tags = tagFilter !== undefined ? tagFilter : selectedTags;
      
      // 只有当 type 不为 null 时才添加到参数中
      if (type !== null && type !== undefined) {
        params.type = type;
      }
      
      // 支持多标签筛选
      // 根据 API 文档，GET /api/v1/question 的查询参数是 tag (string)，不是 tag_ids
      // 由于后端只支持单个标签筛选，多标签筛选需要在前端进行过滤
      // 注意：这里不传递 tag 参数，而是在前端过滤

      const response = await questionService.getQuestionList(params);
      
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        // 支持多种后端数据结构
        // 1. {rows: [...], page_info: {total: ...}}
        // 2. {data: [...], total: ...}
        // 3. {items: [...], total: ...}
        responseData = response.data.rows || response.data.data || response.data.items || [];
        
        // 从 page_info 或直接获取总数
        if (response.data.page_info && response.data.page_info.total !== undefined) {
          total = response.data.page_info.total;
        } else {
        total = response.data.total || responseData.length || 0;
      }
      }
      
      let questionsData = responseData.map(question => {
        // 处理标签数据
        let tagIds = [];
        let tagNames = [];
        
        if (question.tags && Array.isArray(question.tags)) {
          // 如果返回的是标签对象数组
          tagIds = question.tags.map(tag => tag.id || tag.tag_id).filter(Boolean);
          tagNames = question.tags.map(tag => tag.name).filter(Boolean);
        } else if (question.tag_ids && Array.isArray(question.tag_ids)) {
          // 如果返回的是标签ID数组
          tagIds = question.tag_ids;
        }
        
        return {
        id: question.id,
        type: question.type,
        content: question.content,
        options: question.options || [],
        correctAnswer: question.correct_answer,
        explanation: question.explanation || '-',
          tagIds: tagIds,
          tagNames: tagNames,
        createTime: question.created_at || question.create_time || '-',
        };
      });

      // 如果有多标签筛选，在前端进行子集匹配过滤
      // 题目的标签必须包含所有选中的筛选标签（子集关系）
      if (tags && Array.isArray(tags) && tags.length > 0) {
        questionsData = questionsData.filter(question => {
          // 检查题目的标签是否包含所有选中的筛选标签
          const questionTagIds = question.tagIds || [];
          return tags.every(filterTagId => questionTagIds.includes(filterTagId));
        });
        // 更新总数（前端过滤后的数量）
        total = questionsData.length;
      }

        setQuestions(questionsData);
        setPagination({
          current: page,
          pageSize,
          total,
        });
    } catch (error) {
      console.error('加载题目列表失败:', error);
      message.error(error.message || '加载题目列表失败');
      setQuestions([]);
      setPagination({
        current: page,
        pageSize,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingQuestion(null);
    form.resetFields();
    form.setFieldsValue({
      type: 1,
      options: [
        { label: 'A', value: '' },
        { label: 'B', value: '' },
        { label: 'C', value: '' },
        { label: 'D', value: '' },
      ],
      correct_answer: [], // 单选题也使用数组格式
      tag_ids: [],
    });
    setModalVisible(true);
  };

  const handleEdit = async (record) => {
    setEditingQuestion(record);
    
    // 如果还没有标签信息，尝试从详情接口获取
    let tagIds = record.tagIds || [];
    if (!tagIds.length && record.id) {
      try {
        const detailResponse = await questionService.getQuestionDetail(record.id);
        const detailData = detailResponse.data || {};
        if (detailData.tags && Array.isArray(detailData.tags)) {
          tagIds = detailData.tags.map(tag => tag.id || tag.tag_id).filter(Boolean);
        } else if (detailData.tag_ids && Array.isArray(detailData.tag_ids)) {
          tagIds = detailData.tag_ids;
        }
      } catch (error) {
        // 如果获取详情失败，使用列表中的标签ID
      }
    }
    
    // 处理单选题和多选题答案：如果后端的 correct_answer 是 value，需要转换为 label
    // 当多个选项的 value 相同时，需要按顺序匹配，确保每个 value 对应正确的 label
    let correctAnswerForForm = record.correctAnswer;
    const options = record.options || [];
    
    if (record.type === 1 || record.type === 2) {
      // 单选题和多选题：统一使用数组格式处理
      // 单选题的 correct_answer 也转换为数组格式（只有一个元素）
      let answerArray = record.correctAnswer;
      
      // 处理可能的 JSON 字符串化格式（如 '"D"'）
      if (typeof answerArray === 'string') {
        let answerStr = answerArray.trim();
        if (answerStr.startsWith('"') && answerStr.endsWith('"')) {
          try {
            answerStr = JSON.parse(answerStr);
          } catch (e) {
            // 解析失败，使用原值
          }
        }
        // 单选题转换为数组
        answerArray = [answerStr];
      } else if (!Array.isArray(answerArray)) {
        // 如果不是数组，转换为数组
        answerArray = [answerArray];
      }
      
      // 单选题限制只能有一个答案
      if (record.type === 1 && answerArray.length > 1) {
        answerArray = [answerArray[0]];
      }
      
      // 创建一个映射，记录每个 value 对应的所有选项索引（按顺序）
      const valueToIndicesMap = new Map();
      options.forEach((opt, index) => {
        const optValue = String(opt.value || '').trim();
        if (!valueToIndicesMap.has(optValue)) {
          valueToIndicesMap.set(optValue, []);
        }
        valueToIndicesMap.get(optValue).push(index);
      });
      
      // 用于跟踪每个 value 已使用的索引（按顺序使用）
      const usedIndicesMap = new Map();
      valueToIndicesMap.forEach((indices, value) => {
        usedIndicesMap.set(value, 0);
      });
      
      correctAnswerForForm = answerArray.map(ans => {
        const ansStr = String(ans || '').trim();
        
        // 先尝试匹配 label（label 是唯一的，可以直接匹配）
        const labelMatch = options.find(opt => String(opt.label || '').trim() === ansStr);
        if (labelMatch) {
          return labelMatch.label;
        }
        
        // 再尝试匹配 value（如果多个选项的 value 相同，需要按顺序匹配）
        if (valueToIndicesMap.has(ansStr)) {
          const indices = valueToIndicesMap.get(ansStr);
          const usedIndex = usedIndicesMap.get(ansStr);
          
          // 如果还有未使用的索引，使用下一个索引（按顺序）
          if (usedIndex < indices.length) {
            const optionIndex = indices[usedIndex];
            usedIndicesMap.set(ansStr, usedIndex + 1);
            return options[optionIndex].label;
          } else {
            // 如果所有索引都用完了，使用最后一个索引（兜底）
            const optionIndex = indices[indices.length - 1];
            return options[optionIndex].label;
          }
        }
        
        // 如果都找不到，返回原值
        return ansStr;
      });
    } else if (record.type === 2 && Array.isArray(record.correctAnswer)) {
      // 多选题：将后端的 value 数组转换为 label 数组
      const answerArray = record.correctAnswer;
      
      // 创建一个映射，记录每个 value 对应的所有选项索引（按顺序）
      const valueToIndicesMap = new Map();
      options.forEach((opt, index) => {
        const optValue = String(opt.value || '').trim();
        if (!valueToIndicesMap.has(optValue)) {
          valueToIndicesMap.set(optValue, []);
        }
        valueToIndicesMap.get(optValue).push(index);
      });
      
      // 用于跟踪每个 value 已使用的索引（按顺序使用）
      const usedIndicesMap = new Map();
      valueToIndicesMap.forEach((indices, value) => {
        usedIndicesMap.set(value, 0);
      });
      
      correctAnswerForForm = answerArray.map(ans => {
        const ansStr = String(ans || '').trim();
        
        // 先尝试匹配 label（label 是唯一的，可以直接匹配）
        const labelMatch = options.find(opt => String(opt.label || '').trim() === ansStr);
        if (labelMatch) {
          return labelMatch.label;
        }
        
        // 再尝试匹配 value（如果多个选项的 value 相同，需要按顺序匹配）
        if (valueToIndicesMap.has(ansStr)) {
          const indices = valueToIndicesMap.get(ansStr);
          const usedIndex = usedIndicesMap.get(ansStr);
          
          // 如果还有未使用的索引，使用下一个索引（按顺序）
          if (usedIndex < indices.length) {
            const optionIndex = indices[usedIndex];
            usedIndicesMap.set(ansStr, usedIndex + 1);
            return options[optionIndex].label;
          } else {
            // 如果所有索引都用完了，使用最后一个索引（兜底）
            const optionIndex = indices[indices.length - 1];
            return options[optionIndex].label;
          }
        }
        
        // 如果都找不到，返回原值
        return ansStr;
      });
    }
    
    form.setFieldsValue({
      type: record.type,
      content: record.content,
      options: record.options || [],
      correct_answer: correctAnswerForForm,
      explanation: record.explanation,
      tag_ids: tagIds,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await questionService.deleteQuestion(id);
      message.success('删除成功');
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('删除题目失败:', error);
      message.error(error.message || '删除失败');
    }
  };

  const handleViewDetail = async (record) => {
    setViewingQuestion(record);
    setDetailModalVisible(true);
    
    // 如果标签信息不完整，尝试从详情接口获取
    if ((!record.tagNames || record.tagNames.length === 0) && record.id) {
      try {
        const detailResponse = await questionService.getQuestionDetail(record.id);
        const detailData = detailResponse.data || {};
        let tagIds = [];
        let tagNames = [];
        
        if (detailData.tags && Array.isArray(detailData.tags)) {
          tagIds = detailData.tags.map(tag => tag.id || tag.tag_id).filter(Boolean);
          tagNames = detailData.tags.map(tag => tag.name).filter(Boolean);
        } else if (detailData.tag_ids && Array.isArray(detailData.tag_ids)) {
          tagIds = detailData.tag_ids;
          // 从标签列表中查找名称
          tagNames = tagIds.map(tagId => {
            const tag = tags.find(t => t.id === tagId);
            return tag ? tag.name : null;
          }).filter(Boolean);
        }
        
        if (tagNames.length > 0 || tagIds.length > 0) {
          setViewingQuestion({
            ...record,
            tagIds: tagIds,
            tagNames: tagNames,
          });
        }
      } catch (error) {
        // 如果获取详情失败，使用列表中的信息
      }
    }
  };

  const handleSubmit = async (values) => {
    try {
      // 处理选项格式
      let options = [];
        if (values.type === 3) {
        // 判断题：使用固定选项
        options = [
          { label: '正确', value: true },
          { label: '错误', value: false },
        ];
        } else {
        // 单选题和多选题：从表单获取选项
        if (values.options && Array.isArray(values.options)) {
          options = values.options.map((opt, index) => {
          const label = opt.label || String.fromCharCode(65 + index);
          return {
            label,
            value: opt.value || '',
          };
      });
        } else {
          // 如果没有选项，使用默认选项
          options = [
            { label: 'A', value: '' },
            { label: 'B', value: '' },
            { label: 'C', value: '' },
            { label: 'D', value: '' },
          ];
        }
      }

      // 处理正确答案格式
      let correctAnswer = values.correct_answer;
      
      if (values.type === 1 || values.type === 2) {
        // 单选题和多选题：统一使用数组格式处理
        // 单选题的 correct_answer 也转换为数组（只有一个元素）
        let answerArray = Array.isArray(correctAnswer) ? correctAnswer : [correctAnswer];
        
        // 单选题限制只能选一个
        if (values.type === 1 && answerArray.length > 1) {
          answerArray = [answerArray[0]]; // 只取第一个
        }
        
        correctAnswer = answerArray.map(ans => {
          const ansLabel = String(ans);
          const matchedOption = options.find(opt => String(opt.label) === ansLabel);
          
          if (matchedOption) {
            // 如果 value 不为空，使用 value；否则使用 label
            return matchedOption.value !== '' && matchedOption.value !== null && matchedOption.value !== undefined
              ? matchedOption.value
              : matchedOption.label;
          }
          return ansLabel;
        }).sort((a, b) => {
          // 按字母顺序排序（A、B、C、D...）
          const aLabel = String(a).toUpperCase();
          const bLabel = String(b).toUpperCase();
          return aLabel.localeCompare(bLabel);
        });
      } else if (values.type === 3) {
        // 判断题：布尔值
        correctAnswer = correctAnswer === true || correctAnswer === 'true';
      }

      const params = {
        type: values.type,
        content: values.content,
        options,
        correct_answer: correctAnswer,
        explanation: values.explanation || '',
      };
      
      // 处理标签ID
      if (values.tag_ids && Array.isArray(values.tag_ids) && values.tag_ids.length > 0) {
        params.tag_ids = values.tag_ids;
      }
      
      // 调试日志：打印发送的数据
      if (values.type === 1) {
        console.log('单选题提交数据:', {
          correct_answer: correctAnswer,
          correct_answer_type: typeof correctAnswer,
          original_format: originalCorrectAnswerFormat,
          options: options,
          selected_label: String(values.correct_answer),
          matched_option: options.find(opt => String(opt.label) === String(values.correct_answer)),
          editingQuestion: editingQuestion ? {
            id: editingQuestion.id,
            original_correct_answer: editingQuestion.correctAnswer,
            original_options: editingQuestion.options
          } : null,
          full_params: JSON.parse(JSON.stringify(params)) // 深拷贝避免引用问题
        });
      }
      
      if (editingQuestion) {
        await questionService.updateQuestion(editingQuestion.id, params);
        message.success('更新成功');
      } else {
        await questionService.createQuestion(params);
        message.success('创建成功');
      }
      
      setModalVisible(false);
      form.resetFields();
      setOriginalCorrectAnswerFormat(null); // 重置原始格式
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingQuestion ? '更新失败' : '创建失败'));
    }
  };

  const handleTypeFilter = (type) => {
    const newType = type || null;
    setSelectedType(newType);
    setPagination(prev => ({ ...prev, current: 1 }));
    // 直接使用新值，不依赖 state（因为 setState 是异步的）
    loadQuestions(1, pagination.pageSize, newType, selectedTags);
  };

  const handleTagFilter = (tagIds) => {
    const newTagIds = tagIds || [];
    setSelectedTags(newTagIds);
    setPagination(prev => ({ ...prev, current: 1 }));
    // 直接使用新值，不依赖 state（因为 setState 是异步的）
    loadQuestions(1, pagination.pageSize, selectedType, newTagIds);
  };

  const handleClearFilters = () => {
    setSelectedType(null);
    setSelectedTags([]);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadQuestions(1, pagination.pageSize, null, []);
  };

  const handleTagCreateSubmit = async (values) => {
    try {
      await tagService.createTag({ name: values.name });
      message.success('创建成功');
      tagCreateForm.resetFields();
      setTagCreateModalVisible(false);
      await loadTags(tagSearchText);
      // 刷新题目列表以更新标签信息
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || '创建失败');
    }
  };

  const handleTagEditSubmit = async (values) => {
    try {
      if (!editingTag) return;
      await tagService.updateTag(editingTag.id, { name: values.name });
      message.success('更新成功');
      tagEditForm.resetFields();
      setTagEditModalVisible(false);
      setEditingTag(null);
      await loadTags(tagSearchText);
      // 刷新题目列表以更新标签信息
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || '更新失败');
    }
  };

  const handleDeleteTag = async (tagId) => {
    try {
      await tagService.deleteTag(tagId);
      message.success('删除成功');
      await loadTags(tagSearchText);
      // 如果删除的是当前筛选的标签，从筛选中移除
      if (selectedTags.includes(tagId)) {
        const newTags = selectedTags.filter(id => id !== tagId);
        setSelectedTags(newTags);
        loadQuestions(pagination.current, pagination.pageSize, selectedType, newTags);
      } else {
        // 刷新题目列表
        loadQuestions(pagination.current, pagination.pageSize);
      }
    } catch (error) {
      message.error(error.message || '删除失败');
    }
  };

  const handleTagSearch = (value) => {
    setTagSearchText(value);
    loadTags(value);
  };

  const handleBatchSetTags = async () => {
    try {
      const values = await batchTagForm.validateFields();
      const tagIds = values.tag_ids || [];
      
      if (selectedRowKeys.length === 0) {
        message.warning('请先选择要设置的题目');
        return;
      }

      // 调用批量更新接口
      // 根据 API 文档，PATCH /api/v1/question/batch 的参数是 ids，不是 question_ids
      await questionService.batchUpdateQuestion({
        ids: selectedRowKeys,
        tag_ids: tagIds,
      });

      message.success('批量设置标签成功');
      setBatchTagModalVisible(false);
      batchTagForm.resetFields();
      setSelectedRowKeys([]);
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      if (error.errorFields) {
        // 表单验证错误
        return;
      }
      message.error(error.message || '批量设置标签失败');
    }
  };

  const handleBatchCreate = async (values) => {
    try {
      // 确保 questions 是数组
      if (!values.questions || !Array.isArray(values.questions)) {
        message.error('题目数据格式错误');
        return;
      }
      
      // 获取所有题目的完整数据（包括当前未显示的题目）
      // 由于 Form.List 可能只保存当前显示的字段，需要逐个获取每个题目的数据
      const questionsCount = values.questions.length;
      const allQuestions = [];
      
      // 先尝试获取所有字段值
      const allFieldsData = batchCreateForm.getFieldsValue(true);
      
      // 逐个获取每个题目的数据
      for (let i = 0; i < questionsCount; i++) {
        // 尝试多种方式获取数据
        let questionData = batchCreateForm.getFieldValue(['questions', i]);
        
        // 如果获取不到，尝试从 allFieldsData 中获取
        if (!questionData && allFieldsData.questions && allFieldsData.questions[i]) {
          questionData = allFieldsData.questions[i];
        }
        
        // 如果还是获取不到，尝试从 values 中获取
        if (!questionData && values.questions && values.questions[i]) {
          questionData = values.questions[i];
        }
        
        if (questionData && typeof questionData === 'object' && questionData !== null) {
          allQuestions.push(questionData);
        } else {
          allQuestions.push(null);
        }
      }
      
      // 先验证所有题目，记录原始索引
      const validQuestions = allQuestions
        .map((q, originalIndex) => ({ question: q, originalIndex: originalIndex + 1 }))
        .filter(({ question: q, originalIndex }) => {
          // 验证必填字段
          if (!q || typeof q !== 'object') {
            message.warning(`题目 ${originalIndex} 数据为空，已跳过`);
            return false;
          }
          // 检查 type 是否存在且有效（1、2、3）
          if (q.type === undefined || q.type === null || (q.type !== 1 && q.type !== 2 && q.type !== 3)) {
            message.warning(`题目 ${originalIndex} 缺少有效的题目类型，已跳过`);
            return false;
          }
          // 检查 content 是否存在且不为空
          const content = q.content;
          if (!content || (typeof content === 'string' && content.trim() === '')) {
            message.warning(`题目 ${originalIndex} 缺少题目内容，已跳过`);
            return false;
          }
          return true;
        });
      
      if (validQuestions.length === 0) {
        message.warning('没有有效的题目可以创建');
        return;
      }

      // 处理题目数据
      const questions = validQuestions.map(({ question: q, originalIndex }) => {
        // 处理选项格式
        let options = [];
        if (q.type === 3) {
          // 判断题：使用固定选项
          options = [
            { label: '正确', value: true },
            { label: '错误', value: false },
          ];
        } else {
          // 单选题和多选题：从表单获取选项
          if (q.options && Array.isArray(q.options) && q.options.length > 0) {
            options = q.options.map((opt, optIndex) => {
              const label = opt.label || String.fromCharCode(65 + optIndex);
              return {
                label,
                value: opt.value || '',
              };
            });
          } else {
            // 如果没有选项，使用默认选项
            options = [
              { label: 'A', value: '' },
              { label: 'B', value: '' },
              { label: 'C', value: '' },
              { label: 'D', value: '' },
            ];
          }
        }

        // 处理正确答案格式
        // 注意：表单中使用的是选项的 label（如 "A"），但 API 期望的是选项的 value
        // 如果 value 为空，则使用 label 作为 correct_answer
        let correctAnswer = q.correct_answer;
        
        if (q.type === 1 || q.type === 2) {
          // 单选题和多选题：统一使用数组格式处理
          // 单选题的 correct_answer 也转换为数组格式（只有一个元素）
          let answerArray = correctAnswer;
          
          // 处理字符串格式
          if (typeof answerArray === 'string') {
            answerArray = [answerArray];
          } else if (!Array.isArray(answerArray)) {
            answerArray = [answerArray];
          }
          
          // 单选题限制只能有一个答案
          if (q.type === 1) {
            if (answerArray.length === 0) {
              throw new Error(`题目 ${originalIndex} 缺少正确答案`);
            }
            if (answerArray.length > 1) {
              answerArray = [answerArray[0]]; // 只取第一个
            }
          } else if (q.type === 2) {
            if (answerArray.length === 0) {
              throw new Error(`题目 ${originalIndex} 缺少正确答案`);
            }
          }
          
          correctAnswer = answerArray.map(ans => {
            const ansStr = String(ans);
            const matchedOption = options.find(opt => String(opt.label) === ansStr);
            if (matchedOption) {
              // 如果 value 不为空，使用 value；否则使用 label
              return matchedOption.value !== '' && matchedOption.value !== null && matchedOption.value !== undefined
                ? matchedOption.value
                : matchedOption.label;
            }
            return ansStr;
          }).sort((a, b) => {
            // 按字母顺序排序（A、B、C、D...）
            const aLabel = String(a).toUpperCase();
            const bLabel = String(b).toUpperCase();
            return aLabel.localeCompare(bLabel);
          });
        } else if (q.type === 3) {
          // 判断题：布尔值
          if (correctAnswer === undefined || correctAnswer === null) {
            throw new Error(`题目 ${originalIndex} 缺少正确答案`);
          }
          correctAnswer = correctAnswer === true || correctAnswer === 'true';
        }

        const questionData = {
          type: q.type,
          content: q.content.trim(),
          options,
          correct_answer: correctAnswer,
          explanation: (q.explanation || '').trim(),
        };

        // 处理标签ID
        if (q.tag_ids && Array.isArray(q.tag_ids) && q.tag_ids.length > 0) {
          questionData.tag_ids = q.tag_ids;
        }

        return questionData;
      });

      await questionService.batchCreateQuestion({ questions });
      message.success(`成功创建 ${questions.length} 个题目`);
      setBatchCreateModalVisible(false);
      setCurrentQuestionIndex(0);
      batchCreateForm.resetFields();
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error(error.message || '批量创建失败');
    }
  };

  const getQuestionTypeName = (type) => {
    const typeMap = {
      1: '单选题',
      2: '多选题',
      3: '判断题',
    };
    return typeMap[type] || '未知';
  };

  const getQuestionTypeColor = (type) => {
    const colorMap = {
      1: 'blue',
      2: 'green',
      3: 'orange',
    };
    return colorMap[type] || 'default';
  };

  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    try {
      return dayjs(dateTimeStr).format('YYYY-MM-DD HH:mm:ss');
    } catch (error) {
      return dateTimeStr;
    }
  };

  const formatCorrectAnswer = (correctAnswer, type, options = []) => {
    if (type === 1 || type === 2) {
      // 单选题和多选题：统一使用数组格式处理
      let answerArray = correctAnswer;
      
      // 处理字符串格式的数组（如 "[\"F\", \"A\", \"B\"]"）
      if (typeof correctAnswer === 'string') {
        const trimmed = correctAnswer.trim();
        if (trimmed.startsWith('[')) {
          try {
            answerArray = JSON.parse(correctAnswer);
            // 如果解析后是数组，但数组元素是字符串格式的 JSON，需要再次解析
            if (Array.isArray(answerArray) && answerArray.length === 1 && typeof answerArray[0] === 'string' && answerArray[0].trim().startsWith('[')) {
              try {
                answerArray = JSON.parse(answerArray[0]);
              } catch (e) {
                // 二次解析失败，使用第一次解析的结果
              }
            }
          } catch (e) {
            answerArray = [correctAnswer];
          }
        } else {
          // 单选题：如果不是数组格式，转换为数组
          answerArray = [correctAnswer];
        }
      } else if (!Array.isArray(answerArray)) {
        // 如果不是数组，转换为数组
        answerArray = [answerArray];
      }
      
      if (Array.isArray(answerArray)) {
        // 创建一个映射，记录每个 value 对应的所有选项索引（按顺序）
        const valueToIndicesMap = new Map();
        options.forEach((opt, index) => {
          const optValue = String(opt.value || '').trim();
          if (!valueToIndicesMap.has(optValue)) {
            valueToIndicesMap.set(optValue, []);
          }
          valueToIndicesMap.get(optValue).push(index);
        });
        
        // 用于跟踪每个 value 已使用的索引（按顺序使用）
        const usedIndicesMap = new Map();
        valueToIndicesMap.forEach((indices, value) => {
          usedIndicesMap.set(value, 0);
        });
        
        const labels = answerArray.map(ans => {
          const ansStr = String(ans).trim();
          
          // 先尝试匹配 label（label 是唯一的，可以直接匹配）
          const labelMatch = options.find(opt => String(opt.label || '').trim() === ansStr);
          if (labelMatch) {
            return labelMatch.label;
          }
          
          // 再尝试匹配 value（如果多个选项的 value 相同，需要按顺序匹配）
          if (valueToIndicesMap.has(ansStr)) {
            const indices = valueToIndicesMap.get(ansStr);
            const usedIndex = usedIndicesMap.get(ansStr);
            
            // 如果还有未使用的索引，使用下一个索引（按顺序）
            if (usedIndex < indices.length) {
              const optionIndex = indices[usedIndex];
              usedIndicesMap.set(ansStr, usedIndex + 1);
              return options[optionIndex].label;
            } else {
              // 如果所有索引都用完了，使用最后一个索引（兜底）
              const optionIndex = indices[indices.length - 1];
              return options[optionIndex].label;
            }
          }
          
          // 如果都找不到，返回原值
          return ansStr;
        }).sort((a, b) => {
          // 按字母顺序排序（A、B、C、D...）
          const aLabel = String(a).toUpperCase();
          const bLabel = String(b).toUpperCase();
          return aLabel.localeCompare(bLabel);
        });
        
        // 单选题只返回第一个答案的标签，多选题返回所有答案的标签（用顿号分隔）
        if (type === 1) {
          return labels[0] || String(correctAnswer);
        }
        return labels.join('、');
      }
      return String(correctAnswer);
    } else if (type === 3) {
      // 判断题：布尔值转换为文字
      return correctAnswer === true || correctAnswer === 'true' ? '正确' : '错误';
    }
    return String(correctAnswer);
  };

  const columns = [
    {
      title: '题目类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type) => (
        <Tag color={getQuestionTypeColor(type)}>
          {getQuestionTypeName(type)}
        </Tag>
      ),
    },
    {
      title: '题目内容',
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
    },
    {
      title: '标签',
      key: 'tags',
      width: 200,
      render: (_, record) => {
        if (record.tagNames && record.tagNames.length > 0) {
          return (
            <Space size={[0, 8]} wrap>
              {record.tagNames.map((name, index) => (
                <Tag key={index} color="blue">{name}</Tag>
              ))}
            </Space>
          );
        } else if (record.tagIds && record.tagIds.length > 0) {
          // 如果只有ID没有名称，尝试从标签列表中查找
          const tagNames = record.tagIds.map(tagId => {
            const tag = tags.find(t => t.id === tagId);
            return tag ? tag.name : tagId;
          });
          return (
            <Space size={[0, 8]} wrap>
              {tagNames.map((name, index) => (
                <Tag key={index} color="blue">{name}</Tag>
              ))}
            </Space>
          );
        }
        return <span style={{ color: '#999' }}>无标签</span>;
      },
    },
    {
      title: '正确答案',
      key: 'correctAnswer',
      width: 150,
      render: (_, record) => formatCorrectAnswer(record.correctAnswer, record.type, record.options),
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
      render: (value) => formatDateTime(value),
    },
    {
      title: '操作',
      key: 'action',
      width: 250,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small" wrap style={{ flexWrap: 'wrap' }}>
          <Button 
            type="link" 
            icon={<EyeOutlined />} 
            onClick={() => handleViewDetail(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            查看
          </Button>
          <Button 
            type="link" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            size="small"
            style={{ padding: '0 4px' }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个题目吗？"
            description="删除后无法恢复，请谨慎操作"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button 
              type="link" 
              danger 
              icon={<DeleteOutlined />}
              size="small"
              style={{ padding: '0 4px' }}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Fragment>
      <Card className="admin-questions-card">
        <div className="page-header">
          <h2>题库管理</h2>
          <Space>
            <Button 
              icon={<TagOutlined />} 
              onClick={() => {
                setTagModalVisible(true);
                setTagSearchText('');
                loadTags('');
              }}
            >
              标签管理
            </Button>
            <Button 
              type="primary"
              icon={<PlusOutlined />} 
              onClick={handleAdd}
            >
            添加题目
          </Button>
            <Button 
              onClick={() => {
                setBatchCreateModalVisible(true);
                setCurrentQuestionIndex(0);
                batchCreateForm.resetFields();
                batchCreateForm.setFieldsValue({
                  questions: [
                    {
                      type: 1,
                      content: '',
                      options: [
                        { label: 'A', value: '' },
                        { label: 'B', value: '' },
                        { label: 'C', value: '' },
                        { label: 'D', value: '' },
                      ],
                      correct_answer: '',
                      explanation: '',
                      tag_ids: [],
                    },
                  ],
                });
              }}
            >
              批量创建题目
            </Button>
          </Space>
        </div>

        <div className="filter-section" style={{ marginBottom: 16 }}>
          <Space wrap>
          <Space>
              <span style={{ fontWeight: 500 }}>题型筛选：</span>
            <Select
              placeholder="全部题型"
              allowClear
              style={{ width: 150 }}
              value={selectedType}
              onChange={handleTypeFilter}
            >
              <Option value={1}>单选题</Option>
              <Option value={2}>多选题</Option>
              <Option value={3}>判断题</Option>
            </Select>
            </Space>
            <Space>
              <span style={{ fontWeight: 500 }}>标签筛选：</span>
              <Select
                mode="multiple"
                placeholder="请选择标签（可多选）"
                allowClear
                showSearch
                style={{ width: 300 }}
                value={selectedTags}
                onChange={handleTagFilter}
                loading={tagLoading}
                filterOption={(input, option) =>
                  (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
                }
                maxTagCount="responsive"
              >
                {tags.map(tag => (
                  <Option key={tag.id} value={tag.id}>
                    {tag.name}
                  </Option>
                ))}
              </Select>
            </Space>
            {(selectedType || (selectedTags && selectedTags.length > 0)) && (
              <Button
                size="small"
                onClick={handleClearFilters}
                style={{ marginLeft: 8 }}
              >
                清除筛选
              </Button>
            )}
            {(selectedType || (selectedTags && selectedTags.length > 0)) && (
              <Space size={[0, 8]} wrap>
                {selectedType && (
                  <Tag
                    closable
                    onClose={() => handleTypeFilter(null)}
                    color="blue"
                  >
                    题型: {selectedType === 1 ? '单选题' : selectedType === 2 ? '多选题' : '判断题'}
                  </Tag>
                )}
                {selectedTags && selectedTags.length > 0 && selectedTags.map(tagId => {
                  const tag = tags.find(t => t.id === tagId);
                  return tag ? (
                    <Tag
                      key={tagId}
                      closable
                      onClose={() => {
                        const newTags = selectedTags.filter(id => id !== tagId);
                        handleTagFilter(newTags);
                      }}
                      color="green"
                    >
                      标签: {tag.name}
                    </Tag>
                  ) : null;
                })}
              </Space>
            )}
          </Space>
        </div>

        <div style={{ marginBottom: 16 }}>
          {selectedRowKeys.length > 0 && (
            <Space>
              <span>已选择 {selectedRowKeys.length} 项</span>
              <Button
                onClick={() => {
                  setBatchTagModalVisible(true);
                }}
              >
                批量设置标签
              </Button>
              <Button onClick={() => setSelectedRowKeys([])}>
                取消选择
              </Button>
            </Space>
          )}
        </div>

        <Table
          columns={columns}
          dataSource={questions}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          onChange={(newPagination) => {
            setPagination(newPagination);
            loadQuestions(newPagination.current, newPagination.pageSize);
          }}
        />
      </Card>

      {/* 创建/编辑题目弹窗 */}
      <Modal
        title={editingQuestion ? '编辑题目' : '添加题目'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
          setOriginalCorrectAnswerFormat(null); // 重置原始格式
        }}
        onOk={() => form.submit()}
        okText="确定"
        cancelText="取消"
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="题目类型"
            name="type"
            rules={[{ required: true, message: '请选择题目类型' }]}
          >
            <Select onChange={(value) => {
              if (value === 3) {
                // 判断题：固定选项
                form.setFieldsValue({
                  options: [
                    { label: '正确', value: true },
                    { label: '错误', value: false },
                  ],
                  correct_answer: false,
                });
              } else {
                // 单选题和多选题：动态选项
                const currentOptions = form.getFieldValue('options') || [];
                if (currentOptions.length === 0 || currentOptions[0].label === '正确') {
                  form.setFieldsValue({
                    options: [
                      { label: 'A', value: '' },
                      { label: 'B', value: '' },
                      { label: 'C', value: '' },
                      { label: 'D', value: '' },
                    ],
                    correct_answer: [], // 单选题也使用数组格式
                  });
                }
              }
            }}>
              <Option value={1}>单选题</Option>
              <Option value={2}>多选题</Option>
              <Option value={3}>判断题</Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="题目内容"
            name="content"
            rules={[
              { required: true, message: '请输入题目内容' },
              { max: 1000, message: '题目内容不能超过1000个字符' },
            ]}
          >
            <TextArea 
              placeholder="请输入题目内容" 
              rows={4}
              showCount
              maxLength={1000}
            />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.type !== currentValues.type
            }
          >
            {({ getFieldValue }) => {
              const questionType = getFieldValue('type');
              
              if (questionType === 3) {
                // 判断题
                return (
                  <Form.Item
                    label="正确答案"
                    name="correct_answer"
                    rules={[{ required: true, message: '请选择正确答案' }]}
                  >
                    <Radio.Group>
                      <Radio value={true}>正确</Radio>
                      <Radio value={false}>错误</Radio>
                    </Radio.Group>
                  </Form.Item>
                );
              }

              // 单选题和多选题：选项列表
              return (
                <>
                  <Form.List name="options">
                    {(fields, { add, remove }) => (
                      <>
                        {fields.map((field, index) => (
                          <Form.Item
                            key={field.key}
                            label={index === 0 ? '选项' : ''}
                            required={false}
                          >
                            <Space style={{ width: '100%' }} align="baseline">
                              <Form.Item
                                noStyle
                                name={[field.name, 'label']}
                                rules={[{ required: true, message: '请输入选项标签' }]}
                              >
                                <Input 
                                  placeholder="标签（如A、B、C）" 
                                  style={{ width: 100 }}
                                  disabled={questionType === 3}
                                />
                              </Form.Item>
                              <Form.Item
                                noStyle
                                name={[field.name, 'value']}
                                rules={[{ required: true, message: '请输入选项内容' }]}
                              >
                                <Input 
                                  placeholder="选项内容" 
                                  style={{ flex: 1 }}
                                />
                              </Form.Item>
                              {fields.length > 2 && questionType !== 3 && (
                                <Button
                                  type="link"
                                  danger
                                  onClick={() => remove(field.name)}
                                >
                                  删除
                                </Button>
                              )}
                            </Space>
                          </Form.Item>
                        ))}
                        {questionType !== 3 && fields.length < 7 && (
                          <Form.Item>
                            <Button
                              type="dashed"
                              onClick={() => {
                                const newLabel = String.fromCharCode(65 + fields.length);
                                add({ label: newLabel, value: '' });
                              }}
                              block
                              icon={<PlusOutlined />}
                            >
                              添加选项
                            </Button>
                          </Form.Item>
                        )}
                      </>
                    )}
                  </Form.List>

                  <Form.Item
                    noStyle
                    shouldUpdate={(prevValues, currentValues) => {
                      // 监听 options 字段的变化
                      const prevOptions = prevValues.options || [];
                      const currentOptions = currentValues.options || [];
                      return prevOptions.length !== currentOptions.length ||
                        prevOptions.some((opt, index) => 
                          opt?.label !== currentOptions[index]?.label
                        );
                    }}
                  >
                    {({ getFieldValue }) => {
                      const options = getFieldValue('options') || [];
                      return (
                  <Form.Item
                    label="正确答案"
                    name="correct_answer"
                    rules={[{ required: true, message: '请选择正确答案' }]}
                  >
                    {questionType === 1 ? (
                      // 单选题：使用 Checkbox.Group 但限制只能选一个
                      <Checkbox.Group
                        onChange={(checkedValues) => {
                          // 限制只能选一个
                          if (checkedValues.length > 1) {
                            // 只保留最后一个选中的
                            const lastValue = checkedValues[checkedValues.length - 1];
                            form.setFieldsValue({ correct_answer: [lastValue] });
                          }
                        }}
                      >
                        {options.map((opt, index) => (
                          <Checkbox key={index} value={opt?.label || String.fromCharCode(65 + index)}>
                            {opt?.label || String.fromCharCode(65 + index)}
                          </Checkbox>
                        ))}
                      </Checkbox.Group>
                    ) : (
                      <Checkbox.Group>
                              {options.map((opt, index) => (
                                <Checkbox key={index} value={opt?.label || String.fromCharCode(65 + index)}>
                                  {opt?.label || String.fromCharCode(65 + index)}
                          </Checkbox>
                        ))}
                      </Checkbox.Group>
                    )}
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>

          <Form.Item
            label="答案解析"
            name="explanation"
            rules={[
              { max: 1000, message: '答案解析不能超过1000个字符' },
            ]}
          >
            <TextArea 
              placeholder="请输入答案解析（可选）" 
              rows={3}
              showCount
              maxLength={1000}
            />
          </Form.Item>

          <Form.Item
            label="标签"
            name="tag_ids"
            tooltip="选择标签用于对题目进行分类，便于筛选和组织题库"
          >
            <Select
              mode="multiple"
              placeholder="请选择标签（可选）"
              allowClear
              loading={tagLoading}
              filterOption={(input, option) =>
                (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
              }
            >
              {tags.map(tag => (
                <Option key={tag.id} value={tag.id}>
                  {tag.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 题目详情弹窗 */}
      <Modal
        title="题目详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setViewingQuestion(null);
        }}
        footer={null}
        width={700}
      >
        {viewingQuestion ? (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="题目类型">
              <Tag color={getQuestionTypeColor(viewingQuestion.type)}>
                {getQuestionTypeName(viewingQuestion.type)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="题目内容">
              {viewingQuestion.content}
            </Descriptions.Item>
            <Descriptions.Item label="选项">
              {viewingQuestion.options?.map((opt, index) => (
                <div key={index} style={{ marginBottom: 8 }}>
                  <strong>{opt.label}:</strong> {String(opt.value)}
                </div>
              ))}
            </Descriptions.Item>
            <Descriptions.Item label="正确答案">
              {formatCorrectAnswer(viewingQuestion.correctAnswer, viewingQuestion.type, viewingQuestion.options)}
            </Descriptions.Item>
            <Descriptions.Item label="答案解析">
              {viewingQuestion.explanation || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="标签">
              {viewingQuestion.tagNames && viewingQuestion.tagNames.length > 0 ? (
                <Space size={[0, 8]} wrap>
                  {viewingQuestion.tagNames.map((name, index) => (
                    <Tag key={index} color="blue">{name}</Tag>
                  ))}
                </Space>
              ) : (
                <span style={{ color: '#999' }}>无标签</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {formatDateTime(viewingQuestion.createTime)}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>

      {/* 标签管理弹窗 */}
      <Modal
        title="标签管理"
        open={tagModalVisible}
        onCancel={() => {
          setTagModalVisible(false);
          setTagSearchText('');
        }}
        footer={null}
        width={800}
      >
        <div style={{ marginBottom: 16 }}>
          <Space style={{ width: '100%', justifyContent: 'space-between' }}>
            <Input.Search
              placeholder="搜索标签名称"
              allowClear
              style={{ width: 300 }}
              onSearch={handleTagSearch}
              onChange={(e) => {
                if (!e.target.value) {
                  setTagSearchText('');
                  loadTags('');
                }
              }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                tagCreateForm.resetFields();
                setTagCreateModalVisible(true);
              }}
            >
              创建标签
            </Button>
          </Space>
        </div>

        <Table
          columns={[
            {
              title: '标签名称',
              dataIndex: 'name',
              key: 'name',
            },
            {
              title: '操作',
              key: 'action',
              width: 200,
              render: (_, record) => (
                <Space>
                  <Button
                    type="link"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setEditingTag(record);
                      tagEditForm.setFieldsValue({
                        name: record.name,
                      });
                      setTagEditModalVisible(true);
                    }}
                  >
                    编辑
                  </Button>
                  <Popconfirm
                    title="确定要删除这个标签吗？"
                    onConfirm={() => handleDeleteTag(record.id)}
                    okText="确定"
                    cancelText="取消"
                  >
                    <Button type="link" danger icon={<DeleteOutlined />}>
                      删除
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
          dataSource={tags}
          rowKey="id"
          loading={tagLoading}
          pagination={false}
        />
      </Modal>

      {/* 创建标签弹窗 */}
      <Modal
        title="创建标签"
        open={tagCreateModalVisible}
        onCancel={() => {
          setTagCreateModalVisible(false);
          tagCreateForm.resetFields();
        }}
        onOk={() => tagCreateForm.submit()}
        okText="确定"
        cancelText="取消"
      >
        <Form
          form={tagCreateForm}
          layout="vertical"
          onFinish={handleTagCreateSubmit}
        >
          <Form.Item
            label="标签名称"
            name="name"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 100, message: '标签名称不能超过100个字符' },
            ]}
          >
            <Input placeholder="请输入标签名称" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑标签弹窗 */}
      <Modal
        title="编辑标签"
        open={tagEditModalVisible}
        onCancel={() => {
          setTagEditModalVisible(false);
          setEditingTag(null);
          tagEditForm.resetFields();
        }}
        onOk={() => tagEditForm.submit()}
        okText="确定"
        cancelText="取消"
      >
        <Form
          form={tagEditForm}
          layout="vertical"
          onFinish={handleTagEditSubmit}
        >
          <Form.Item
            label="标签名称"
            name="name"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 100, message: '标签名称不能超过100个字符' },
            ]}
          >
            <Input placeholder="请输入标签名称" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 批量设置标签弹窗 */}
      <Modal
        title="批量设置标签"
        open={batchTagModalVisible}
        onOk={() => batchTagForm.submit()}
        onCancel={() => {
          setBatchTagModalVisible(false);
          batchTagForm.resetFields();
        }}
        okText="确定"
        cancelText="取消"
      >
        <p>已选择 {selectedRowKeys.length} 个题目，请选择要设置的标签：</p>
        <Form form={batchTagForm} onFinish={handleBatchSetTags}>
          <Form.Item
            name="tag_ids"
            rules={[
              { required: true, message: '请至少选择一个标签' },
            ]}
          >
            <Select
              mode="multiple"
              placeholder="请选择标签"
              allowClear
              style={{ width: '100%' }}
              loading={tagLoading}
            >
              {tags.map(tag => (
                <Option key={tag.id} value={tag.id}>
                  {tag.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 批量创建题目弹窗 */}
      <Modal
        title="批量创建题目"
        open={batchCreateModalVisible}
        onCancel={() => {
          setBatchCreateModalVisible(false);
          setCurrentQuestionIndex(0);
          batchCreateForm.resetFields();
        }}
        footer={null}
        width={1200}
        style={{ top: 20 }}
      >
        <Form
          form={batchCreateForm}
          onFinish={handleBatchCreate}
          layout="vertical"
        >
          <Form.List name="questions">
            {(fields, { add, remove }) => {
              const totalQuestions = fields.length;
              
              // 确保索引不越界
              const safeIndex = totalQuestions > 0 ? Math.min(currentQuestionIndex, totalQuestions - 1) : 0;
              const currentField = fields[safeIndex];
              
              // 如果索引越界，在下次渲染时修正（使用 setTimeout 避免在渲染中更新状态）
              if (totalQuestions > 0 && currentQuestionIndex >= totalQuestions) {
                setTimeout(() => setCurrentQuestionIndex(totalQuestions - 1), 0);
              }
              
              // 检查当前题目是否已填写
              const isQuestionFilled = (index) => {
                if (index < 0 || index >= totalQuestions) return false;
                const question = batchCreateForm.getFieldValue(['questions', index]);
                return question && question.content && question.type;
              };

              const handlePrevQuestion = () => {
                if (currentQuestionIndex > 0) {
                  // 在切换前，确保当前题目的数据被保存
                  batchCreateForm.validateFields([['questions', currentQuestionIndex]]).catch(() => {});
                  setCurrentQuestionIndex(currentQuestionIndex - 1);
                }
              };

              const handleNextQuestion = () => {
                if (currentQuestionIndex < totalQuestions - 1) {
                  // 在切换前，确保当前题目的数据被保存
                  batchCreateForm.validateFields([['questions', currentQuestionIndex]]).catch(() => {});
                  setCurrentQuestionIndex(currentQuestionIndex + 1);
                } else {
                  // 添加新题目
                  add({
                    type: 1,
                    content: '',
                    options: [
                      { label: 'A', value: '' },
                      { label: 'B', value: '' },
                      { label: 'C', value: '' },
                      { label: 'D', value: '' },
                    ],
                    correct_answer: '',
                    explanation: '',
                    tag_ids: [],
                  });
                  setCurrentQuestionIndex(totalQuestions);
                }
              };

              const handleQuestionNavClick = (index) => {
                // 在切换前，确保当前题目的数据被保存
                if (index !== currentQuestionIndex) {
                  batchCreateForm.validateFields([['questions', currentQuestionIndex]]).catch(() => {});
                }
                setCurrentQuestionIndex(index);
              };

              return (
                <div style={{ display: 'flex', gap: 24 }}>
                  {/* 左侧：题目导航 */}
                  <div style={{ width: 280, flexShrink: 0 }}>
                    <div style={{ 
                      background: '#fff', 
                      border: '1px solid #e8e8e8', 
                      borderRadius: 8, 
                      padding: 16,
                      marginBottom: 16
                    }}>
                      <div style={{ marginBottom: 12, fontSize: 16, fontWeight: 600 }}>
                        题目导航
                      </div>
                      <div style={{ marginBottom: 12 }}>
                        <Tag color="blue">已创建: {totalQuestions}</Tag>
                      </div>
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(5, 1fr)', 
                        gap: 8 
                      }}>
                        {fields.map((field, index) => {
                          const filled = isQuestionFilled(index);
                          return (
                            <div
                              key={field.key}
                              onClick={() => handleQuestionNavClick(index)}
                              style={{
                                width: 42,
                                height: 42,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: `2px solid ${index === currentQuestionIndex ? '#1890ff' : filled ? '#52c41a' : '#d9d9d9'}`,
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontSize: 14,
                                fontWeight: index === currentQuestionIndex ? 600 : 500,
                                color: index === currentQuestionIndex ? '#1890ff' : filled ? '#52c41a' : '#595959',
                                background: index === currentQuestionIndex ? '#e6f7ff' : filled ? '#f6ffed' : '#fff',
                                transition: 'all 0.3s ease',
                              }}
                              title={`题目 ${index + 1}`}
                            >
                              {index + 1}
    </div>
  );
                        })}
                        <div
                          onClick={() => {
                            add({
                              type: 1,
                              content: '',
                              options: [
                                { label: 'A', value: '' },
                                { label: 'B', value: '' },
                                { label: 'C', value: '' },
                                { label: 'D', value: '' },
                              ],
                              correct_answer: '',
                              explanation: '',
                              tag_ids: [],
                            });
                            setCurrentQuestionIndex(totalQuestions);
                          }}
                          style={{
                            width: 42,
                            height: 42,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '2px dashed #d9d9d9',
                            borderRadius: 8,
                            cursor: 'pointer',
                            fontSize: 20,
                            color: '#8c8c8c',
                            transition: 'all 0.3s ease',
                          }}
                          title="添加题目"
                        >
                          <PlusOutlined />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 右侧：题目表单 */}
                  <div style={{ flex: 1 }}>
                    {/* 渲染所有题目的字段，但只显示当前题目的表单 */}
                    {fields.map((field, index) => {
                      const isCurrent = index === currentQuestionIndex;
                      return (
                        <div key={field.key} style={{ display: isCurrent ? 'block' : 'none' }}>
                          {isCurrent && (
                            <>
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          marginBottom: 16 
                        }}>
                          <h3 style={{ margin: 0 }}>
                            题目 {currentQuestionIndex + 1} / {totalQuestions}
                          </h3>
                          {totalQuestions > 1 && (
                            <Button 
                              type="link" 
                              danger 
                              onClick={() => {
                                if (totalQuestions === 1) {
                                  message.warning('至少需要保留一道题目');
                                  return;
                                }
                                const removeIndex = currentQuestionIndex;
                                remove(currentField.name);
                                // 调整当前索引
                                if (removeIndex >= totalQuestions - 1) {
                                  setCurrentQuestionIndex(Math.max(0, totalQuestions - 2));
                                } else if (removeIndex < currentQuestionIndex) {
                                  // 如果删除的是前面的题目，索引不变
                                }
                              }}
                            >
                              删除此题
                            </Button>
                          )}
                        </div>

                        {/* 题目类型 */}
                        <Form.Item
                          label="题目类型"
                          name={[currentField.name, 'type']}
                          rules={[{ required: true, message: '请选择题目类型' }]}
                        >
                          <Select onChange={(value) => {
                            if (value === 3) {
                              batchCreateForm.setFieldsValue({
                                [`questions.${currentQuestionIndex}.options`]: [
                                  { label: '正确', value: true },
                                  { label: '错误', value: false },
                                ],
                                [`questions.${currentQuestionIndex}.correct_answer`]: false,
                              });
                            } else {
                              const currentOptions = batchCreateForm.getFieldValue([`questions`, currentQuestionIndex, 'options']) || [];
                              if (currentOptions.length === 0 || currentOptions[0]?.label === '正确') {
                                batchCreateForm.setFieldsValue({
                                  [`questions.${currentQuestionIndex}.options`]: [
                                    { label: 'A', value: '' },
                                    { label: 'B', value: '' },
                                    { label: 'C', value: '' },
                                    { label: 'D', value: '' },
                                  ],
                                  [`questions.${currentQuestionIndex}.correct_answer`]: undefined,
                                });
                              }
                            }
                          }}>
                            <Option value={1}>单选题</Option>
                            <Option value={2}>多选题</Option>
                            <Option value={3}>判断题</Option>
                          </Select>
                        </Form.Item>

                        {/* 题目内容 */}
                        <Form.Item
                          label="题目内容"
                          name={[currentField.name, 'content']}
                          rules={[
                            { required: true, message: '请输入题目内容' },
                            { max: 1000, message: '题目内容不能超过1000个字符' },
                          ]}
                        >
                          <TextArea 
                            placeholder="请输入题目内容" 
                            rows={4}
                            showCount
                            maxLength={1000}
                          />
                        </Form.Item>

                        {/* 选项和正确答案 - 复用添加题目的逻辑 */}
                        <Form.Item
                          noStyle
                          shouldUpdate={(prevValues, currentValues) => {
                            const prevType = prevValues.questions?.[currentQuestionIndex]?.type;
                            const currentType = currentValues.questions?.[currentQuestionIndex]?.type;
                            return prevType !== currentType;
                          }}
                        >
                          {() => {
                            const questionType = batchCreateForm.getFieldValue(['questions', currentQuestionIndex, 'type']);
                            
                            // 如果题目类型未定义，返回空内容
                            if (!questionType) {
                              return null;
                            }
                            
                            if (questionType === 3) {
                              return (
                                <Form.Item
                                  label="正确答案"
                                  name={[currentField.name, 'correct_answer']}
                                  rules={[{ required: true, message: '请选择正确答案' }]}
                                >
                                  <Radio.Group>
                                    <Radio value={true}>正确</Radio>
                                    <Radio value={false}>错误</Radio>
                                  </Radio.Group>
                                </Form.Item>
                              );
                            }

                            return (
                              <>
                                <Form.List name={[currentField.name, 'options']}>
                                  {(optionFields, { add: addOption, remove: removeOption }) => (
                                    <>
                                      {optionFields.map((optionField, optionIndex) => (
                                        <Form.Item
                                          key={optionField.key}
                                          label={optionIndex === 0 ? '选项' : ''}
                                          required={false}
                                        >
                                          <Space style={{ width: '100%' }} align="baseline">
                                            <Form.Item
                                              noStyle
                                              name={[optionField.name, 'label']}
                                              rules={[{ required: true, message: '请输入选项标签' }]}
                                            >
                                              <Input 
                                                placeholder="标签（如A、B、C）" 
                                                style={{ width: 100 }}
                                              />
                                            </Form.Item>
                                            <Form.Item
                                              noStyle
                                              name={[optionField.name, 'value']}
                                              rules={[{ required: true, message: '请输入选项内容' }]}
                                            >
                                              <Input 
                                                placeholder="选项内容" 
                                                style={{ flex: 1 }}
                                              />
                                            </Form.Item>
                                            {optionFields.length > 2 && (
                                              <Button
                                                type="link"
                                                danger
                                                onClick={() => removeOption(optionField.name)}
                                              >
                                                删除
                                              </Button>
                                            )}
                                          </Space>
                                        </Form.Item>
                                      ))}
                                      {optionFields.length < 7 && (
                                        <Form.Item>
                                          <Button
                                            type="dashed"
                                            onClick={() => {
                                              const newLabel = String.fromCharCode(65 + optionFields.length);
                                              addOption({ label: newLabel, value: '' });
                                            }}
                                            block
                                            icon={<PlusOutlined />}
                                          >
                                            添加选项
                                          </Button>
                                        </Form.Item>
                                      )}
                                    </>
                                  )}
                                </Form.List>

                                <Form.Item
                                  noStyle
                                  shouldUpdate={(prevValues, currentValues) => {
                                    const prevOptions = prevValues.questions?.[currentQuestionIndex]?.options || [];
                                    const currentOptions = currentValues.questions?.[currentQuestionIndex]?.options || [];
                                    return prevOptions.length !== currentOptions.length ||
                                      prevOptions.some((opt, index) => 
                                        opt?.label !== currentOptions[index]?.label
                                      );
                                  }}
                                >
                                  {() => {
                                    const options = batchCreateForm.getFieldValue(['questions', currentQuestionIndex, 'options']) || [];
                                    return (
                                      <Form.Item
                                        label="正确答案"
                                        name={[currentField.name, 'correct_answer']}
                                        rules={[{ required: true, message: '请选择正确答案' }]}
                                      >
                                        {questionType === 1 ? (
                                          // 单选题：使用 Checkbox.Group 但限制只能选一个
                                          <Checkbox.Group
                                            onChange={(checkedValues) => {
                                              // 限制只能选一个
                                              if (checkedValues.length > 1) {
                                                // 只保留最后一个选中的
                                                const lastValue = checkedValues[checkedValues.length - 1];
                                                batchCreateForm.setFieldsValue({
                                                  [`questions.${currentQuestionIndex}.correct_answer`]: [lastValue]
                                                });
                                              }
                                            }}
                                          >
                                            {options.map((opt, index) => (
                                              <Checkbox key={index} value={opt?.label || String.fromCharCode(65 + index)}>
                                                {opt?.label || String.fromCharCode(65 + index)}
                                              </Checkbox>
                                            ))}
                                          </Checkbox.Group>
                                        ) : (
                                          <Checkbox.Group>
                                            {options.map((opt, index) => (
                                              <Checkbox key={index} value={opt?.label || String.fromCharCode(65 + index)}>
                                                {opt?.label || String.fromCharCode(65 + index)}
                                              </Checkbox>
                                            ))}
                                          </Checkbox.Group>
                                        )}
                                      </Form.Item>
                                    );
                                  }}
                                </Form.Item>
                              </>
                            );
                          }}
                        </Form.Item>

                        {/* 答案解析 */}
                        <Form.Item
                          label="答案解析"
                          name={[currentField.name, 'explanation']}
                          rules={[
                            { max: 1000, message: '答案解析不能超过1000个字符' },
                          ]}
                        >
                          <TextArea 
                            placeholder="请输入答案解析（可选）" 
                            rows={3}
                            showCount
                            maxLength={1000}
                          />
                        </Form.Item>

                        {/* 标签 */}
                        <Form.Item
                          label="标签"
                          name={[currentField.name, 'tag_ids']}
                          tooltip="选择标签用于对题目进行分类，便于筛选和组织题库"
                        >
                          <Select
                            mode="multiple"
                            placeholder="请选择标签（可选）"
                            allowClear
                            loading={tagLoading}
                            filterOption={(input, option) =>
                              (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
                            }
                          >
                            {tags.map(tag => (
                              <Option key={tag.id} value={tag.id}>
                                {tag.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                            </>
                          )}
                        </div>
                      );
                    })}

                    {/* 底部导航按钮 - 放在循环外面，确保始终显示 */}
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      marginTop: 24,
                      paddingTop: 16,
                      borderTop: '1px solid #e8e8e8'
                    }}>
                      <Button
                        icon={<LeftOutlined />}
                        disabled={currentQuestionIndex === 0}
                        onClick={handlePrevQuestion}
                      >
                        上一题
                      </Button>
                      <span style={{ color: '#8c8c8c' }}>
                        {currentQuestionIndex + 1} / {totalQuestions}
                      </span>
                      <Button
                        type="primary"
                        icon={currentQuestionIndex === totalQuestions - 1 ? <PlusOutlined /> : <RightOutlined />}
                        onClick={handleNextQuestion}
                      >
                        {currentQuestionIndex === totalQuestions - 1 ? '添加题目' : '下一题'}
                      </Button>
                    </div>

                    {/* 提交按钮 */}
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'flex-end', 
                      gap: 8,
                      marginTop: 16
                    }}>
                      <Button
                        onClick={() => {
                          setBatchCreateModalVisible(false);
                          setCurrentQuestionIndex(0);
                          batchCreateForm.resetFields();
                        }}
                      >
                        取消
                      </Button>
                      <Button
                        type="primary"
                        onClick={async () => {
                          try {
                            // 在提交前，确保所有题目的数据都被保存到表单中
                            // 遍历所有题目，触发字段更新
                            for (let i = 0; i < totalQuestions; i++) {
                              const questionData = batchCreateForm.getFieldValue(['questions', i]);
                              // 如果数据存在，重新设置一次以确保保存
                              if (questionData) {
                                batchCreateForm.setFieldsValue({
                                  [`questions.${i}`]: questionData
                                });
                              }
                            }
                            
                            // 先验证所有字段，确保所有题目的数据都被正确获取
                            await batchCreateForm.validateFields();
                            // 然后提交
                            batchCreateForm.submit();
                          } catch (error) {
                            if (error.errorFields) {
                              // 表单验证错误，显示第一个错误
                              const firstError = error.errorFields[0];
                              message.error(firstError.errors[0] || '请检查表单数据');
                            }
                          }
                        }}
                      >
                        批量创建 ({totalQuestions} 道题目)
                      </Button>
                    </div>
                  </div>
                </div>
              );
            }}
          </Form.List>
        </Form>
      </Modal>
    </Fragment>
  );
}

export default Questions;

