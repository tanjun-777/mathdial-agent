import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

/**
 * 根据任务ID获取详细统计数据
 * GET /api/analytics/task?taskId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');

    if (!taskId) {
      return NextResponse.json(
        { error: '缺少任务ID参数' },
        { status: 400 }
      );
    }

    const taskIdNum = parseInt(taskId);

    // 1. 获取任务信息
    const { data: task } = await supabaseAdmin
      .from('tasks')
      .select('id, title, created_at')
      .eq('id', taskIdNum)
      .single();

    if (!task) {
      return NextResponse.json(
        { error: '任务不存在' },
        { status: 404 }
      );
    }

    // 2. 获取所有学生
    const { data: allStudents } = await supabaseAdmin
      .from('user_profiles')
      .select('id, name, username, dialogue_mode')
      .eq('role', 'student');

    const totalStudents = allStudents?.length || 0;

    // 3. 获取该任务的已完成记录
    const { data: completions } = await supabaseAdmin
      .from('task_completions')
      .select(`
        *,
        user_profiles!inner(id, name, username, dialogue_mode)
      `)
      .eq('task_id', taskIdNum)
      .eq('status', 'completed');

    const completedStudentIds = new Set(completions?.map(c => c.student_id) || []);
    const completedCount = completedStudentIds.size;

    // 4. 计算未完成学生名单
    const uncompletedStudents = allStudents?.filter(s => !completedStudentIds.has(s.id)) || [];

    // 5. 获取该任务的对话总数（只统计已完成学生的对话，按模式分组）
    let socraticDialogues = 0;
    let explanationDialogues = 0;

    if (completedStudentIds.size > 0) {
      const { data: conversations } = await supabaseAdmin
        .from('conversations')
        .select('dialogue_mode, student_id')
        .eq('task_id', taskIdNum)
        .in('student_id', Array.from(completedStudentIds));

      if (conversations) {
        socraticDialogues = conversations.filter(c => c.dialogue_mode === 'socratic').length;
        explanationDialogues = conversations.filter(c => c.dialogue_mode === 'explanation').length;
      }
    }

    // 6. 获取该任务的韧性指标（只显示已完成的学生）
    const { data: resilienceMetrics } = await supabaseAdmin
      .from('resilience_metrics')
      .select(`
        *,
        user_profiles!resilience_metrics_student_id_fkey(name, username, dialogue_mode)
      `)
      .eq('task_id', taskIdNum)
      .order('created_at', { ascending: false });

    // 过滤：只显示已完成该任务的学生的韧性记录
    const filteredMetrics = resilienceMetrics?.filter(m => 
      completedStudentIds.has(m.student_id)
    ) || [];

    return NextResponse.json({
      success: true,
      task: {
        id: task.id,
        title: task.title,
        createdAt: task.created_at
      },
      stats: {
        totalStudents,
        completedCount,
        completionRate: totalStudents > 0 
          ? Math.round((completedCount / totalStudents) * 100) 
          : 0,
        socraticDialogues,
        explanationDialogues,
        uncompletedStudents: uncompletedStudents.map(s => ({
          id: s.id,
          name: s.name,
          username: s.username,
          dialogueMode: s.dialogue_mode
        })),
        resilienceMetrics: filteredMetrics.map(m => ({
          id: m.id,
          studentName: m.user_profiles?.name,
          studentUsername: m.user_profiles?.username,
          dialogueMode: m.user_profiles?.dialogue_mode,
          resilienceScore: m.resilience_score,
          persistenceDuration: m.persistence_duration,
          attemptCount: m.attempt_count,
          errorRecoveryCount: m.error_recovery_count,
          helpDelay: m.help_delay,
          createdAt: m.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Task analytics error:', error);
    return NextResponse.json(
      { error: '获取统计数据失败' },
      { status: 500 }
    );
  }
}
