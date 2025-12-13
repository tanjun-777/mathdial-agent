'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { App, Card, Button, Avatar, Tag, Spin, Modal, Statistic, Row, Col } from 'antd';
import { SendOutlined, AudioOutlined, ArrowLeftOutlined, CameraOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';
import type { Task, Conversation, UserProfile } from '@/lib/supabase';
import VisualMathEditor from '@/components/VisualMathEditor';
import MathRenderer from '@/components/MathRenderer';
import MathImageUpload from '@/components/MathImageUpload';
import 'katex/dist/katex.min.css';

interface Message {
  type: 'student' | 'ai';
  content: string;
  timestamp: Date;
  inputMethod?: 'text' | 'voice';
}

export default function ChatPage() {
  const { message } = App.useApp();
  const params = useParams();
  const router = useRouter();
  const taskId = parseInt(params.taskId as string);
  
  const [task, setTask] = useState<Task | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [finishModalVisible, setFinishModalVisible] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [summary, setSummary] = useState('');
  const [statistics, setStatistics] = useState<any>(null);
  const [actualStartTime, setActualStartTime] = useState<Date | null>(null); // 实际开始时间（从数据库获取）
  const [isReadOnly, setIsReadOnly] = useState(false); // 只读模式（任务已完成）
  const [isMobile, setIsMobile] = useState(false); // 移动端检测
  const [problemVisible, setProblemVisible] = useState(true); // 题目区域可见性（移动端可折叠）
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);

  useEffect(() => {
    init();
    initSpeechRecognition();
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const checkMobile = () => {
    setIsMobile(window.innerWidth < 768);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const init = async () => {
    const userData = await getCurrentUser();
    if (!userData) {
      router.push('/login');
      return;
    }
    
    setProfile(userData.profile);
    
    // 检查任务完成状态并获取开始时间
    const completionData = await checkTaskCompletion(userData.user.id);
    if (completionData) {
      if (completionData.status === 'completed') {
        // 任务已完成，进入只读模式
        setIsReadOnly(true);
        message.info('该任务已完成，当前为查看模式');
      }
      // 设置实际开始时间
      if (completionData.start_time) {
        const startTime = new Date(completionData.start_time);
        setActualStartTime(startTime);
      }
    }
    
    // 先获取任务信息
    const taskData = await fetchTask();
    // 再获取历史记录，如果没有则显示欢迎消息
    await fetchHistory(userData.user.id, taskData);
    
    // 只有未完成或进行中的任务才标记状态
    if (!completionData || completionData.status !== 'completed') {
      const newCompletionData = await markTaskAsInProgress(userData.user.id);
      // 如果是首次标记，也要设置开始时间
      if (newCompletionData && newCompletionData.start_time && !actualStartTime) {
        const startTime = new Date(newCompletionData.start_time);
        setActualStartTime(startTime);
      }
    }
    
    setLoading(false);
  };

  // 检查任务完成状态
  const checkTaskCompletion = async (studentId: string): Promise<any | null> => {
    try {
      const response = await fetch(`/api/task-completions?taskId=${taskId}&studentId=${studentId}`);
      const data = await response.json();
      if (data.completions && data.completions.length > 0) {
        return data.completions[0];
      }
      return null;
    } catch (error) {
      console.error('检查任务状态失败:', error);
      return null;
    }
  };

  // 标记任务为进行中，并获取实际开始时间
  const markTaskAsInProgress = async (studentId: string): Promise<any | null> => {
    try {
      const response = await fetch('/api/task-completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          studentId,
          status: 'in_progress'
        })
      });
      
      const data = await response.json();
      if (data.success && data.completion?.start_time) {
        const startTime = new Date(data.completion.start_time);
        setActualStartTime(startTime);
        return data.completion;
      }
      return null;
    } catch (error) {
      console.error('标记任务状态失败:', error);
      return null;
    }
  };

  const fetchTask = async (): Promise<Task | null> => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`);
      const data = await response.json();
      if (data.task) {
        setTask(data.task);
        return data.task;
      }
      return null;
    } catch (error) {
      message.error('获取任务详情失败');
      return null;
    }
  };

  const fetchHistory = async (userId: string, taskData: Task | null) => {
    try {
      const response = await fetch(`/api/conversations?taskId=${taskId}&studentId=${userId}`);
      const data = await response.json();
      
      if (data.conversations && data.conversations.length > 0) {
        // 如果有历史记录，加载历史对话
        const historyMessages: Message[] = data.conversations.map((conv: Conversation) => ({
          type: conv.message_type,
          content: conv.content,
          timestamp: new Date(conv.created_at),
          inputMethod: conv.input_method
        }));
        setMessages(historyMessages);
      } else if (taskData) {
        // 如果没有历史记录，显示欢迎消息
        const welcomeMessage = taskData.problem_text 
          ? `你好！请仔细阅读题目，思考后可以开始回答或提问。\n\n📝 题目内容：\n${taskData.problem_text}`
          : '你好！这是本次任务的题目，请仔细阅读后开始你的思考。';
        
        setMessages([{
          type: 'ai',
          content: welcomeMessage,
          timestamp: new Date()
        }]);
      }
    } catch (error) {
      console.error('获取历史记录失败', error);
    }
  };

  const initSpeechRecognition = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'zh-CN';
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputValue(transcript);
        stopRecording();
      };

      recognitionRef.current.onerror = () => {
        message.error('语音识别失败');
        stopRecording();
      };

      recognitionRef.current.onend = () => {
        stopRecording();
      };
    }
  };

  const stopRecording = () => {
    setRecording(false);
    setRecordingTime(0);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      message.warning('您的浏览器不支持语音识别功能。建议使用 Chrome/Edge 浏览器（iOS 设备暂不支持）');
      return;
    }

    if (recording) {
      recognitionRef.current.stop();
      stopRecording();
    } else {
      try {
        // 开始录音
        recognitionRef.current.start();
        setRecording(true);
        setRecordingTime(0);
        message.info('正在录音...（最长60秒）');

        // 启动计时器
        recordingTimerRef.current = setInterval(() => {
          setRecordingTime(prev => {
            const newTime = prev + 1;
            // 到达60秒自动停止
            if (newTime >= 60) {
              recognitionRef.current.stop();
              stopRecording();
              message.warning('录音时长已达上限（60秒），自动停止');
              return 60;
            }
            return newTime;
          });
        }, 1000);
      } catch (error) {
        message.error('语音识别启动失败，请检查麦克风权限');
        stopRecording();
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // 处理拍照识别结果
  const handleImageRecognized = (latex: string) => {
    // 将识别结果自动填入输入框
    setInputValue(prev => {
      if (prev.trim()) {
        return `${prev}\n\n${latex}`;
      }
      return latex;
    });
    message.success('识别结果已填入，可继续编辑或直接发送');
  };

  const handleSend = async () => {
    if (!inputValue.trim()) {
      message.warning('请输入内容');
      return;
    }

    if (!profile || !task) return;

    const studentMessage: Message = {
      type: 'student',
      content: inputValue,
      timestamp: new Date(),
      inputMethod: 'text'
    };

    setMessages(prev => [...prev, studentMessage]);
    setInputValue('');
    setSending(true);

    try {
      // 1. 保存学生消息到数据库
      await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          studentId: profile.id,
          dialogueMode: profile.dialogue_mode,
          messageType: 'student',
          content: inputValue,
          inputMethod: 'text'
        })
      });

      // 2. 调用 AI 生成回复
      const aiResponse = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: profile.dialogue_mode,
          problem: task.problem_text || task.title,  // 优先使用题目文本
          studentInput: inputValue,
          history: messages
        })
      });

      const aiData = await aiResponse.json();

      if (aiData.success) {
        const aiMessage: Message = {
          type: 'ai',
          content: aiData.response,
          timestamp: new Date()
        };

        setMessages(prev => [...prev, aiMessage]);

        // 3. 保存 AI 回复到数据库
        await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId,
            studentId: profile.id,
            dialogueMode: profile.dialogue_mode,
            messageType: 'ai',
            content: aiData.response
          })
        });

        // 4. 每5轮对话后计算一次韧性指标
        if (messages.filter(m => m.type === 'student').length % 5 === 0) {
          calculateResilienceMetrics();
        }
      } else {
        message.error(aiData.error || 'AI 回复失败');
      }
    } catch (error) {
      message.error('发送失败');
    } finally {
      setSending(false);
    }
  };

  // 计算韧性指标
  const calculateResilienceMetrics = async () => {
    if (!profile || !task) return;
    
    try {
      await fetch('/api/resilience', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: profile.id,
          taskId
        })
      });
    } catch (error) {
      // 静默处理错误，不影响用户体验
      if (process.env.NODE_ENV === 'development') {
        console.error('计算韧性指标失败:', error);
      }
    }
  };

  // 结束练习
  const handleFinishPractice = () => {
    if (messages.filter(m => m.type === 'student').length === 0) {
      message.warning('还没有开始对话，无法结束练习');
      return;
    }
    setFinishModalVisible(true);
    generateSummary();
  };

  // 生成练习总结
  const generateSummary = async () => {
    if (!profile) return;
    
    setGeneratingSummary(true);
    
    // 计算实际练习时长（从开始到现在）
    const currentTime = new Date();
    const actualDurationMinutes = actualStartTime 
      ? Math.round((currentTime.getTime() - actualStartTime.getTime()) / 60000)
      : 0;
    
    try {
      const response = await fetch('/api/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          studentId: profile.id
        })
      });

      const data = await response.json();
      
      if (data.success) {
        setSummary(data.summary);
        // 使用实际计算的时长覆盖统计数据
        const statsWithDuration = {
          ...data.statistics,
          durationMinutes: actualDurationMinutes
        };
        setStatistics(statsWithDuration);
      } else {
        message.error('生成总结失败');
        setSummary('总结生成失败，但您的对话记录已保存。');
        // 即使失败也要显示时长
        setStatistics({
          totalMessages: messages.filter(m => m.type === 'student').length,
          durationMinutes: actualDurationMinutes
        });
      }
    } catch (error) {
      message.error('生成总结失败');
      setSummary('总结生成失败，但您的对话记录已保存。');
      // 即使失败也要显示时长
      setStatistics({
        totalMessages: messages.filter(m => m.type === 'student').length,
        durationMinutes: actualDurationMinutes
      });
    } finally {
      setGeneratingSummary(false);
    }
  };

  // 确认结束练习
  const confirmFinish = async () => {
    if (!profile) return;

    // 使用当前时间作为结束时间
    const endTime = new Date();

    try {
      // 1. 更新任务完成状态（传入明确的结束时间）
      const response = await fetch('/api/task-completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          studentId: profile.id,
          status: 'completed',
          endTime: endTime.toISOString(),
          summary
        })
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || '保存失败');
      }

      // 2. 最后计算一次韧性指标
      await calculateResilienceMetrics();

      message.success('练习已结束，总结已保存');
      
      // 延迟返回任务列表
      setTimeout(() => {
        router.push('/student/tasks');
      }, 1500);
    } catch (error) {
      console.error('保存失败:', error);
      message.error('保存失败，请重试');
    }
  };

  const renderContent = (content: string) => {
    return <MathRenderer content={content} />;
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!task) {
    return <div>任务不存在</div>;
  }

  return (
    <div style={{ 
      height: isMobile ? 'calc(100vh - 80px)' : 'calc(100vh - 112px)', 
      display: 'flex', 
      flexDirection: 'column' 
    }}>
      {/* 顶部导航 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: isMobile ? 8 : 12,
        paddingBottom: isMobile ? 8 : 12,
        borderBottom: '1px solid #f0f0f0',
        flexWrap: isMobile ? 'wrap' : 'nowrap',
        gap: 8
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 12, flex: isMobile ? '1 0 auto' : 'auto' }}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => router.back()}
            size={isMobile ? 'small' : 'middle'}
          >
            {isMobile ? '' : '返回'}
          </Button>
          <h2 style={{ 
            margin: 0, 
            fontSize: isMobile ? 16 : 20,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            {task.title}
          </h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!isMobile && (
            <Tag color={profile?.dialogue_mode === 'socratic' ? 'blue' : 'green'}>
              {profile?.dialogue_mode === 'socratic' ? '🔹 苏格拉底模式' : '💡 讲解模式'}
            </Tag>
          )}
          {isReadOnly ? (
            <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: isMobile ? 12 : 14 }}>
              已完成
            </Tag>
          ) : (
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={handleFinishPractice}
              size={isMobile ? 'small' : 'middle'}
              style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
            >
              {isMobile ? '结束' : '结束练习'}
            </Button>
          )}
        </div>
      </div>

      {/* 移动端：上下布局 / 桌面端：左右分栏 */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: isMobile ? 'column' : 'row',
        gap: isMobile ? 8 : 16, 
        minHeight: 0,
        overflow: 'hidden'
      }}>
        {/* 题目展示区域 */}
        {isMobile ? (
          // 移动端：可折叠的题目卡片
          <Card 
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>📝 题目内容</span>
                <Button 
                  type="text" 
                  size="small"
                  onClick={() => setProblemVisible(!problemVisible)}
                >
                  {problemVisible ? '收起' : '展开'}
                </Button>
              </div>
            }
            style={{ 
              display: problemVisible ? 'block' : 'none',
              marginBottom: 8
            }}
            styles={{ 
              body: { 
                padding: '12px',
                maxHeight: '30vh',
                overflowY: 'auto'
              }
            }}
            size="small"
          >
            <div style={{ 
              fontSize: 14, 
              lineHeight: 1.6,
              color: '#333'
            }}>
              <MathRenderer content={task.problem_text || '暂无题目内容'} />
            </div>
          </Card>
        ) : (
          // 桌面端：固定左侧栏
          <div style={{ 
            width: '320px', 
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column'
          }}>
            <Card 
              title={<span style={{ fontSize: 14, fontWeight: 600 }}>📝 题目内容</span>}
              style={{ 
                height: '100%',
                display: 'flex',
                flexDirection: 'column'
              }}
              styles={{ 
                body: { 
                  flex: 1,
                  padding: '16px',
                  overflowY: 'auto',
                  overflowX: 'hidden'
                }
              }}
              size="small"
            >
              <div style={{ 
                fontSize: 15, 
                lineHeight: 1.8,
                color: '#333'
              }}>
                <MathRenderer content={task.problem_text || '暂无题目内容'} />
              </div>
            </Card>
          </div>
        )}

        {/* 对话区域 */}
        <Card
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0
          }}
          styles={{
            body: {
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              minHeight: 0
            }
          }}
        >
        {/* 消息列表 */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: isMobile ? 12 : 16,
          minHeight: 0
        }}>
          {messages.map((msg, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                marginBottom: isMobile ? 12 : 16,
                flexDirection: msg.type === 'student' ? 'row-reverse' : 'row'
              }}
            >
              <Avatar
                size={isMobile ? 32 : 40}
                style={{
                  backgroundColor: msg.type === 'ai' ? '#667eea' : '#52c41a',
                  flexShrink: 0
                }}
              >
                {msg.type === 'ai' ? 'AI' : '我'}
              </Avatar>
              <div
                style={{
                  maxWidth: isMobile ? '75%' : '70%',
                  marginLeft: msg.type === 'ai' ? (isMobile ? 8 : 12) : 0,
                  marginRight: msg.type === 'student' ? (isMobile ? 8 : 12) : 0
                }}
              >
                <Card
                  size="small"
                  style={{
                    backgroundColor: msg.type === 'student' ? '#e6f7ff' : '#f5f5f5',
                    borderRadius: 8
                  }}
                  styles={{
                    body: {
                      padding: isMobile ? 8 : 12
                    }
                  }}
                >
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: isMobile ? 14 : 15 }}>
                    {renderContent(msg.content)}
                  </div>
                  <div style={{
                    fontSize: isMobile ? 11 : 12,
                    color: '#999',
                    marginTop: 8,
                    textAlign: 'right'
                  }}>
                    {msg.timestamp.toLocaleTimeString('zh-CN')}
                    {msg.inputMethod === 'voice' && ' (语音)'}
                  </div>
                </Card>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* 输入区域 */}
        {!isReadOnly && (
        <div style={{
          padding: isMobile ? 12 : 16,
          borderTop: '1px solid #f0f0f0'
        }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexDirection: isMobile ? 'column' : 'row' }}>
            <div style={{ flex: 1, width: isMobile ? '100%' : 'auto' }}>
              <VisualMathEditor
                value={inputValue}
                onChange={setInputValue}
                placeholder="输入你的回答...可以点击「插入公式」添加数学符号，或使用拍照识别"
                rows={isMobile ? 2 : 3}
                disabled={sending}
                style={{ marginBottom: 0 }}
              />
            </div>
            <div style={{ 
              display: 'flex', 
              flexDirection: isMobile ? 'row' : 'column', 
              gap: 8,
              width: isMobile ? '100%' : 'auto',
              justifyContent: isMobile ? 'flex-end' : 'flex-start'
            }}>
              <MathImageUpload
                onRecognized={handleImageRecognized}
                buttonText={isMobile ? '拍照' : ''}
                buttonType={isMobile ? 'default' : 'text'}
                disabled={sending}
              />
              <Button
                type={recording ? 'default' : (isMobile ? 'default' : 'text')}
                icon={<AudioOutlined />}
                onClick={toggleRecording}
                danger={recording}
                title={recording ? `录音中 ${recordingTime}s/60s` : '语音输入（最长60秒）'}
              >
                {recording ? `${recordingTime}s` : (isMobile ? '语音' : '')}
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={handleSend}
                loading={sending}
                title="发送"
              >
                {isMobile ? '发送' : ''}
              </Button>
            </div>
          </div>
        </div>
        )}
        
        {/* 只读提示 */}
        {isReadOnly && (
        <div style={{
          padding: 16,
          borderTop: '1px solid #f0f0f0',
          textAlign: 'center',
          backgroundColor: '#f6ffed',
          color: '#52c41a'
        }}>
          <CheckCircleOutlined style={{ fontSize: 16, marginRight: 8 }} />
          该任务已完成，当前为查看模式
        </div>
        )}
        </Card>
      </div>
      
      {/* 练习总结Modal */}
      <Modal
        title={<span style={{ fontSize: 18, fontWeight: 600 }}>🎉 练习总结</span>}
        open={finishModalVisible}
        onOk={confirmFinish}
        onCancel={() => setFinishModalVisible(false)}
        okText="确认结束"
        cancelText="继续练习"
        width={700}
        confirmLoading={generatingSummary}
      >
        {generatingSummary ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
            <p style={{ marginTop: 16, color: '#999' }}>AI正在生成您的学习总结...</p>
          </div>
        ) : (
          <div>
            {/* 统计数据 */}
            {statistics && (
              <Card style={{ marginBottom: 16, backgroundColor: '#f6f8fa' }}>
                <Row gutter={16}>
                  <Col span={6}>
                    <Statistic 
                      title="练习时长" 
                      value={statistics.durationMinutes || 0} 
                      suffix="分钟"
                    />
                  </Col>
                  <Col span={6}>
                    <Statistic title="对话轮数" value={statistics.totalMessages} suffix="轮" />
                  </Col>
                  <Col span={6}>
                    <Statistic title="学生发言" value={statistics.studentMessages} suffix="次" />
                  </Col>
                  <Col span={6}>
                    <Statistic 
                      title="输入方式" 
                      value={`${statistics.textInputCount}文 / ${statistics.voiceInputCount}音`}
                    />
                  </Col>
                </Row>
              </Card>
            )}

            {/* AI总结 */}
            <Card 
              title={<span style={{ fontWeight: 600 }}>📊 AI学习评估</span>}
              style={{ marginBottom: 16 }}
            >
              <div style={{ 
                lineHeight: 1.8, 
                fontSize: 15,
                whiteSpace: 'pre-wrap',
                color: '#333'
              }}>
                <MathRenderer content={summary || '正在生成总结...'} />
              </div>
            </Card>

            <div style={{ 
              padding: 12, 
              backgroundColor: '#e6f7ff', 
              borderRadius: 8,
              border: '1px solid #91d5ff'
            }}>
              <p style={{ margin: 0, color: '#1890ff' }}>
                💡 提示：点击"确认结束"将保存总结并返回任务列表，点击"继续练习"可以继续对话。
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
