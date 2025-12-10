import { createClient } from '@supabase/supabase-js';

// 从环境变量获取配置（确保在运行时访问）
function getSupabaseUrl() {
  if (typeof window !== 'undefined') {
    // 客户端：尝试从 window 或 process.env 获取
    return (
      (window as unknown as Record<string, unknown>).NEXT_PUBLIC_SUPABASE_URL as string ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      'https://blpemguuiwiuqrervxyy.supabase.co'
    );
  }
  // 服务端
  return process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://blpemguuiwiuqrervxyy.supabase.co';
}

function getSupabaseAnonKey() {
  if (typeof window !== 'undefined') {
    // 客户端：尝试从 window 或 process.env 获取
    return (
      (window as unknown as Record<string, unknown>).NEXT_PUBLIC_SUPABASE_ANON_KEY as string ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJscGVtZ3V1aXdpdXFyZXJ2eHl5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjY4ODEsImV4cCI6MjA4MDg0Mjg4MX0._BnmABT18WtW9EqrTdt2OqT79dZBPI9-7IhkwjVmgpg'
    );
  }
  // 服务端
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJscGVtZ3V1aXdpdXFyZXJ2eHl5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjY4ODEsImV4cCI6MjA4MDg0Mjg4MX0._BnmABT18WtW9EqrTdt2OqT79dZBPI9-7IhkwjVmgpg';
}

const supabaseUrl = getSupabaseUrl();
const supabaseAnonKey = getSupabaseAnonKey();

// 客户端使用（浏览器端）
export const supabase = createClient(
  supabaseUrl, 
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    }
  }
);

// 服务端使用（带 service_role 权限，仅在 API Routes 中使用）
export const supabaseAdmin = createClient(
  supabaseUrl,
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJscGVtZ3V1aXdpdXFyZXJ2eHl5Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTI2Njg4MSwiZXhwIjoyMDgwODQyODgxfQ.6RxjudAaUa5jaL2t2KWuHn55-NaPedkLiCAlyU_bvSE',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// 数据库类型定义
export interface UserProfile {
  id: string;
  username: string;
  password: string;
  name: string;
  role: 'teacher' | 'student';
  dialogue_mode: 'socratic' | 'explanation';
  created_at: string;
}

export interface Task {
  id: number;
  teacher_id: string;
  title: string;
  problem_image_url: string;
  problem_text?: string;  // 题目文本内容（支持LaTeX）
  created_at: string;
}

export interface Conversation {
  id: number;
  task_id: number;
  student_id: string;
  dialogue_mode: 'socratic' | 'explanation';
  message_type: 'student' | 'ai';
  content: string;
  input_method?: 'text' | 'voice';
  created_at: string;
}

export interface ResilienceMetrics {
  id: number;
  student_id: string;
  task_id: number;
  persistence_duration: number;
  attempt_count: number;
  error_recovery_count: number;
  help_delay: number;
  resilience_score: number;
  created_at: string;
}

export interface InputStatistics {
  id: number;
  student_id: string;
  task_id: number;
  text_count: number;
  voice_count: number;
  created_at: string;
}
