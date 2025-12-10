import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// 添加学生（单个或批量）
export async function POST(request: NextRequest) {
  try {
    const { students } = await request.json();

    if (!students || !Array.isArray(students) || students.length === 0) {
      return NextResponse.json(
        { error: '缺少学生数据' },
        { status: 400 }
      );
    }

    // 验证每个学生的必填字段
    for (const student of students) {
      if (!student.username || !student.name || !student.password) {
        return NextResponse.json(
          { error: '学生信息不完整（需要学号、姓名、密码）' },
          { status: 400 }
        );
      }
    }

    // 检查学号是否已存在
    const usernames = students.map(s => s.username);
    const { data: existingUsers } = await supabaseAdmin
      .from('user_profiles')
      .select('username')
      .in('username', usernames);

    if (existingUsers && existingUsers.length > 0) {
      const existingUsernames = existingUsers.map(u => u.username).join(', ');
      return NextResponse.json(
        { error: `以下学号已存在: ${existingUsernames}` },
        { status: 400 }
      );
    }

    // 批量插入学生
    const studentsToInsert = students.map(s => ({
      username: s.username,
      name: s.name,
      password: s.password,
      role: 'student',
      dialogue_mode: s.dialogue_mode || 'socratic'
    }));

    const { data, error } = await supabaseAdmin
      .from('user_profiles')
      .insert(studentsToInsert)
      .select();

    if (error) {
      console.error('Insert error:', error);
      return NextResponse.json(
        { error: `添加失败: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      count: data.length,
      students: data
    });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 获取学生列表
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('user_profiles')
      .select('*')
      .eq('role', 'student')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ students: data || [] });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 更新学生对话模式
export async function PATCH(request: NextRequest) {
  try {
    const { studentId, dialogueMode } = await request.json();

    if (!studentId || !dialogueMode) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('user_profiles')
      .update({ dialogue_mode: dialogueMode })
      .eq('id', studentId)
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
      student: data
    });
  } catch {
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
