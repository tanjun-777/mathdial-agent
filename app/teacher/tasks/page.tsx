'use client';

import { useEffect, useState } from 'react';
import { App, Table, Button, Modal, Input, Popconfirm, Alert } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Task } from '@/lib/supabase';
import VisualMathEditor from '@/components/VisualMathEditor';
import MathImageUpload from '@/components/MathImageUpload';
import 'katex/dist/katex.min.css';

export default function TasksPage() {
  const { message } = App.useApp();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadModal, setUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState('');
  const [problemText, setProblemText] = useState('');
  const [userId, setUserId] = useState('');

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      setUserId(userData.user.id);
      fetchTasks(userData.user.id);
    }
  };

  const fetchTasks = async (uid: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/tasks?userId=${uid}&role=teacher`);
      const data = await response.json();
      setTasks(data.tasks || []);
    } catch {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 处理拍照识别结果
  const handleImageRecognized = (latex: string) => {
    // 将识别结果自动填入题目文本
    setProblemText(prev => {
      if (prev.trim()) {
        return `${prev}\n\n${latex}`;
      }
      return latex;
    });
    message.success('识别结果已填入，可继续编辑');
  };

  const handleUpload = async () => {
    if (!title) {
      message.warning('请填写任务标题');
      return;
    }

    if (!problemText.trim()) {
      message.warning('请输入题目文本内容，以便AI能够理解和对话');
      return;
    }

    setUploading(true);
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title,
          problemText,
          teacherId: userId
        })
      });

      const data = await response.json();
      
      if (data.success) {
        message.success('任务发布成功');
        setUploadModal(false);
        setTitle('');
        setProblemText('');
        fetchTasks(userId);
      } else {
        message.error(data.error || '发布失败');
      }
    } catch {
      message.error('发布失败');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (taskId: number) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      
      if (data.success) {
        message.success(data.message);
        fetchTasks(userId);
      } else {
        message.error(data.error || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '任务标题',
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: '题目内容',
      dataIndex: 'problem_text',
      key: 'problem_text',
      render: (text: string) => (
        <div style={{ maxWidth: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {text || '无'}
        </div>
      )
    },
    {
      title: '发布时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text: string) => new Date(text).toLocaleString('zh-CN')
    },
    {
      title: '操作',
      key: 'action',
      render: (_text: unknown, record: Task) => (
        <Popconfirm
          title="确认删除任务？"
          description="删除后将无法恢复，所有关联对话记录也将被删除"
          onConfirm={() => handleDelete(record.id)}
          okText="确认"
          cancelText="取消"
        >
          <Button type="link" danger icon={<DeleteOutlined />}>
            删除
          </Button>
        </Popconfirm>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>任务管理</h2>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setUploadModal(true)}
        >
          发布任务
        </Button>
      </div>

      <Table
        dataSource={tasks}
        columns={columns}
        loading={loading}
        rowKey="id"
      />

      <Modal
        title="发布任务"
        open={uploadModal}
        onOk={handleUpload}
        onCancel={() => {
          setUploadModal(false);
          setTitle('');
          setProblemText('');
        }}
        confirmLoading={uploading}
        okText="发布"
        cancelText="取消"
        width={700}
      >
        <Alert
          message="重要提示"
          description="请输入题目文本内容，AI将根据此内容与学生进行对话和判断答案。支持LaTeX公式，用 $ 包裹。"
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>任务标题 <span style={{ color: 'red' }}>*</span></div>
          <Input
            placeholder="例如：三角函数综合应用"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={50}
            showCount
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>
              题目文本内容 <span style={{ color: 'red' }}>*</span>
              <span style={{ fontSize: 12, color: '#999', marginLeft: 8 }}>
                （可视化公式编辑器，实时预览）
              </span>
            </span>
            <MathImageUpload
              onRecognized={handleImageRecognized}
              buttonText="📸 拍照识别题目"
              buttonType="dashed"
            />
          </div>
          <VisualMathEditor
            value={problemText}
            onChange={setProblemText}
            placeholder="请输入完整的题目内容，包括题干、问题等。

示例：
已知函数 f(x) = sin(2x + π/3)
(1) 求函数的最小正周期
(2) 求函数在 [0, π] 上的单调递增区间

💡 快捷方式：
• 点击「插入公式」打开可视化编辑器（提供常用模板和实时预览）
• 点击「📸 拍照识别题目」快速识别试卷/作业上的题目"
            rows={10}
          />
        </div>
      </Modal>
    </div>
  );
}
