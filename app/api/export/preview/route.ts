import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    const { taskIds } = await request.json();

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json({ completions: 0, conversations: 0, students: 0 });
    }

    // 统计已完成的任务记录数
    const { count: completionsCount } = await supabaseAdmin
      .from('task_completions')
      .select('*', { count: 'exact', head: true })
      .in('task_id', taskIds)
      .eq('status', 'completed');

    // 统计对话记录数（只统计已完成任务的对话）
    const { data: completedRecords } = await supabaseAdmin
      .from('task_completions')
      .select('task_id, student_id')
      .in('task_id', taskIds)
      .eq('status', 'completed');

    let conversationsCount = 0;
    const studentsSet = new Set<string>();

    if (completedRecords && completedRecords.length > 0) {
      // 构建查询条件
      const conditions = completedRecords.map(r => 
        `(task_id.eq.${r.task_id},student_id.eq.${r.student_id})`
      );
      
      const { count: convCount } = await supabaseAdmin
        .from('conversations')
        .select('*', { count: 'exact', head: true })
        .or(conditions.join(','));

      conversationsCount = convCount || 0;

      // 统计学生数
      completedRecords.forEach(r => studentsSet.add(r.student_id));
    }

    return NextResponse.json({
      completions: completionsCount || 0,
      conversations: conversationsCount,
      students: studentsSet.size
    });
  } catch (error) {
    console.error('Preview error:', error);
    return NextResponse.json({ completions: 0, conversations: 0, students: 0 });
  }
}
