import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// 简单的密码验证（实际项目应使用 bcrypt 等加密）
export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: '请输入账号和密码' },
        { status: 400 }
      );
    }

    // 从数据库查询用户
    const { data: user, error } = await supabaseAdmin
      .from('user_profiles')
      .select('*')
      .eq('username', username)
      .single();

    if (error || !user) {
      return NextResponse.json(
        { success: false, error: '账号不存在' },
        { status: 401 }
      );
    }

    // 验证密码（注意：实际项目中密码应该加密存储）
    if (user.password !== password) {
      return NextResponse.json(
        { success: false, error: '密码错误' },
        { status: 401 }
      );
    }

    // 登录成功，返回用户信息（不包含密码）
    const { password: _password, ...userInfo } = user;

    return NextResponse.json({
      success: true,
      user: userInfo
    });
  } catch (error) {
    console.error('登录错误:', error);
    return NextResponse.json(
      { success: false, error: '服务器错误' },
      { status: 500 }
    );
  }
}
