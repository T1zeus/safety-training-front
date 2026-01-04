import { useState, useEffect } from 'react';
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
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';

import './index.less';
import { questionService } from '../../../services/question';

const { Option } = Select;
const { TextArea } = Input;

function Questions() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [viewingQuestion, setViewingQuestion] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [selectedType, setSelectedType] = useState(null);

  useEffect(() => {
    loadQuestions(pagination.current, pagination.pageSize);
  }, []);

  // 模拟数据 - 符合后端接口格式
  const getMockQuestions = () => {
    return [
      {
        id: '1',
        type: 1,
        content: '个人信息保护的基本原则是什么？',
        options: [
          { label: 'A', value: '合法、正当、必要' },
          { label: 'B', value: '公开、透明' },
          { label: 'C', value: '最小化原则' },
          { label: 'D', value: '以上都是' },
        ],
        correct_answer: 'D',
        explanation: '个人信息保护需要遵循合法、正当、必要、公开、透明和最小化原则。',
        created_at: '2024-01-01T00:00:00Z',
      },
      {
        id: '2',
        type: 2,
        content: '以下哪些属于网络安全威胁？',
        options: [
          { label: 'A', value: '钓鱼邮件' },
          { label: 'B', value: '恶意软件' },
          { label: 'C', value: '社交工程' },
          { label: 'D', value: '以上都是' },
        ],
        correct_answer: ['A', 'B', 'C'],
        explanation: '钓鱼邮件、恶意软件和社交工程都是常见的网络安全威胁。',
        created_at: '2024-01-02T00:00:00Z',
      },
      {
        id: '3',
        type: 3,
        content: '只要邮件显示的发件人是公司领导，就可以放心点击其中的链接。',
        options: [
          { label: '正确', value: true },
          { label: '错误', value: false },
        ],
        correct_answer: false,
        explanation: '发件人显示名称可以被伪造，攻击者常冒充领导发送钓鱼邮件。应核实实际发件地址。',
        created_at: '2024-01-03T00:00:00Z',
      },
    ];
  };

  const loadQuestions = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        sort: '-created_at',
      };
      
      if (selectedType) {
        params.type = selectedType;
      }

      const response = await questionService.getQuestionList(params);
      
      let responseData = [];
      let total = 0;
      
      if (Array.isArray(response.data)) {
        responseData = response.data;
        total = response.data.length;
      } else if (response.data && typeof response.data === 'object') {
        responseData = response.data.data || response.data.items || [];
        total = response.data.total || responseData.length || 0;
      }
      
      const questionsData = responseData.map(question => ({
        id: question.id,
        type: question.type,
        content: question.content,
        options: question.options || [],
        correctAnswer: question.correct_answer,
        explanation: question.explanation || '-',
        createTime: question.created_at || question.create_time || '-',
      }));

      if (questionsData.length === 0) {
        const mockQuestions = getMockQuestions();
        setQuestions(mockQuestions);
        setPagination(prev => ({ ...prev, total: mockQuestions.length }));
        message.info('后端无数据，已加载模拟题目数据。');
      } else {
        setQuestions(questionsData);
        setPagination({
          current: page,
          pageSize,
          total,
        });
      }
    } catch (error) {
      console.error('加载题目列表失败:', error);
      message.error(error.message || '加载题目列表失败');
      const mockQuestions = getMockQuestions();
      setQuestions(mockQuestions);
      setPagination(prev => ({ ...prev, total: mockQuestions.length }));
      message.info('API加载失败，已加载模拟题目数据。');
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
    });
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingQuestion(record);
    form.setFieldsValue({
      type: record.type,
      content: record.content,
      options: record.options || [],
      correct_answer: record.correctAnswer,
      explanation: record.explanation,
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

  const handleViewDetail = (record) => {
    setViewingQuestion(record);
    setDetailModalVisible(true);
  };

  const handleSubmit = async (values) => {
    try {
      // 处理选项格式
      const options = values.options.map((opt, index) => {
        if (values.type === 3) {
          // 判断题
          return {
            label: opt.label || (index === 0 ? '正确' : '错误'),
            value: opt.value !== undefined ? opt.value : (index === 0),
          };
        } else {
          // 单选题和多选题
          const label = opt.label || String.fromCharCode(65 + index);
          return {
            label,
            value: opt.value || '',
          };
        }
      });

      // 处理正确答案格式
      let correctAnswer = values.correct_answer;
      if (values.type === 1) {
        // 单选题：字符串
        correctAnswer = String(correctAnswer);
      } else if (values.type === 2) {
        // 多选题：数组
        correctAnswer = Array.isArray(correctAnswer) ? correctAnswer : [correctAnswer];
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
      
      if (editingQuestion) {
        await questionService.updateQuestion(editingQuestion.id, params);
        message.success('更新成功');
      } else {
        await questionService.createQuestion(params);
        message.success('创建成功');
      }
      
      setModalVisible(false);
      form.resetFields();
      loadQuestions(pagination.current, pagination.pageSize);
    } catch (error) {
      console.error('操作失败:', error);
      message.error(error.message || (editingQuestion ? '更新失败' : '创建失败'));
    }
  };

  const handleTypeFilter = (type) => {
    setSelectedType(type);
    setPagination(prev => ({ ...prev, current: 1 }));
    loadQuestions(1, pagination.pageSize);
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

  const formatCorrectAnswer = (correctAnswer, type) => {
    if (type === 1) {
      return String(correctAnswer);
    } else if (type === 2) {
      return Array.isArray(correctAnswer) ? correctAnswer.join('、') : String(correctAnswer);
    } else if (type === 3) {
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
      title: '正确答案',
      key: 'correctAnswer',
      width: 150,
      render: (_, record) => formatCorrectAnswer(record.correctAnswer, record.type),
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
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
    <div className="admin-questions">
      <Card>
        <div className="page-header">
          <h2>题库管理</h2>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            添加题目
          </Button>
        </div>

        <div className="filter-section" style={{ marginBottom: 16 }}>
          <Space>
            <span>题型筛选：</span>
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
        </div>

        <Table
          columns={columns}
          dataSource={questions}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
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
                    correct_answer: undefined,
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
                        {questionType !== 3 && fields.length < 6 && (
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
                    label="正确答案"
                    name="correct_answer"
                    rules={[{ required: true, message: '请选择正确答案' }]}
                  >
                    {questionType === 1 ? (
                      <Radio.Group>
                        {form.getFieldValue('options')?.map((opt, index) => (
                          <Radio key={index} value={opt.label || String.fromCharCode(65 + index)}>
                            {opt.label || String.fromCharCode(65 + index)}
                          </Radio>
                        ))}
                      </Radio.Group>
                    ) : (
                      <Checkbox.Group>
                        {form.getFieldValue('options')?.map((opt, index) => (
                          <Checkbox key={index} value={opt.label || String.fromCharCode(65 + index)}>
                            {opt.label || String.fromCharCode(65 + index)}
                          </Checkbox>
                        ))}
                      </Checkbox.Group>
                    )}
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
              {formatCorrectAnswer(viewingQuestion.correctAnswer, viewingQuestion.type)}
            </Descriptions.Item>
            <Descriptions.Item label="答案解析">
              {viewingQuestion.explanation || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {viewingQuestion.createTime}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>
    </div>
  );
}

export default Questions;

