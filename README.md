# 🧮 MathDial Agent - 数学对话学习系统

基于 AI 的智能数学学习辅助系统，支持拍照识别、公式编辑、语音输入等多种交互方式，帮助学生通过对话式学习掌握数学知识。

## ✨ 核心特性

- 🤖 **AI 对话辅导** - 实时互动式数学问题解答
- 📸 **拍照识别公式** - 支持手写/印刷体数学题目识别
- ⌨️ **可视化公式编辑器** - 所见即所得的数学公式输入
- 🎤 **语音输入** - 快速表达问题和思路
- 📊 **学习韧性评估** - 自动记录学习时长和对话轮次
- 📝 **练习总结生成** - AI 自动生成学习总结报告

## 🚀 快速开始

### 1. 环境准备

```bash
# 克隆项目
git clone <repository-url>
cd mathdial-agent-new

# 安装依赖
npm install
```

### 2. 配置环境变量

复制 `.env.local.example` 为 `.env.local`，填入配置：

```bash
# Supabase 配置
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_key

# 硅基流动 API 配置
NEXT_PUBLIC_SILICONFLOW_API_KEY=sk-your-key
```

### 3. 数据库配置

1. 在 [Supabase](https://supabase.com) 创建项目
2. 运行 `supabase-setup.sql` 初始化数据库
3. 详细步骤参考 `数据库配置步骤.md`

### 4. 启动项目

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)

## 👥 预设账号

### 教师账号
- 账号：`MTJ2023` / 密码：`MTJ20232025`
- 账号：`ZY2025` / 密码：`ZY20251209`

详见 `账号说明.md`

## 📖 文档

- [快速开始指南](./快速开始指南.md) - 详细的功能测试流程
- [数据库配置步骤](./数据库配置步骤.md) - Supabase 数据库配置
- [Storage配置步骤](./Storage配置步骤.md) - 文件存储配置
- [硅基流动集成文档](./硅基流动集成文档.md) - OCR 和 AI 接口集成
- [硅基流动模型说明](./硅基流动模型说明.md) - 可用模型列表
- [练习总结功能说明](./练习总结功能说明.md) - 总结生成功能

## 🛠️ 技术栈

- **框架**: Next.js 16 (App Router)
- **UI 库**: Ant Design 6.x
- **数据库**: Supabase (PostgreSQL)
- **AI 服务**: 硅基流动 (OCR + LLM)
- **公式渲染**: KaTeX + MathLive
- **语言**: TypeScript

## 📦 项目结构

```
mathdial-agent-new/
├── app/                      # Next.js App Router 页面
│   ├── api/                  # API 路由
│   ├── login/                # 登录页
│   ├── teacher/              # 教师端
│   └── student/              # 学生端
├── components/               # 可复用组件
│   ├── VisualMathEditor.tsx  # 可视化公式编辑器
│   ├── MathImageUpload.tsx   # 拍照识别组件
│   └── MathRenderer.tsx      # 公式渲染组件
├── lib/                      # 工具函数
│   ├── supabase.ts           # Supabase 客户端
│   └── siliconflow.ts        # 硅基流动 API
├── supabase-setup.sql        # 数据库初始化脚本
└── *.md                      # 文档
```

## 🎯 主要功能

### 教师端
- ✅ 任务管理（创建/发布/查看/删除）
- ✅ 拍照识别快速录入题目
- ✅ 查看学生完成情况
- ✅ 学习韧性数据分析
- ✅ 导出学习报告

### 学生端
- ✅ 任务列表与详情查看
- ✅ AI 对话式解题辅导
- ✅ 拍照提交手写答案
- ✅ 可视化公式编辑器
- ✅ 语音输入功能
- ✅ 练习总结自动生成

## 💡 使用建议

### 教师端
- 使用拍照识别快速录入试卷题目
- 复杂公式拍照识别，简单公式手动编辑
- 识别后检查并修正，确保准确性

### 学生端
- 草稿纸计算完成后拍照提交
- 遇到不会的公式用拍照识别学习
- 简单回答用语音输入节省时间

## 📊 成本估算

- **OCR 识别**: ¥0.002/次
- **AI 对话**: ¥0.0003/次
- **月度成本**: 150学生×20次 ≈ ¥6-10/月

新用户赠送免费额度，足够测试使用！

## 🔧 开发命令

```bash
# 开发模式
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm run start

# 代码检查
npm run lint
```

## 📝 License

MIT

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
