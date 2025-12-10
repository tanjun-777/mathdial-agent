import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    // 1. 获取学生总数
    const { count: studentCount } = await supabaseAdmin
      .from('user_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'student');

    // 2. 获取任务总数
    const { count: taskCount } = await supabaseAdmin
      .from('tasks')
      .select('*', { count: 'exact', head: true });

    // 3. 获取对话总数
    const { count: dialogueCount } = await supabaseAdmin
      .from('conversations')
      .select('*', { count: 'exact', head: true });

    // 4. 计算平均韧性得分
    const { data: resilienceData } = await supabaseAdmin
      .from('resilience_metrics')
      .select('resilience_score');

    let avgResilienceScore = 0;
    if (resilienceData && resilienceData.length > 0) {
      const total = resilienceData.reduce((sum, d) => sum + (d.resilience_score || 0), 0);
      avgResilienceScore = total / resilienceData.length;
    }

    // 5. 获取输入方式统计
    const { data: inputStats } = await supabaseAdmin
      .from('input_statistics')
      .select('text_count, voice_count');

    let totalText = 0;
    let totalVoice = 0;
    if (inputStats) {
      totalText = inputStats.reduce((sum, s) => sum + (s.text_count || 0), 0);
      totalVoice = inputStats.reduce((sum, s) => sum + (s.voice_count || 0), 0);
    }

    // 6. 获取对话模式分布
    const { data: students } = await supabaseAdmin
      .from('user_profiles')
      .select('dialogue_mode')
      .eq('role', 'student');

    let socraticCount = 0;
    let explanationCount = 0;
    if (students) {
      socraticCount = students.filter(s => s.dialogue_mode === 'socratic').length;
      explanationCount = students.filter(s => s.dialogue_mode === 'explanation').length;
    }

    // 7. 获取韧性指标详情（最近10条）
    const { data: recentResilience } = await supabaseAdmin
      .from('resilience_metrics')
      .select(`
        *,
        user_profiles!resilience_metrics_student_id_fkey (name, username),
        tasks!resilience_metrics_task_id_fkey (title)
      `)
      .order('created_at', { ascending: false })
      .limit(10);

    return NextResponse.json({
      success: true,
      stats: {
        totalStudents: studentCount || 0,
        totalTasks: taskCount || 0,
        totalDialogues: dialogueCount || 0,
        avgResilienceScore: Math.round(avgResilienceScore * 10) / 10,
        inputStats: {
          text: totalText,
          voice: totalVoice,
          textPercent: totalText + totalVoice > 0 
            ? Math.round((totalText / (totalText + totalVoice)) * 100) 
            : 0,
          voicePercent: totalText + totalVoice > 0 
            ? Math.round((totalVoice / (totalText + totalVoice)) * 100) 
            : 0
        },
        modeDistribution: {
          socratic: socraticCount,
          explanation: explanationCount
        },
        recentResilience: recentResilience || []
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json(
      { error: '获取统计数据失败' },
      { status: 500 }
    );
  }
}
