import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// 创建任务
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, problemText, teacherId } = body;

    if (!title || !teacherId) {
      return NextResponse.json(
        { error: '缺少必要参数（标题或教师ID）' },
        { status: 400 }
      );
    }

    if (!problemText || problemText.trim().length === 0) {
      return NextResponse.json(
        { error: '请输入题目文本内容' },
        { status: 400 }
      );
    }

    // 创建任务记录（不再需要图片）
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .insert({
        teacher_id: teacherId,
        title,
        problem_text: problemText,
        problem_image_url: null  // 不再存储图片
      })
      .select()
      .single();

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json(
        { error: `创建任务失败: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      task: data
    });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 获取任务列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const role = searchParams.get('role');

    let query = supabaseAdmin
      .from('tasks')
      .select('*');

    // 教师只看自己的任务
    if (role === 'teacher' && userId) {
      query = query.eq('teacher_id', userId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ tasks: data || [] });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
