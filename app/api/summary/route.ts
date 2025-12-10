import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { solveMathProblem } from '@/lib/siliconflow';

// 生成练习总结
export async function POST(request: NextRequest) {
  try {
    const { taskId, studentId } = await request.json();

    if (!taskId || !studentId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 1. 获取任务信息
    const { data: task } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .single();

    if (!task) {
      return NextResponse.json(
        { error: '任务不存在' },
        { status: 404 }
      );
    }

    // 2. 获取所有对话记录
    const { data: conversations } = await supabaseAdmin
      .from('conversations')
      .select('*')
      .eq('task_id', taskId)
      .eq('student_id', studentId)
      .order('created_at', { ascending: true });

    if (!conversations || conversations.length === 0) {
      return NextResponse.json(
        { error: '没有对话记录' },
        { status: 400 }
      );
    }

    // 3. 构建对话历史文本
    const dialogueHistory = conversations
      .map(conv => {
        const role = conv.message_type === 'student' ? '学生' : 'AI导师';
        return `${role}: ${conv.content}`;
      })
      .join('\n\n');

    // 4. 计算统计数据
    const studentMessages = conversations.filter(c => c.message_type === 'student');
    const aiMessages = conversations.filter(c => c.message_type === 'ai');
    const textInputCount = conversations.filter(c => c.input_method === 'text').length;
    const voiceInputCount = conversations.filter(c => c.input_method === 'voice').length;

    // 5. 构建总结提示词
    const summaryPrompt = `你是一位专业的数学教育评估专家。请根据以下学生的练习对话记录，生成一份简洁而专业的学习总结报告。

【题目信息】
题目：${task.title}
题目内容：${task.problem_text || '（无详细内容）'}

【对话统计】
- 对话轮数：${studentMessages.length} 轮（学生发言次数）
- 总消息数：${conversations.length} 条（含AI回复）
- 文字输入：${textInputCount} 次
- 语音输入：${voiceInputCount} 次

【完整对话记录】
${dialogueHistory}

【总结要求】
请从以下几个维度生成总结（控制在300字以内）：

1. **学习表现**：评价学生的思考过程、解题思路是否清晰
2. **知识掌握**：分析学生对相关知识点的掌握情况
3. **优点与亮点**：指出学生做得好的地方
4. **改进建议**：提出1-2条具体的学习建议
5. **鼓励语**：给予积极的鼓励和展望

请用温暖、鼓励的语气，避免过于学术化的表达。直接输出总结内容，不要添加"总结报告"等标题。`;

    // 6. 调用AI生成总结
    const aiResponse = await solveMathProblem(summaryPrompt);
    
    if (!aiResponse.success || !aiResponse.content) {
      return NextResponse.json(
        { error: aiResponse.error || '生成总结失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      summary: aiResponse.content,
      statistics: {
        totalMessages: studentMessages.length, // 对话轮数（学生发言次数）
        studentMessages: studentMessages.length,
        aiMessages: aiMessages.length,
        textInputCount,
        voiceInputCount
      }
    });
  } catch (error) {
    console.error('Generate summary error:', error);
    return NextResponse.json(
      { error: '生成总结失败' },
      { status: 500 }
    );
  }
}
