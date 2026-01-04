import { useState, useEffect } from 'react';
import { Card, Form, Input, Button, message, Space } from 'antd';

import './index.less';

function Settings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = () => {
    const savedSettings = localStorage.getItem('admin_settings');
    if (savedSettings) {
      try {
        const settings = JSON.parse(savedSettings);
        form.setFieldsValue(settings);
      } catch (error) {
        console.error('加载设置失败', error);
      }
    } else {
      form.setFieldsValue({
        maxUsers: 100,
      });
    }
  };

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      localStorage.setItem('admin_settings', JSON.stringify(values));
      message.success('设置保存成功');
    } catch (error) {
      message.error('设置保存失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-settings">
      <div className="page-header">
        <h2>企业设置</h2>
      </div>

      <Card title="用户上限配置">
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          style={{ maxWidth: 600 }}
        >
          <Form.Item
            name="maxUsers"
            label="企业用户上限"
            rules={[
              { required: true, message: '请输入用户上限' },
              { type: 'number', min: 1, message: '用户上限必须大于0' },
            ]}
          >
            <Input 
              type="number" 
              placeholder="请输入企业用户上限"
              addonAfter="人"
            />
          </Form.Item>

          <Form.Item
            help="企业管理员不能添加超过此上限的用户数量"
          >
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                保存设置
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}

export default Settings;

