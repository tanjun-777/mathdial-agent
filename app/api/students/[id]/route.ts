import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// 更新学生信息
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { username, name, password, dialogue_mode } = await request.json();
    const { id } = await params;

    if (!username || !name) {
      return NextResponse.json(
        { error: '学号和姓名不能为空' },
        { status: 400 }
      );
    }

    // 检查学号是否被其他学生占用
    const { data: existingUser } = await supabaseAdmin
      .from('user_profiles')
      .select('id')
      .eq('username', username)
      .neq('id', id)
      .single();

    if (existingUser) {
      return NextResponse.json(
        { error: '该学号已被其他学生使用' },
        { status: 400 }
      );
    }

    // 构建更新对象
    const updateData: {
      username: string;
      name: string;
      dialogue_mode: string;
      password?: string;
    } = {
      username,
      name,
      dialogue_mode
    };

    // 如果提供了新密码，则更新密码
    if (password && password.trim()) {
      updateData.password = password;
    }

    const { data, error } = await supabaseAdmin
      .from('user_profiles')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Update error:', error);
      return NextResponse.json(
        { error: `更新失败: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      student: data
    });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 删除学生
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 删除学生（会级联删除相关对话记录，如果数据库配置了级联删除）
    const { error } = await supabaseAdmin
      .from('user_profiles')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Delete error:', error);
      return NextResponse.json(
        { error: `删除失败: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
