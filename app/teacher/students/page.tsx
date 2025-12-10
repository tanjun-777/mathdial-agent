'use client';

import { useEffect, useState } from 'react';
import { App, Table, Select, Tag, Button, Modal, Form, Input, Space, Tabs, Popconfirm } from 'antd';
import { PlusOutlined, UserAddOutlined, UsergroupAddOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { UserProfile } from '@/lib/supabase';

const { TextArea } = Input;

export default function StudentsPage() {
  const { message } = App.useApp();
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [batchText, setBatchText] = useState('');
  const [batchMode, setBatchMode] = useState('socratic');
  const [editingStudent, setEditingStudent] = useState<UserProfile | null>(null);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/students');
      const data = await response.json();
      setStudents(data.students || []);
    } catch (error) {
      message.error('获取学生列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleModeChange = async (studentId: string, mode: string) => {
    try {
      const response = await fetch('/api/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          dialogueMode: mode
        })
      });

      const data = await response.json();
      
      if (data.success) {
        message.success('对话模式已更新');
        fetchStudents();
      } else {
        message.error(data.error || '更新失败');
      }
    } catch (error) {
      message.error('更新失败');
    }
  };

  // 单个添加
  const handleSingleAdd = async (values: any) => {
    setAddLoading(true);
    try {
      const response = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          students: [{
            username: values.username,
            name: values.name,
            password: values.password,
            dialogue_mode: values.dialogue_mode || 'socratic'
          }]
        })
      });

      const data = await response.json();
      
      if (data.success) {
        message.success('添加成功');
        setAddModal(false);
        form.resetFields();
        fetchStudents();
      } else {
        message.error(data.error || '添加失败');
      }
    } catch (error) {
      message.error('添加失败');
    } finally {
      setAddLoading(false);
    }
  };

  // 批量添加
  const handleBatchAdd = async () => {
    if (!batchText.trim()) {
      message.warning('请输入学生信息');
      return;
    }

    setAddLoading(true);
    try {
      // 解析批量文本
      const lines = batchText.trim().split('\n');
      const students = [];

      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 3) {
          students.push({
            username: parts[0],
            name: parts[1],
            password: parts[2],
            dialogue_mode: batchMode  // 使用批量设置的对话模式
          });
        }
      }

      if (students.length === 0) {
        message.error('未能解析到有效的学生信息');
        return;
      }

      const response = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students })
      });

      const data = await response.json();
      
      if (data.success) {
        message.success(`成功添加 ${data.count} 个学生`);
        setAddModal(false);
        setBatchText('');
        setBatchMode('socratic');
        fetchStudents();
      } else {
        message.error(data.error || '添加失败');
      }
    } catch (error) {
      message.error('添加失败');
    } finally {
      setAddLoading(false);
    }
  };

  // 编辑学生
  const handleEdit = (record: UserProfile) => {
    setEditingStudent(record);
    editForm.setFieldsValue({
      username: record.username,
      name: record.name,
      dialogue_mode: record.dialogue_mode
    });
    setEditModal(true);
  };

  const handleEditSubmit = async (values: any) => {
    if (!editingStudent) return;

    setEditLoading(true);
    try {
      const response = await fetch(`/api/students/${editingStudent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: values.username,
          name: values.name,
          password: values.password,  // 如果输入了新密码则更新
          dialogue_mode: values.dialogue_mode
        })
      });

      const data = await response.json();
      
      if (data.success) {
        message.success('更新成功');
        setEditModal(false);
        editForm.resetFields();
        setEditingStudent(null);
        fetchStudents();
      } else {
        message.error(data.error || '更新失败');
      }
    } catch (error) {
      message.error('更新失败');
    } finally {
      setEditLoading(false);
    }
  };

  // 删除学生
  const handleDelete = async (studentId: string) => {
    try {
      const response = await fetch(`/api/students/${studentId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      
      if (data.success) {
        message.success('删除成功');
        fetchStudents();
      } else {
        message.error(data.error || '删除失败');
      }
    } catch (error) {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '学号',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '对话模式',
      key: 'dialogue_mode',
      render: (_: any, record: UserProfile) => (
        <Select
          value={record.dialogue_mode}
          onChange={(value) => handleModeChange(record.id, value)}
          style={{ width: 150 }}
        >
          <Select.Option value="socratic">
            🔹 苏格拉底模式
          </Select.Option>
          <Select.Option value="explanation">
            💡 讲解模式
          </Select.Option>
        </Select>
      )
    },
    {
      title: '状态',
      key: 'status',
      render: () => <Tag color="success">活跃</Tag>
    },
    {
      title: '加入时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text: string) => new Date(text).toLocaleDateString('zh-CN')
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: UserProfile) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除学生？"
            description="删除后将无法恢复，该学生的所有对话记录也将被删除"
            onConfirm={() => handleDelete(record.id)}
            okText="确认"
            cancelText="取消"
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const tabItems = [
    {
      key: 'single',
      label: (
        <span>
          <UserAddOutlined /> 单个添加
        </span>
      ),
      children: (
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSingleAdd}
        >
          <Form.Item
            label="学号"
            name="username"
            rules={[{ required: true, message: '请输入学号' }]}
          >
            <Input placeholder="例如: 2024001" />
          </Form.Item>

          <Form.Item
            label="姓名"
            name="name"
            rules={[{ required: true, message: '请输入姓名' }]}
          >
            <Input placeholder="例如: 张三" />
          </Form.Item>

          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password placeholder="初始密码" />
          </Form.Item>

          <Form.Item
            label="对话模式"
            name="dialogue_mode"
            initialValue="socratic"
          >
            <Select>
              <Select.Option value="socratic">苏格拉底模式</Select.Option>
              <Select.Option value="explanation">讲解模式</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={addLoading} block>
              添加学生
            </Button>
          </Form.Item>
        </Form>
      )
    },
    {
      key: 'batch',
      label: (
        <span>
          <UsergroupAddOutlined /> 批量添加
        </span>
      ),
      children: (
        <div>
          <div style={{ marginBottom: 12, color: '#999', fontSize: 12 }}>
            格式：每行一个学生，格式为 "学号 姓名 密码"（用空格分隔）<br />
            示例：<br />
            2024001 张三 pass123<br />
            2024002 李四 pass456
          </div>
          
          <Form.Item label="统一对话模式">
            <Select
              value={batchMode}
              onChange={(value) => setBatchMode(value)}
              style={{ width: '100%' }}
            >
              <Select.Option value="socratic">苏格拉底模式</Select.Option>
              <Select.Option value="explanation">讲解模式</Select.Option>
            </Select>
          </Form.Item>

          <TextArea
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder="请按格式输入学生信息，每行一个"
            rows={8}
            style={{ marginBottom: 16 }}
          />
          <Button
            type="primary"
            onClick={handleBatchAdd}
            loading={addLoading}
            block
          >
            批量添加
          </Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0 }}>学生管理</h2>
          <p style={{ color: '#999', margin: '8px 0 0' }}>
            为每个学生配置默认对话模式，学生将强制使用教师配置的模式
          </p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setAddModal(true)}
        >
          添加学生
        </Button>
      </div>

      <Table
        dataSource={students}
        columns={columns}
        loading={loading}
        rowKey="id"
      />

      <Modal
        title="添加学生"
        open={addModal}
        onCancel={() => {
          setAddModal(false);
          form.resetFields();
          setBatchText('');
          setBatchMode('socratic');
        }}
        footer={null}
        width={600}
      >
        <Tabs items={tabItems} />
      </Modal>

      <Modal
        title="编辑学生信息"
        open={editModal}
        onCancel={() => {
          setEditModal(false);
          editForm.resetFields();
          setEditingStudent(null);
        }}
        footer={null}
        width={500}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleEditSubmit}
        >
          <Form.Item
            label="学号"
            name="username"
            rules={[{ required: true, message: '请输入学号' }]}
          >
            <Input placeholder="例如: 2024001" />
          </Form.Item>

          <Form.Item
            label="姓名"
            name="name"
            rules={[{ required: true, message: '请输入姓名' }]}
          >
            <Input placeholder="例如: 张三" />
          </Form.Item>

          <Form.Item
            label="新密码"
            name="password"
            extra="留空则不修改密码"
          >
            <Input.Password placeholder="留空则不修改" />
          </Form.Item>

          <Form.Item
            label="对话模式"
            name="dialogue_mode"
            rules={[{ required: true, message: '请选择对话模式' }]}
          >
            <Select>
              <Select.Option value="socratic">苏格拉底模式</Select.Option>
              <Select.Option value="explanation">讲解模式</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setEditModal(false)}>
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={editLoading}>
                保存
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
