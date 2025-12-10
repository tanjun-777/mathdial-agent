import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import type { Conversation } from '@/lib/supabase';

// 创建或更新任务完成记录
export async function POST(request: NextRequest) {
  try {
    const { taskId, studentId, status, endTime, summary } = await request.json();

    if (!taskId || !studentId || !status) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 检查是否已有记录
    const { data: existing } = await supabaseAdmin
      .from('task_completions')
      .select('*')
      .eq('task_id', taskId)
      .eq('student_id', studentId)
      .single();

    if (existing) {
      // 更新现有记录
      const updateData: {
        status: string;
        updated_at: string;
        end_time?: string;
        duration_minutes?: number;
        summary?: string;
        total_messages?: number;
      } = {
        status,
        updated_at: new Date().toISOString()
      };

      if (status === 'completed') {
        // 计算练习时长
        const startTime = new Date(existing.start_time);
        const endTimeDate = endTime ? new Date(endTime) : new Date();
        const durationMs = endTimeDate.getTime() - startTime.getTime();
        const durationMinutes = Math.round(durationMs / 60000);

        // 详细日志输出
        console.log('⏱️ 时长计算详情:', {
          原始开始时间: existing.start_time,
          原始结束时间: endTime,
          解析后开始时间: startTime.toISOString(),
          解析后结束时间: endTimeDate.toISOString(),
          开始时间戳: startTime.getTime(),
          结束时间戳: endTimeDate.getTime(),
          时间差毫秒: durationMs,
          计算时长分钟: durationMinutes
        });

        updateData.end_time = endTimeDate.toISOString();
        updateData.duration_minutes = durationMinutes;
        
        if (summary) {
          updateData.summary = summary;
        }

        // 统计消息数（只统计学生发言次数作为对话轮数）
        const { data: messages } = await supabaseAdmin
          .from('conversations')
          .select('id')
          .eq('task_id', taskId)
          .eq('student_id', studentId)
          .eq('message_type', 'student'); // 只统计学生消息
        
        updateData.total_messages = messages?.length || 0;
      }

      const { data, error } = await supabaseAdmin
        .from('task_completions')
        .update(updateData)
        .eq('id', existing.id)
        .select()
        .single();

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      // 如果任务已完成，自动计算韧性指标
      if (status === 'completed') {
        try {
          await calculateResilienceMetrics(studentId, taskId);
        } catch (resilienceError) {
          console.error('计算韧性指标失败:', resilienceError);
          // 不阻断主流程，继续返回成功
        }
      }

      return NextResponse.json({
        success: true,
        completion: data
      });
    } else {
      // 创建新记录（开始练习）
      const { data, error } = await supabaseAdmin
        .from('task_completions')
        .insert({
          task_id: taskId,
          student_id: studentId,
          status: 'in_progress',
          start_time: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        completion: data
      });
    }
  } catch (error) {
    console.error('Task completion error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 获取任务完成记录
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');
    const studentId = searchParams.get('studentId');

    if (!studentId) {
      return NextResponse.json(
        { error: '缺少学生ID参数' },
        { status: 400 }
      );
    }

    let query = supabaseAdmin
      .from('task_completions')
      .select('*')
      .eq('student_id', studentId);

    // 如果指定了taskId，则只查询该任务
    if (taskId) {
      query = query.eq('task_id', parseInt(taskId));
    }

    const { data, error } = await query.order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ completions: data || [] });
  } catch (error) {
    console.error('Task completions GET error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// ==================== 韧性指标计算函数 ====================

/**
 * 自动计算并保存韧性指标
 */
async function calculateResilienceMetrics(studentId: string, taskId: number) {
  // 1. 获取该学生在该任务下的所有对话记录
  const { data: conversations, error } = await supabaseAdmin
    .from('conversations')
    .select('*')
    .eq('student_id', studentId)
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });

  if (error || !conversations || conversations.length === 0) {
    return;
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
  const { error: upsertError } = await supabaseAdmin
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
    });

  if (upsertError) {
    console.error('保存韧性指标失败:', upsertError);
    throw upsertError;
  }

  console.log(`✅ 韧性指标计算完成: 学生${studentId}, 任务${taskId}, 得分${finalScore}`);
}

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
 */
function normalizeScore(value: number, maxValue: number): number {
  return Math.min(value / maxValue, 1);
}
