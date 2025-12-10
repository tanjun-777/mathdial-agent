import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import type { Conversation } from '@/lib/supabase';

/**
 * 计算学习韧性指标
 * POST /api/resilience
 * Body: { studentId, taskId }
 */
export async function POST(request: NextRequest) {
  try {
    const { studentId, taskId } = await request.json();

    if (!studentId || !taskId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 1. 获取该学生在该任务下的所有对话记录
    const { data: conversations, error } = await supabaseAdmin
      .from('conversations')
      .select('*')
      .eq('student_id', studentId)
      .eq('task_id', taskId)
      .order('created_at', { ascending: true });

    if (error || !conversations || conversations.length === 0) {
      return NextResponse.json(
        { error: '未找到对话记录' },
        { status: 404 }
      );
    }

    // 2. 计算各项指标
    const metrics = calculateMetrics(conversations);

    // 3. 计算总分（加权求和）
    const resilienceScore = 
      normalizeScore(metrics.persistenceDuration, 1800) * 0.3 +  // 30分钟为满分
      normalizeScore(metrics.attemptCount, 20) * 0.3 +            // 20次尝试为满分
      normalizeScore(metrics.errorRecoveryCount, 10) * 0.2 +      // 10次错误恢复为满分
      normalizeScore(metrics.helpDelay, 600) * 0.2;               // 10分钟延迟为满分

    const finalScore = Math.round(resilienceScore * 100); // 转换为百分制

    // 4. 存储到数据库
    const { error: saveError } = await supabaseAdmin
      .from('resilience_metrics')
      .upsert({
        student_id: studentId,
        task_id: taskId,
        persistence_duration: metrics.persistenceDuration,
        attempt_count: metrics.attemptCount,
        error_recovery_count: metrics.errorRecoveryCount,
        help_delay: metrics.helpDelay,
        resilience_score: finalScore
      }, {
        onConflict: 'student_id,task_id'
      })
      .select()
      .single();

    if (saveError) {
      console.error('保存韧性指标失败:', saveError);
    }

    return NextResponse.json({
      success: true,
      metrics: {
        persistenceDuration: metrics.persistenceDuration,
        attemptCount: metrics.attemptCount,
        errorRecoveryCount: metrics.errorRecoveryCount,
        helpDelay: metrics.helpDelay,
        resilienceScore: finalScore
      }
    });
  } catch (error) {
    console.error('计算韧性指标错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

/**
 * 获取学生的韧性指标
 * GET /api/resilience?studentId=xxx&taskId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get('studentId');
    const taskId = searchParams.get('taskId');

    if (!studentId) {
      return NextResponse.json(
        { error: '缺少学生ID' },
        { status: 400 }
      );
    }

    let query = supabaseAdmin
      .from('resilience_metrics')
      .select('*')
      .eq('student_id', studentId);

    if (taskId) {
      query = query.eq('task_id', parseInt(taskId));
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }


    return NextResponse.json({
      success: true,
      metrics: data || []
    });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// ==================== 辅助函数 ====================

/**
 * 计算各项指标
 */
function calculateMetrics(conversations: Conversation[]) {
  const studentMessages = conversations.filter(c => c.message_type === 'student');
  const aiMessages = conversations.filter(c => c.message_type === 'ai');

  // 1. 坚持时长（秒）：从第一条消息到最后一条消息的时间差
  const firstTime = new Date(conversations[0].created_at).getTime();
  const lastTime = new Date(conversations[conversations.length - 1].created_at).getTime();
  const persistenceDuration = Math.floor((lastTime - firstTime) / 1000);

  // 2. 尝试次数：学生发送的消息总数
  const attemptCount = studentMessages.length;

  // 3. 错误后继续：检测AI回复中包含"不对"、"错误"、"再想想"等关键词后，学生仍继续回复的次数
  let errorRecoveryCount = 0;
  for (let i = 0; i < aiMessages.length - 1; i++) {
    const aiContent = aiMessages[i].content.toLowerCase();
    const hasErrorHint = 
      aiContent.includes('不对') ||
      aiContent.includes('错误') ||
      aiContent.includes('再想想') ||
      aiContent.includes('不太对') ||
      aiContent.includes('有误');
    
    if (hasErrorHint) {
      // 检查后续是否有学生消息
      const aiTime = new Date(aiMessages[i].created_at).getTime();
      const hasFollowUp = studentMessages.some(s => 
        new Date(s.created_at).getTime() > aiTime
      );
      if (hasFollowUp) {
        errorRecoveryCount++;
      }
    }
  }

  // 4. 求助延迟（秒）：第一条学生消息的时间（假设任务开始时间为第一条消息）
  // 简化处理：检测学生是否直接提问（包含"怎么"、"如何"、"不会"等关键词）
  let helpDelay = 0;
  const firstStudentMsg = studentMessages[0];
  if (firstStudentMsg) {
    const content = firstStudentMsg.content.toLowerCase();
    const isDirectHelp = 
      content.includes('怎么') ||
      content.includes('如何') ||
      content.includes('不会') ||
      content.includes('不懂') ||
      content.includes('帮我');
    
    if (!isDirectHelp) {
      // 如果第一条消息不是直接求助，计算到第一条消息的时间
      const taskStartTime = new Date(conversations[0].created_at).getTime();
      const firstStudentTime = new Date(firstStudentMsg.created_at).getTime();
      helpDelay = Math.floor((firstStudentTime - taskStartTime) / 1000);
    }
  }

  return {
    persistenceDuration,
    attemptCount,
    errorRecoveryCount,
    helpDelay
  };
}

/**
 * 归一化分数（转换为0-1区间）
 * @param value 实际值
 * @param maxValue 满分值
 */
function normalizeScore(value: number, maxValue: number): number {
  return Math.min(value / maxValue, 1);
}
