import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// 创建对话消息
export async function POST(request: NextRequest) {
  try {
    const { taskId, studentId, dialogueMode, messageType, content, inputMethod } = await request.json();

    if (!taskId || !studentId || !dialogueMode || !messageType || !content) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 1. 保存对话记录
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .insert({
        task_id: taskId,
        student_id: studentId,
        dialogue_mode: dialogueMode,
        message_type: messageType,
        content,
        input_method: inputMethod
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // 2. 如果是学生消息，更新输入方式统计
    if (messageType === 'student' && inputMethod) {
      await updateInputStatistics(studentId, taskId, inputMethod);
    }

    return NextResponse.json({
      success: true,
      conversation: data
    });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

/**
 * 更新输入方式统计
 */
async function updateInputStatistics(studentId: string, taskId: number, inputMethod: string) {
  try {
    // 查询是否已有记录
    const { data: existing } = await supabaseAdmin
      .from('input_statistics')
      .select('*')
      .eq('student_id', studentId)
      .eq('task_id', taskId)
      .single();

    if (existing) {
      // 更新计数
      const updateData = inputMethod === 'text'
        ? { text_count: existing.text_count + 1 }
        : { voice_count: existing.voice_count + 1 };

      await supabaseAdmin
        .from('input_statistics')
        .update(updateData)
        .eq('id', existing.id);
    } else {
      // 创建新记录
      await supabaseAdmin
        .from('input_statistics')
        .insert({
          student_id: studentId,
          task_id: taskId,
          text_count: inputMethod === 'text' ? 1 : 0,
          voice_count: inputMethod === 'voice' ? 1 : 0
        });
    }
  } catch (error) {
    console.error('更新输入统计失败:', error);
    // 不抛出错误，避免影响主流程
  }
}

// 获取对话历史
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
      .from('conversations')
      .select('*')
      .eq('student_id', studentId);

    // 如果指定了taskId，则只查询该任务的对话
    if (taskId) {
      query = query.eq('task_id', parseInt(taskId));
    }

    const { data, error } = await query.order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ conversations: data || [] });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
