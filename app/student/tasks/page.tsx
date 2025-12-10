'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Card, Button, Empty, Tag, Row, Col, Badge } from 'antd';
import { PlayCircleOutlined, FileTextOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Task, UserProfile } from '@/lib/supabase';

export default function StudentTasksPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [completions, setCompletions] = useState<Map<number, Record<string, unknown>>>(new Map());

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      setProfile(userData.profile);
      await fetchTasks(userData.user.id);
    }
  };

  const fetchTasks = async (studentId: string) => {
    setLoading(true);
    try {
      // 获取任务列表
      const tasksResponse = await fetch('/api/tasks');
      const tasksData = await tasksResponse.json();
      setTasks(tasksData.tasks || []);

      // 获取任务完成状态
      const completionsResponse = await fetch(`/api/task-completions?studentId=${studentId}`);
      const completionsData = await completionsResponse.json();
      
      // 构建Map便于查找
      const completionsMap = new Map();
      if (completionsData.completions) {
        completionsData.completions.forEach((comp: any) => {
          completionsMap.set(comp.task_id, comp);
        });
      }
      setCompletions(completionsMap);
    } catch (error) {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  const startTask = (taskId: number) => {
    const completion = completions.get(taskId);
    // 如果任务已完成，不允许再次练习
    if (completion?.status === 'completed') {
      message.warning('该任务已完成，不能再次练习');
      return;
    }
    router.push(`/student/chat/${taskId}`);
  };

  // 获取任务状态标签
  const getTaskStatusTag = (taskId: number) => {
    const completion = completions.get(taskId);
    if (!completion) {
      return <Tag color="default">未开始</Tag>;
    }
    if (completion.status === 'completed') {
      return <Tag color="success" icon={<CheckCircleOutlined />}>已完成</Tag>;
    }
    return <Tag color="processing" icon={<ClockCircleOutlined />}>进行中</Tag>;
  };

  // 获取按钮文本
  const getButtonText = (taskId: number) => {
    const completion = completions.get(taskId);
    if (!completion) return '开始练习';
    if (completion.status === 'completed') return '再次练习';
    return '继续练习';
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2>我的任务</h2>
        {profile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <span style={{ color: '#999' }}>当前对话模式：</span>
            <Tag color={profile.dialogue_mode === 'socratic' ? 'blue' : 'green'} style={{ fontSize: 14 }}>
              {profile.dialogue_mode === 'socratic' ? '🔹 苏格拉底模式' : '💡 讲解模式'}
            </Tag>
            <span style={{ color: '#999', fontSize: 12 }}>（由教师配置）</span>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}>加载中...</div>
      ) : tasks.length === 0 ? (
        <Empty description="暂无任务" />
      ) : (
        <Row gutter={[16, 16]}>
          {tasks.map(task => {
            const completion = completions.get(task.id);
            const isCompleted = completion?.status === 'completed';
            
            return (
            <Col xs={24} sm={12} lg={8} key={task.id}>
              <Badge.Ribbon 
                text={getTaskStatusTag(task.id)} 
                color={!completion ? 'default' : completion.status === 'completed' ? 'green' : 'blue'}
              >
              <Card
                hoverable
                style={{ 
                  height: '100%', 
                  display: 'flex', 
                  flexDirection: 'column',
                  opacity: isCompleted ? 0.9 : 1
                }}
                styles={{ body: { flex: 1 } }}
              >
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 12,
                  marginBottom: 16,
                  paddingBottom: 16,
                  borderBottom: '1px solid #f0f0f0'
                }}>
                  <FileTextOutlined style={{ fontSize: 24, color: isCompleted ? '#52c41a' : '#1890ff' }} />
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{task.title}</h3>
                </div>
                
                <div style={{ 
                  flex: 1,
                  color: '#666',
                  fontSize: 14,
                  lineHeight: 1.6,
                  marginBottom: 16
                }}>
                  {task.problem_text ? (
                    <div style={{ 
                      maxHeight: 120, 
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical'
                    }}>
                      {task.problem_text}
                    </div>
                  ) : (
                    <span style={{ color: '#999' }}>暂无题目内容</span>
                  )}
                </div>

                {/* 完成信息 */}
                {completion && (
                  <div style={{ 
                    marginBottom: 12,
                    padding: 8,
                    backgroundColor: isCompleted ? '#f6ffed' : '#e6f7ff',
                    borderRadius: 4,
                    fontSize: 12
                  }}>
                    {isCompleted ? (
                      <>
                        <div>✅ 完成时间：{
                          completion.end_time && typeof completion.end_time === 'string'
                            ? new Date(completion.end_time).toLocaleString('zh-CN', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: false
                              })
                            : '未知'
                        }</div>
                        <div>⏱️ 练习时长：{
                          typeof completion.duration_minutes === 'number' 
                            ? completion.duration_minutes 
                            : 0
                        } 分钟</div>
                        <div>💬 对话轮数：{
                          typeof completion.total_messages === 'number'
                            ? completion.total_messages
                            : 0
                        } 轮</div>
                      </>
                    ) : (
                      <div>🔄 开始时间：{
                        completion.start_time && typeof completion.start_time === 'string'
                          ? new Date(completion.start_time).toLocaleString('zh-CN', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false
                            })
                          : '未知'
                      }</div>
                    )}
                  </div>
                )}

                <div style={{ color: '#999', fontSize: 12, marginBottom: 12 }}>
                  发布时间：{new Date(task.created_at).toLocaleDateString('zh-CN')}
                </div>

                <Button
                  type={isCompleted ? 'default' : 'primary'}
                  icon={<PlayCircleOutlined />}
                  onClick={() => startTask(task.id)}
                  block
                  size="large"
                  disabled={isCompleted}
                >
                  {isCompleted ? '已完成' : getButtonText(task.id)}
                </Button>
              </Card>
              </Badge.Ribbon>
            </Col>
          )})}
        </Row>
      )}
    </div>
  );
}
