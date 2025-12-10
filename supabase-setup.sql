-- ================================================================
-- MathDial Agent - Supabase 数据库初始化脚本
-- 版本: v2.4
-- 说明: 在 Supabase SQL Editor 中执行此脚本
-- ================================================================

-- 1. 创建用户档案表
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(100) NOT NULL,
    name VARCHAR(50) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('teacher', 'student')),
    dialogue_mode VARCHAR(20) DEFAULT 'socratic' CHECK (dialogue_mode IN ('socratic', 'explanation')),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 2. 创建任务表
CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    teacher_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    problem_image_url TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 3. 创建对话记录表
CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    task_id INT REFERENCES tasks(id) ON DELETE CASCADE,
    student_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    dialogue_mode VARCHAR(20) NOT NULL,
    message_type VARCHAR(10) NOT NULL CHECK (message_type IN ('student', 'ai')),
    content TEXT NOT NULL,
    input_method VARCHAR(10) CHECK (input_method IN ('text', 'voice')),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 4. 创建学习韧性指标表
CREATE TABLE IF NOT EXISTS resilience_metrics (
    id SERIAL PRIMARY KEY,
    student_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    task_id INT REFERENCES tasks(id) ON DELETE CASCADE,
    persistence_duration INT,
    attempt_count INT,
    error_recovery_count INT,
    help_delay INT,
    resilience_score DECIMAL(5,2),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 5. 创建输入方式统计表
CREATE TABLE IF NOT EXISTS input_statistics (
    id SERIAL PRIMARY KEY,
    student_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    task_id INT REFERENCES tasks(id) ON DELETE CASCADE,
    text_count INT DEFAULT 0,
    voice_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 6. 创建索引
CREATE INDEX IF NOT EXISTS idx_conversations_task_id ON conversations(task_id);
CREATE INDEX IF NOT EXISTS idx_conversations_student_id ON conversations(student_id);
CREATE INDEX IF NOT EXISTS idx_tasks_teacher_id ON tasks(teacher_id);
CREATE INDEX IF NOT EXISTS idx_resilience_metrics_task_id ON resilience_metrics(task_id);
CREATE INDEX IF NOT EXISTS idx_resilience_metrics_student_id ON resilience_metrics(student_id);

-- 7. 启用行级安全 (RLS)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE resilience_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE input_statistics ENABLE ROW LEVEL SECURITY;

-- 8. 创建 RLS 策略（简化版，允许所有认证用户访问）

-- 用户档案策略
DROP POLICY IF EXISTS "Allow all access to user_profiles" ON user_profiles;
CREATE POLICY "Allow all access to user_profiles"
ON user_profiles FOR ALL
USING (true)
WITH CHECK (true);

-- 任务策略
DROP POLICY IF EXISTS "Allow all access to tasks" ON tasks;
CREATE POLICY "Allow all access to tasks"
ON tasks FOR ALL
USING (true)
WITH CHECK (true);

-- 对话记录策略
DROP POLICY IF EXISTS "Allow all access to conversations" ON conversations;
CREATE POLICY "Allow all access to conversations"
ON conversations FOR ALL
USING (true)
WITH CHECK (true);

-- 学习韧性指标策略
DROP POLICY IF EXISTS "Allow all access to resilience_metrics" ON resilience_metrics;
CREATE POLICY "Allow all access to resilience_metrics"
ON resilience_metrics FOR ALL
USING (true)
WITH CHECK (true);

-- 输入统计策略
DROP POLICY IF EXISTS "Allow all access to input_statistics" ON input_statistics;
CREATE POLICY "Allow all access to input_statistics"
ON input_statistics FOR ALL
USING (true)
WITH CHECK (true);

-- 9. 插入预设教师账号
INSERT INTO user_profiles (username, password, name, role, dialogue_mode) VALUES
('MTJ2023', 'MTJ20232025', '教师1', 'teacher', 'socratic'),
('ZY2025', 'ZY20251209', '教师2', 'teacher', 'socratic')
ON CONFLICT (username) DO NOTHING;

-- ================================================================
-- 完成！现在可以在应用中使用数据库了
-- 
-- 预设账号：
-- 教师1 - 账号：MTJ2023  密码：MTJ20232025
-- 教师2 - 账号：ZY2025   密码：ZY20251209
-- ================================================================
