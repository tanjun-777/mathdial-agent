'use client';

import { useEffect, useState } from 'react';
import { App, Card, Row, Col, Statistic, Table, Progress, Tag, Select, Empty } from 'antd';
import { UserOutlined, FileTextOutlined, MessageOutlined, TrophyOutlined, SoundOutlined, EditOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Task } from '@/lib/supabase';

export default function AnalyticsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [taskLoading, setTaskLoading] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [globalStats, setGlobalStats] = useState<any>({
    totalStudents: 0,
    totalTasks: 0,
    totalDialogues: 0,
    avgResilienceScore: 0,
    inputStats: { text: 0, voice: 0, textPercent: 0, voicePercent: 0 },
    modeDistribution: { socratic: 0, explanation: 0 },
    recentResilience: []
  });
  const [taskStats, setTaskStats] = useState<any>(null);

  useEffect(() => {
    init();
  }, []);

  useEffect(() => {
    if (selectedTaskId) {
      fetchTaskAnalytics(selectedTaskId);
    } else {
      setTaskStats(null);
    }
  }, [selectedTaskId]);

  const init = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      await fetchTasks(userData.user.id);
      await fetchGlobalAnalytics();
    }
  };

  const fetchTasks = async (teacherId: string) => {
    try {
      const response = await fetch(`/api/tasks?userId=${teacherId}&role=teacher`);
      const data = await response.json();
      setTasks(data.tasks || []);
    } catch (error) {
      message.error('获取任务列表失败');
    }
  };

  const fetchGlobalAnalytics = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/analytics');
      const data = await response.json();
      if (data.success) {
        setGlobalStats(data.stats);
      }
    } catch (error) {
      message.error('获取全局统计数据失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchTaskAnalytics = async (taskId: number) => {
    setTaskLoading(true);
    try {
      const response = await fetch(`/api/analytics/task?taskId=${taskId}`);
      const data = await response.json();
      if (data.success) {
        setTaskStats(data);
      } else {
        message.error(data.error || '获取任务统计失败');
      }
    } catch (error) {
      message.error('获取任务统计数据失败');
    } finally {
      setTaskLoading(false);
    }
  };

  const resilienceColumns = [
    {
      title: '学生',
      dataIndex: 'studentName',
      key: 'student',
      render: (text: string, record: any) => (
        <div>
          <div>{text}</div>
          <div style={{ fontSize: 12, color: '#999' }}>
            {record.studentUsername}
          </div>
        </div>
      )
    },
    {
      title: '对话模式',
      dataIndex: 'dialogueMode',
      key: 'mode',
      render: (mode: string) => (
        <Tag color={mode === 'socratic' ? 'blue' : 'green'}>
          {mode === 'socratic' ? '🔹 苏格拉底' : '💡 讲解'}
        </Tag>
      )
    },
    {
      title: '韧性得分',
      dataIndex: 'resilienceScore',
      key: 'score',
      render: (score: number) => (
        <div>
          <Progress
            percent={score}
            size="small"
            status={score >= 70 ? 'success' : score >= 50 ? 'normal' : 'exception'}
            strokeColor={score >= 70 ? '#52c41a' : score >= 50 ? '#1890ff' : '#ff4d4f'}
          />
        </div>
      )
    },
    {
      title: '坚持时长',
      dataIndex: 'persistenceDuration',
      key: 'duration',
      render: (seconds: number) => `${Math.floor(seconds / 60)}分${seconds % 60}秒`
    },
    {
      title: '尝试次数',
      dataIndex: 'attemptCount',
      key: 'attempts'
    },
    {
      title: '错误恢复',
      dataIndex: 'errorRecoveryCount',
      key: 'recovery'
    },
    {
      title: '计算时间',
      dataIndex: 'createdAt',
      key: 'time',
      render: (time: string) => new Date(time).toLocaleString('zh-CN')
    }
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>数据分析</h2>

      {/* 任务筛选器 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontWeight: 500 }}>选择任务：</span>
          <Select
            style={{ width: 400 }}
            placeholder="选择任务查看详细统计（不选则显示全局统计）"
            allowClear
            value={selectedTaskId}
            onChange={setSelectedTaskId}
            options={[
              ...tasks.map(t => ({ label: t.title, value: t.id }))
            ]}
          />
        </div>
      </Card>

      {/* 条件渲染：显示任务统计或全局统计 */}
      {selectedTaskId && taskStats ? (
        // 任务详细统计
        <>
          <Card title={`任务详情：${taskStats.task.title}`} style={{ marginBottom: 16 }}>
            <Row gutter={[16, 16]}>
              <Col span={6}>
                <Statistic
                  title="学生总数"
                  value={taskStats.stats.totalStudents}
                  prefix={<UserOutlined />}
                  loading={taskLoading}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="苏格拉底对话总数"
                  value={taskStats.stats.socraticDialogues}
                  prefix={<MessageOutlined />}
                  loading={taskLoading}
                  valueStyle={{ color: '#1890ff' }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="讲解式对话总数"
                  value={taskStats.stats.explanationDialogues}
                  prefix={<MessageOutlined />}
                  loading={taskLoading}
                  valueStyle={{ color: '#52c41a' }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="已完成学生比例"
                  value={taskStats.stats.completionRate}
                  suffix="%"
                  prefix={<CheckCircleOutlined />}
                  loading={taskLoading}
                  valueStyle={{ 
                    color: taskStats.stats.completionRate >= 70 ? '#3f8600' : 
                           taskStats.stats.completionRate >= 50 ? '#1890ff' : '#cf1322' 
                  }}
                />
              </Col>
            </Row>
          </Card>

          {/* 未完成学生名单 */}
          <Card 
            title={
              <span>
                <CloseCircleOutlined style={{ marginRight: 8, color: '#ff4d4f' }} />
                未完成学生名单 ({taskStats.stats.uncompletedStudents.length}人)
              </span>
            } 
            style={{ marginBottom: 16 }}
          >
            {taskStats.stats.uncompletedStudents.length === 0 ? (
              <Empty description="所有学生已完成此任务" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Row gutter={[16, 16]}>
                {taskStats.stats.uncompletedStudents.map((student: any) => (
                  <Col span={6} key={student.username}>
                    <Card size="small" hoverable>
                      <div style={{ textAlign: 'center' }}>
                        <UserOutlined style={{ fontSize: 24, color: '#999', marginBottom: 8 }} />
                        <div style={{ fontWeight: 500 }}>{student.name}</div>
                        <div style={{ fontSize: 12, color: '#999' }}>{student.username}</div>
                        <Tag 
                          color={student.dialogueMode === 'socratic' ? 'blue' : 'green'} 
                          style={{ marginTop: 8 }}
                        >
                          {student.dialogueMode === 'socratic' ? '🔹 苏格拉底' : '💡 讲解'}
                        </Tag>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </Card>

          {/* 已完成学生的韧性记录 */}
          <Card 
            title={
              <span>
                <CheckCircleOutlined style={{ marginRight: 8, color: '#52c41a' }} />
                已完成学生的学习韧性指标 ({taskStats.stats.completedCount}人)
              </span>
            }
          >
            {taskStats.stats.resilienceMetrics.length === 0 ? (
              <Empty description="暂无韧性数据（学生完成任务后会自动生成）" />
            ) : (
              <Table
                dataSource={taskStats.stats.resilienceMetrics}
                columns={resilienceColumns}
                loading={taskLoading}
                rowKey="id"
                pagination={{ pageSize: 10 }}
              />
            )}
          </Card>
        </>
      ) : (
        // 全局统计
        <>
          <Row gutter={[16, 16]}>
            <Col span={6}>
              <Card>
                <Statistic
                  title="学生总数"
                  value={globalStats.totalStudents}
                  prefix={<UserOutlined />}
                  loading={loading}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="任务总数"
                  value={globalStats.totalTasks}
                  prefix={<FileTextOutlined />}
                  loading={loading}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="对话总数"
                  value={globalStats.totalDialogues}
                  prefix={<MessageOutlined />}
                  loading={loading}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="平均韧性得分"
                  value={globalStats.avgResilienceScore}
                  suffix="分"
                  precision={1}
                  prefix={<TrophyOutlined />}
                  loading={loading}
                  valueStyle={{ 
                    color: globalStats.avgResilienceScore >= 70 ? '#3f8600' : 
                           globalStats.avgResilienceScore >= 50 ? '#1890ff' : '#cf1322' 
                  }}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col span={12}>
              <Card title="输入方式分布" loading={loading}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                    <span><EditOutlined /> 文本输入</span>
                    <span>{globalStats.inputStats.text} 次 ({globalStats.inputStats.textPercent}%)</span>
                  </div>
                  <Progress 
                    percent={globalStats.inputStats.textPercent} 
                    strokeColor="#1890ff"
                    showInfo={false}
                  />
                </div>
                <div>
                  <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                    <span><SoundOutlined /> 语音输入</span>
                    <span>{globalStats.inputStats.voice} 次 ({globalStats.inputStats.voicePercent}%)</span>
                  </div>
                  <Progress 
                    percent={globalStats.inputStats.voicePercent} 
                    strokeColor="#52c41a"
                    showInfo={false}
                  />
                </div>
              </Card>
            </Col>

            <Col span={12}>
              <Card title="对话模式分布" loading={loading}>
                <Row gutter={16}>
                  <Col span={12}>
                    <Card size="small" style={{ textAlign: 'center', backgroundColor: '#e6f7ff' }}>
                      <Statistic
                        title="苏格拉底模式"
                        value={globalStats.modeDistribution.socratic}
                        suffix="人"
                        valueStyle={{ color: '#1890ff' }}
                      />
                      <Tag color="blue" style={{ marginTop: 8 }}>🔹 引导式教学</Tag>
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Card size="small" style={{ textAlign: 'center', backgroundColor: '#f6ffed' }}>
                      <Statistic
                        title="讲解模式"
                        value={globalStats.modeDistribution.explanation}
                        suffix="人"
                        valueStyle={{ color: '#52c41a' }}
                      />
                      <Tag color="green" style={{ marginTop: 8 }}>💡 直接讲解</Tag>
                    </Card>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          <Card style={{ marginTop: 16 }} title="学习韧性指标（最近记录）">
            {globalStats.recentResilience.length === 0 ? (
              <Empty description="暂无韧性数据，请先完成任务练习" />
            ) : (
              <Table
                dataSource={globalStats.recentResilience}
                columns={[
                  ...resilienceColumns.slice(0, 1),
                  {
                    title: '任务',
                    dataIndex: ['tasks', 'title'],
                    key: 'task'
                  },
                  ...resilienceColumns.slice(1)
                ]}
                loading={loading}
                rowKey="id"
                pagination={{ pageSize: 5 }}
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
