import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import ExcelJS from 'exceljs';

/**
 * 任务完成记录类型
 */
interface TaskCompletion {
  task_id: number;
  duration_minutes?: number;
  total_messages?: number;
  user_profiles: {
    dialogue_mode: string;
    id: string;
    name: string;
    username: string;
  };
  tasks: {
    id: number;
    title: string;
  };
  [key: string]: unknown;
}

// 导出数据 - 支持按对话模式或学生个人导出
export async function POST(request: NextRequest) {
  try {
    const { taskIds, dimension, exportTypes } = await request.json();

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json(
        { error: '请至少选择一个任务' },
        { status: 400 }
      );
    }

    const workbook = new ExcelJS.Workbook();

    // 获取任务信息
    const { data: tasks } = await supabaseAdmin
      .from('tasks')
      .select('id, title, created_at')
      .in('id', taskIds);

    // 获取已完成的任务记录
    const { data: completions } = await supabaseAdmin
      .from('task_completions')
      .select(`
        *,
        tasks!inner(id, title),
        user_profiles!inner(id, name, username, dialogue_mode)
      `)
      .in('task_id', taskIds)
      .eq('status', 'completed')
      .order('end_time', { ascending: false });

    if (!completions || completions.length === 0) {
      return NextResponse.json(
        { error: '所选任务暂无已完成的练习记录' },
        { status: 400 }
      );
    }

    // Sheet 1: 任务总览
    if (exportTypes.includes('completions')) {
      const overviewSheet = workbook.addWorksheet('任务总览');
      
      // 设置列
      overviewSheet.columns = [
        { header: '任务ID', key: 'task_id', width: 10 },
        { header: '任务名称', key: 'task_name', width: 25 },
        { header: '创建时间', key: 'created_at', width: 20 },
        { header: '完成人数', key: 'completion_count', width: 12 },
        { header: '平均时长(分钟)', key: 'avg_duration', width: 15 },
        { header: '平均对话轮数', key: 'avg_messages', width: 15 },
        { header: '完成率', key: 'completion_rate', width: 12 }
      ];

      // 统计每个任务的数据
      tasks?.forEach(task => {
        const taskCompletions = completions.filter((c: TaskCompletion) => c.task_id === task.id);
        const avgDuration = taskCompletions.length > 0
          ? Math.round(taskCompletions.reduce((sum: number, c: TaskCompletion) => sum + (c.duration_minutes || 0), 0) / taskCompletions.length)
          : 0;
        const avgMessages = taskCompletions.length > 0
          ? Math.round(taskCompletions.reduce((sum: number, c: TaskCompletion) => sum + (c.total_messages || 0), 0) / taskCompletions.length)
          : 0;

        overviewSheet.addRow({
          task_id: task.id,
          task_name: task.title,
          created_at: new Date(task.created_at).toLocaleString('zh-CN'),
          completion_count: taskCompletions.length,
          avg_duration: avgDuration,
          avg_messages: avgMessages,
          completion_rate: '-' // 需要学生总数才能计算
        });
      });

      // 美化表头
      styleHeader(overviewSheet);
    }

    // 根据维度导出
    if (dimension === 'dialogueMode') {
      await exportByDialogueMode(workbook, completions);
    } else {
      await exportByStudent(workbook, completions);
    }

    // 导出对话记录
    if (exportTypes.includes('conversations')) {
      await exportConversations(workbook, completions);
    }

    // 导出学习韧性指标
    if (exportTypes.includes('resilience')) {
      await exportResilience(workbook, taskIds);
    }

    // 导出输入方式统计
    if (exportTypes.includes('inputStats')) {
      await exportInputStats(workbook, taskIds);
    }

    // 生成 Excel 文件
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename=mathdial_export_${Date.now()}.xlsx`
      }
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: '数据导出失败' },
      { status: 500 }
    );
  }
}

// 按对话模式导出
async function exportByDialogueMode(workbook: ExcelJS.Workbook, completions: TaskCompletion[]) {
  const sheet = workbook.addWorksheet('任务-对话模式分析');

  sheet.columns = [
    { header: '任务名称', key: 'task_name', width: 25 },
    { header: '对话模式', key: 'dialogue_mode', width: 15 },
    { header: '学生姓名', key: 'student_name', width: 15 },
    { header: '学生账号', key: 'student_username', width: 15 },
    { header: '开始时间', key: 'start_time', width: 20 },
    { header: '结束时间', key: 'end_time', width: 20 },
    { header: '练习时长(分钟)', key: 'duration', width: 15 },
    { header: '对话轮数', key: 'messages', width: 12 },
    { header: '练习总结', key: 'summary', width: 50 }
  ];

  // 按任务和对话模式分组
  const socraticData = completions.filter((c: TaskCompletion) => c.user_profiles.dialogue_mode === 'socratic');
  const explanationData = completions.filter((c: TaskCompletion) => c.user_profiles.dialogue_mode === 'explanation');

  // 添加苏格拉底模式数据
  if (socraticData.length > 0) {
    sheet.addRow({ task_name: '【苏格拉底模式】', dialogue_mode: '', student_name: '', student_username: '', start_time: '', end_time: '', duration: '', messages: '', summary: '' });
    socraticData.forEach((c: TaskCompletion) => {
      sheet.addRow({
        task_name: c.tasks.title,
        dialogue_mode: '🔹 苏格拉底模式',
        student_name: c.user_profiles.name,
        student_username: c.user_profiles.username,
        start_time: new Date(c.start_time as string).toLocaleString('zh-CN'),
        end_time: c.end_time ? new Date(c.end_time as string).toLocaleString('zh-CN') : '-',
        duration: c.duration_minutes || 0,
        messages: c.total_messages || 0,
        summary: c.summary || '-'
      });
    });
  }

  // 添加讲解模式数据
  if (explanationData.length > 0) {
    sheet.addRow({ task_name: '', dialogue_mode: '', student_name: '', student_username: '', start_time: '', end_time: '', duration: '', messages: '', summary: '' });
    sheet.addRow({ task_name: '【讲解模式】', dialogue_mode: '', student_name: '', student_username: '', start_time: '', end_time: '', duration: '', messages: '', summary: '' });
    explanationData.forEach((c: TaskCompletion) => {
      sheet.addRow({
        task_name: c.tasks.title,
        dialogue_mode: '💡 讲解模式',
        student_name: c.user_profiles.name,
        student_username: c.user_profiles.username,
        start_time: new Date(c.start_time as string).toLocaleString('zh-CN'),
        end_time: c.end_time ? new Date(c.end_time as string).toLocaleString('zh-CN') : '-',
        duration: c.duration_minutes || 0,
        messages: c.total_messages || 0,
        summary: c.summary || '-'
      });
    });
  }

  styleHeader(sheet);
}

// 按学生个人导出
async function exportByStudent(workbook: ExcelJS.Workbook, completions: TaskCompletion[]) {
  const sheet = workbook.addWorksheet('学生详细表现');

  sheet.columns = [
    { header: '学生姓名', key: 'student_name', width: 15 },
    { header: '学生账号', key: 'student_username', width: 15 },
    { header: '对话模式', key: 'dialogue_mode', width: 15 },
    { header: '任务名称', key: 'task_name', width: 25 },
    { header: '开始时间', key: 'start_time', width: 20 },
    { header: '结束时间', key: 'end_time', width: 20 },
    { header: '练习时长(分钟)', key: 'duration', width: 15 },
    { header: '对话轮数', key: 'messages', width: 12 },
    { header: '练习总结', key: 'summary', width: 50 }
  ];

  // 按学生分组
  const studentMap = new Map<string, TaskCompletion[]>();
  completions.forEach((c: TaskCompletion) => {
    const studentId = c.student_id as string;
    if (!studentMap.has(studentId)) {
      studentMap.set(studentId, []);
    }
    studentMap.get(studentId)!.push(c);
  });

  // 按学生添加数据
  studentMap.forEach((studentCompletions, studentId) => {
    const firstRecord = studentCompletions[0];
    
    // 添加学生标题行
    sheet.addRow({ 
      student_name: `【${firstRecord.user_profiles.name}】`, 
      student_username: firstRecord.user_profiles.username,
      dialogue_mode: firstRecord.user_profiles.dialogue_mode === 'socratic' ? '🔹 苏格拉底模式' : '💡 讲解模式',
      task_name: '', 
      start_time: '', 
      end_time: '', 
      duration: '', 
      messages: '', 
      summary: '' 
    });

    // 添加该学生的所有任务记录
    studentCompletions.forEach((c: TaskCompletion) => {
      sheet.addRow({
        student_name: c.user_profiles.name,
        student_username: c.user_profiles.username,
        dialogue_mode: c.user_profiles.dialogue_mode === 'socratic' ? '🔹 苏格拉底模式' : '💡 讲解模式',
        task_name: c.tasks.title,
        start_time: new Date(c.start_time as string).toLocaleString('zh-CN'),
        end_time: c.end_time ? new Date(c.end_time as string).toLocaleString('zh-CN') : '-',
        duration: c.duration_minutes || 0,
        messages: c.total_messages || 0,
        summary: c.summary || '-'
      });
    });

    // 添加空行分隔
    sheet.addRow({});
  });

  styleHeader(sheet);
}

// 导出完整对话记录
async function exportConversations(workbook: ExcelJS.Workbook, completions: TaskCompletion[]) {
  const sheet = workbook.addWorksheet('完整对话记录');

  sheet.columns = [
    { header: '任务名称', key: 'task_name', width: 20 },
    { header: '学生姓名', key: 'student_name', width: 15 },
    { header: '对话模式', key: 'dialogue_mode', width: 12 },
    { header: '消息类型', key: 'message_type', width: 10 },
    { header: '内容', key: 'content', width: 60 },
    { header: '输入方式', key: 'input_method', width: 10 },
    { header: '时间', key: 'created_at', width: 20 }
  ];

  // 获取所有已完成任务的对话记录
  for (const completion of completions) {
    const { data: conversations } = await supabaseAdmin
      .from('conversations')
      .select('*')
      .eq('task_id', completion.task_id)
      .eq('student_id', completion.student_id)
      .order('created_at', { ascending: true });

    conversations?.forEach((conv: Record<string, unknown>) => {
      sheet.addRow({
        task_name: completion.tasks.title,
        student_name: completion.user_profiles.name,
        dialogue_mode: conv.dialogue_mode === 'socratic' ? '🔹 苏格拉底' : '💡 讲解',
        message_type: conv.message_type === 'student' ? '👤 学生' : '🤖 AI',
        content: conv.content,
        input_method: conv.input_method === 'text' ? '⌨️ 文本' : conv.input_method === 'voice' ? '🎤 语音' : '-',
        created_at: new Date(conv.created_at as string).toLocaleString('zh-CN')
      });
    });
  }

  styleHeader(sheet);
}

// 导出学习韧性指标
async function exportResilience(workbook: ExcelJS.Workbook, taskIds: number[]) {
  const { data: metrics } = await supabaseAdmin
    .from('resilience_metrics')
    .select(`
      *,
      tasks!inner(title),
      user_profiles!inner(name, username)
    `)
    .in('task_id', taskIds);

  if (!metrics || metrics.length === 0) return;

  const sheet = workbook.addWorksheet('学习韧性指标');
  sheet.columns = [
    { header: '任务名称', key: 'task_name', width: 20 },
    { header: '学生姓名', key: 'student_name', width: 15 },
    { header: '学生账号', key: 'student_username', width: 15 },
    { header: '坚持时长(分钟)', key: 'persistence', width: 15 },
    { header: '尝试次数', key: 'attempts', width: 12 },
    { header: '错误后继续', key: 'recovery', width: 12 },
    { header: '求助延迟(分钟)', key: 'help_delay', width: 15 },
    { header: '韧性得分', key: 'score', width: 12 }
  ];

  metrics.forEach((metric: Record<string, unknown>) => {
    const tasks = metric.tasks as { title?: string } | undefined;
    const userProfiles = metric.user_profiles as { name?: string; username?: string } | undefined;
    
    sheet.addRow({
      task_name: tasks?.title || '',
      student_name: userProfiles?.name || '',
      student_username: userProfiles?.username || '',
      persistence: Math.floor((metric.persistence_duration as number) / 60),
      attempts: metric.attempt_count,
      recovery: metric.error_recovery_count,
      help_delay: Math.floor((metric.help_delay as number) / 60),
      score: metric.resilience_score
    });
  });

  styleHeader(sheet);
}

// 导出输入方式统计
async function exportInputStats(workbook: ExcelJS.Workbook, taskIds: number[]) {
  const { data: statistics } = await supabaseAdmin
    .from('input_statistics')
    .select(`
      *,
      tasks!inner(title),
      user_profiles!inner(name, username)
    `)
    .in('task_id', taskIds);

  if (!statistics || statistics.length === 0) return;

  const sheet = workbook.addWorksheet('输入方式统计');
  sheet.columns = [
    { header: '任务名称', key: 'task_name', width: 20 },
    { header: '学生姓名', key: 'student_name', width: 15 },
    { header: '学生账号', key: 'student_username', width: 15 },
    { header: '文本输入次数', key: 'text_count', width: 15 },
    { header: '语音输入次数', key: 'voice_count', width: 15 },
    { header: '文本占比', key: 'text_ratio', width: 12 },
    { header: '语音占比', key: 'voice_ratio', width: 12 }
  ];

  statistics.forEach((stat: Record<string, unknown>) => {
    const tasks = stat.tasks as { title?: string } | undefined;
    const userProfiles = stat.user_profiles as { name?: string; username?: string } | undefined;
    const textCount = stat.text_count as number;
    const voiceCount = stat.voice_count as number;
    const total = textCount + voiceCount;
    
    sheet.addRow({
      task_name: tasks?.title || '',
      student_name: userProfiles?.name || '',
      student_username: userProfiles?.username || '',
      text_count: textCount,
      voice_count: voiceCount,
      text_ratio: total > 0 ? `${((textCount / total) * 100).toFixed(1)}%` : '-',
      voice_ratio: total > 0 ? `${((voiceCount / total) * 100).toFixed(1)}%` : '-'
    });
  });

  styleHeader(sheet);
}

// 美化表头样式
function styleHeader(sheet: ExcelJS.Worksheet) {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1890FF' }
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 25;

  // 冻结首行
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];

  // 设置边框
  sheet.eachRow((row, rowNumber) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
  });
}
