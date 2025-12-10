'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Card, Table, Tag, Button, Empty } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Conversation } from '@/lib/supabase';

interface TaskHistory {
  taskId: number;
  taskTitle: string;
  messageCount: number;
  lastMessageTime: string;
  dialogueMode: string;
}

export default function HistoryPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<TaskHistory[]>([]);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      setUserId(userData.user.id);
      fetchHistory(userData.user.id);
    }
  };

  const fetchHistory = async (studentId: string) => {
    setLoading(true);
    try {
      // 获取该学生的所有对话记录
      const response = await fetch(`/api/conversations?studentId=${studentId}`);
      const data = await response.json();
      
      if (data.conversations && data.conversations.length > 0) {
        // 按任务分组统计
        const taskMap = new Map<number, TaskHistory>();
        
        for (const conv of data.conversations) {
          const taskId = conv.task_id;
          
          if (!taskMap.has(taskId)) {
            // 获取任务标题
            const taskResponse = await fetch(`/api/tasks/${taskId}`);
            const taskData = await taskResponse.json();
            
            taskMap.set(taskId, {
              taskId,
              taskTitle: taskData.task?.title || '未知任务',
              messageCount: 0,
              lastMessageTime: conv.created_at,
              dialogueMode: conv.dialogue_mode
            });
          }
          
          const taskHistory = taskMap.get(taskId)!;
          taskHistory.messageCount++;
          
          // 更新最后消息时间（取最新的）
          if (new Date(conv.created_at) > new Date(taskHistory.lastMessageTime)) {
            taskHistory.lastMessageTime = conv.created_at;
          }
        }
        
        // 转换为数组并按最后消息时间排序
        const historyList = Array.from(taskMap.values()).sort(
          (a, b) => new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime()
        );
        
        setHistory(historyList);
      }
    } catch (error) {
      message.error('获取历史记录失败');
    } finally {
      setLoading(false);
    }
  };

  const viewTaskChat = (taskId: number) => {
    router.push(`/student/chat/${taskId}`);
  };

  const columns = [
    {
      title: '任务名称',
      dataIndex: 'taskTitle',
      key: 'taskTitle',
      render: (text: string) => <span style={{ fontWeight: 500 }}>{text}</span>
    },
    {
      title: '对话轮数',
      dataIndex: 'messageCount',
      key: 'messageCount',
      width: 120,
      align: 'center' as const,
      render: (count: number) => (
        <Tag color="blue">{count} 条消息</Tag>
      )
    },
    {
      title: '对话模式',
      dataIndex: 'dialogueMode',
      key: 'dialogueMode',
      width: 140,
      align: 'center' as const,
      render: (mode: string) => (
        <Tag color={mode === 'socratic' ? 'blue' : 'green'}>
          {mode === 'socratic' ? '🔹 苏格拉底' : '💡 讲解模式'}
        </Tag>
      )
    },
    {
      title: '最后更新',
      dataIndex: 'lastMessageTime',
      key: 'lastMessageTime',
      width: 180,
      render: (time: string) => new Date(time).toLocaleString('zh-CN')
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      align: 'center' as const,
      render: (_: any, record: TaskHistory) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => viewTaskChat(record.taskId)}
        >
          查看详情
        </Button>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2>历史记录</h2>
        <p style={{ color: '#999', marginTop: 8 }}>
          查看您的学习轨迹和对话历史
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}>加载中...</div>
      ) : history.length === 0 ? (
        <Card>
          <Empty 
            description="暂无历史记录" 
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          >
            <Button type="primary" onClick={() => router.push('/student/tasks')}>
              去做任务
            </Button>
          </Empty>
        </Card>
      ) : (
        <Card>
          <Table
            dataSource={history}
            columns={columns}
            rowKey="taskId"
            loading={loading}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条记录`
            }}
          />
        </Card>
      )}
    </div>
  );
}
