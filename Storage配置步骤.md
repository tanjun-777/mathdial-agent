# 🗂️ Supabase Storage 配置步骤

## 📋 配置存储桶（Bucket）

任务图片需要上传到 Supabase Storage，需要先创建存储桶。

---

## 🔧 配置步骤

### 第 1 步：访问 Storage 控制台

1. 登录 Supabase：https://supabase.com/dashboard
2. 选择项目：`blpemguuiwiuqrervxyy`
3. 左侧菜单 → **Storage**

### 第 2 步：创建新存储桶

1. 点击右上角 **New bucket** 按钮
2. 填写信息：
   - **Name**: `task-images`
   - **Public bucket**: ✅ **勾选**（允许公开访问）
   - **File size limit**: 留空或设置 `10MB`
   - **Allowed MIME types**: 留空或填写 `image/*,application/pdf`

3. 点击 **Create bucket**

### 第 3 步：配置存储桶策略（Policies）

1. 点击刚创建的 `task-images` 存储桶
2. 点击 **Policies** 标签
3. 点击 **New Policy** → **For full customization**
4. 添加以下策略：

#### 策略 1：允许所有人上传（INSERT）

```sql
CREATE POLICY "Allow authenticated uploads"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'task-images');
```

或者简化版（允许所有人）：

```sql
CREATE POLICY "Allow all uploads"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'task-images');
```

#### 策略 2：允许所有人读取（SELECT）

```sql
CREATE POLICY "Allow public access"
ON storage.objects FOR SELECT
USING (bucket_id = 'task-images');
```

#### 策略 3：允许删除文件（DELETE）

```sql
CREATE POLICY "Allow authenticated deletes"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'task-images');
```

### 第 4 步：验证配置

在浏览器中测试上传功能：
1. 访问教师端：http://localhost:3000/teacher/tasks
2. 点击"发布任务"
3. 上传图片文件
4. 应该上传成功

---

## ⚠️ 临时解决方案

**如果暂时无法配置 Storage**，系统已自动使用占位图片：

- 当文件上传失败时，会自动使用在线占位图片
- 任务仍然可以正常创建
- 占位图片格式：`https://via.placeholder.com/600x400/667eea/ffffff?text=任务标题`

---

## 🐛 常见问题

### 问题 1：上传失败 "Bucket not found"
**解决**：检查存储桶名称是否为 `task-images`

### 问题 2：上传失败 "Policy violation"
**解决**：按照上述步骤配置存储策略

### 问题 3：文件上传成功但无法访问
**解决**：确保勾选了 **Public bucket**

---

## ✅ 配置完成标志

- ✅ 存储桶 `task-images` 已创建
- ✅ 存储桶设置为 Public
- ✅ 上传、读取、删除策略已配置
- ✅ 测试上传成功

---

## 📝 快速 SQL 配置（可选）

如果您熟悉 SQL，可以直接在 SQL Editor 中运行：

```sql
-- 创建存储桶（如果不存在）
INSERT INTO storage.buckets (id, name, public)
VALUES ('task-images', 'task-images', true)
ON CONFLICT (id) DO NOTHING;

-- 配置策略
CREATE POLICY IF NOT EXISTS "Allow all uploads"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'task-images');

CREATE POLICY IF NOT EXISTS "Allow public access"
ON storage.objects FOR SELECT
USING (bucket_id = 'task-images');

CREATE POLICY IF NOT EXISTS "Allow authenticated deletes"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'task-images');
```

---

## 🎯 推荐配置顺序

1. ✅ 先配置数据库表（`supabase-setup.sql`）
2. ✅ 再配置存储桶（本文档）
3. ✅ 最后测试完整功能
