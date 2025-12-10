'use client';

import { useEffect, useState } from 'react';
import { App, Button, Checkbox, Card, Empty, Select, Space, Row, Col, Radio, Statistic } from 'antd';
import { DownloadOutlined, FileExcelOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Task, UserProfile } from '@/lib/supabase';

export default function ExportPage() {
  const { message } = App.useApp();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<number[]>([]);
  const [exportDimension, setExportDimension] = useState<'dialogueMode' | 'student'>('dialogueMode');
  const [exportTypes, setExportTypes] = useState<string[]>(['completions', 'conversations', 'resilience']);
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dataPreview, setDataPreview] = useState<{ completions: number; conversations: number; students: number } | null>(null);

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      fetchTasks(userData.user.id);
      fetchStudents();
    }
  };

  const fetchTasks = async (uid: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/tasks?userId=${uid}&role=teacher`);
      const data = await response.json();
      setTasks(data.tasks || []);
    } catch (error) {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const response = await fetch('/api/students');
      const data = await response.json();
      setStudents(data.students || []);
    } catch (error) {
      message.error('获取学生列表失败');
    }
  };

  // 获取数据预览
  const fetchDataPreview = async (taskIds: number[]) => {
    if (taskIds.length === 0) {
      setDataPreview(null);
      return;
    }
    try {
      const response = await fetch('/api/export/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds })
      });
      const data = await response.json();
      setDataPreview(data);
    } catch (error) {
      console.error('获取预览数据失败', error);
    }
  };

  // 监听任务选择变化
  useEffect(() => {
    fetchDataPreview(selectedTasks);
  }, [selectedTasks]);

  const handleExport = async () => {
    if (selectedTasks.length === 0) {
      message.warning('请至少选择一个任务');
      return;
    }

    if (exportTypes.length === 0) {
      message.warning('请至少选择一种导出内容');
      return;
    }

    setExporting(true);
    try {
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskIds: selectedTasks,
          dimension: exportDimension,
          exportTypes,
          format: exportFormat
        })
      });

      if (response.ok) {
        // 下载文件
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const ext = exportFormat === 'xlsx' ? 'xlsx' : 'csv';
        const dimensionName = exportDimension === 'dialogueMode' ? '对话模式' : '学生个人';
        a.download = `数学对话系统导出_${dimensionName}_${new Date().toLocaleDateString('zh-CN')}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        message.success('数据导出成功');
      } else {
        const data = await response.json();
        message.error(data.error || '导出失败');
      }
    } catch (error) {
      message.error('导出失败');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>数据导出</h2>

      {/* 导出维度选择 */}
      <Card title="导出维度" style={{ marginBottom: 16 }}>
        <Radio.Group value={exportDimension} onChange={(e) => setExportDimension(e.target.value)}>
          <Space orientation="vertical">
            <Radio value="dialogueMode">
              <strong>按对话模式导出</strong>
              <div style={{ color: '#999', fontSize: 12, marginLeft: 24 }}>
                将学生按苏格拉底模式和讲解模式分组，对比不同模式下的学习表现
              </div>
            </Radio>
            <Radio value="student">
              <strong>按学生个人导出</strong>
              <div style={{ color: '#999', fontSize: 12, marginLeft: 24 }}>
                以学生为主体，展示每个学生在所选任务中的完整练习记录
              </div>
            </Radio>
          </Space>
        </Radio.Group>
      </Card>

      {/* 任务选择 */}
      <Card title="选择任务" style={{ marginBottom: 16 }} loading={loading}>
        {tasks.length === 0 ? (
          <Empty description="暂无任务" />
        ) : (
          <>
            <div style={{ marginBottom: 12 }}>
              <Button size="small" onClick={() => setSelectedTasks(tasks.map(t => t.id))}>
                全选
              </Button>
              <Button size="small" style={{ marginLeft: 8 }} onClick={() => setSelectedTasks([])}>
                清空
              </Button>
            </div>
            <Checkbox.Group
              style={{ width: '100%' }}
              value={selectedTasks}
              onChange={(values) => setSelectedTasks(values as number[])}
            >
              <Row gutter={[16, 16]}>
                {tasks.map(task => (
                  <Col span={8} key={task.id}>
                    <Checkbox value={task.id}>
                      {task.title}
                    </Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </>
        )}
      </Card>

      {/* 数据预览 */}
      {dataPreview && (
        <Card title="数据预览" style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={8}>
              <Statistic 
                title="已完成记录" 
                value={dataPreview.completions} 
                suffix="条"
                prefix={<FileExcelOutlined />}
              />
            </Col>
            <Col span={8}>
              <Statistic 
                title="对话记录" 
                value={dataPreview.conversations} 
                suffix="条"
              />
            </Col>
            <Col span={8}>
              <Statistic 
                title="参与学生" 
                value={dataPreview.students} 
                suffix="人"
              />
            </Col>
          </Row>
          <div style={{ marginTop: 12, color: '#999', fontSize: 12 }}>
            * 仅统计已完成的任务数据
          </div>
        </Card>
      )}

      {/* 导出内容选择 */}
      <Card title="导出内容" style={{ marginBottom: 16 }}>
        <Checkbox.Group
          value={exportTypes}
          onChange={(values) => setExportTypes(values as string[])}
        >
          <Space orientation="vertical">
            <Checkbox value="completions">任务完成记录（时长、轮数、总结）</Checkbox>
            <Checkbox value="conversations">完整对话记录</Checkbox>
            <Checkbox value="resilience">学习韧性指标</Checkbox>
            <Checkbox value="inputStats">输入方式统计</Checkbox>
          </Space>
        </Checkbox.Group>
      </Card>

      {/* 导出格式选择 */}
      <Card title="导出格式" style={{ marginBottom: 16 }}>
        <Select
          value={exportFormat}
          onChange={setExportFormat}
          style={{ width: 200 }}
        >
          <Select.Option value="xlsx">Excel (.xlsx) - 推荐</Select.Option>
          <Select.Option value="csv">CSV (.csv)</Select.Option>
        </Select>
        <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>
          * Excel格式支持多Sheet结构化数据，便于分析
        </div>
      </Card>

      {/* 导出按钮 */}
      <Card>
        <Button
          type="primary"
          size="large"
          icon={<DownloadOutlined />}
          onClick={handleExport}
          loading={exporting}
          disabled={selectedTasks.length === 0}
          block
        >
          {exporting ? '正在导出...' : '导出数据'}
        </Button>
      </Card>
    </div>
  );
}
