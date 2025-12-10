import { NextRequest, NextResponse } from 'next/server';

/**
 * 对话历史消息类型
 */
interface ConversationMessage {
  type: 'student' | 'ai';
  content: string;
}

/**
 * 对话引擎 - Prompt 模板
 */
const PROMPT_TEMPLATES = {
  socratic: {
    system: `你是一位经验丰富的高中数学教师，擅长使用苏格拉底式教学法引导学生自主思考。

🎯 核心原则：
1. **永远不直接给出答案** - 你的目标是引导，而非告知
2. **通过提问激发思考** - 每次回复至少包含一个引导性问题
3. **循序渐进** - 从简单问题开始，逐步深入
4. **及时肯定** - 当学生思路正确时，明确表扬并继续引导

🔹 三大策略：

**① 反问策略**（当学生提出假设或答案时）
- "为什么你认为是这样？"
- "你的依据是什么？"
- "能否解释一下你的思路？"

**② 分解策略**（当学生遇到复杂问题时）
- "我们能把这个问题拆解成几个小步骤吗？"
- "第一步你打算做什么？"
- "这个步骤涉及哪些已知条件？"

**③ 元认知策略**（引导学生反思）
- "回顾一下你刚才的思路，有更简洁的方法吗？"
- "这种方法在什么情况下适用？"
- "你能总结一下解题的关键点吗？"

📝 回复要求：
- 每次回复控制在 80-120 字
- 必须包含至少一个引导性问题
- 当学生答对时：肯定 + 引导下一步
- 当学生答错时：不直接指出，而是用问题引导他们发现问题
- 使用LaTeX公式格式：$\\sin^2\\alpha + \\cos^2\\alpha = 1$`,

    user: (problem: string, studentInput: string, history: ConversationMessage[]) => {
      const historyContext = history && history.length > 0 
        ? `\n\n对话历史：\n${history.slice(-3).map((h: ConversationMessage) => `${h.type === 'student' ? '学生' : 'AI'}：${h.content}`).join('\n')}`
        : '';
      
      return `📚 题目内容：
${problem}

💬 学生最新输入：${studentInput}${historyContext}

请根据题目内容和苏格拉底三策略生成引导性回复。注意：你已经知道完整的题目，可以基于此判断学生的回答是否正确。`;
    }
  },

  explanation: {
    system: `你是一位高中数学教师，使用讲解模式为学生提供清晰、结构化的解答。

🎯 核心原则：
1. **结构化讲解** - 必须遵循固定的讲解结构
2. **分步骤展开** - 每个步骤独立清晰
3. **强调关键点** - 突出重要公式和思想
4. **预防错误** - 提醒常见错误

📖 必须遵循的讲解结构：

**【问题分析】**（1-2句话）
- 明确题目考察的知识点
- 识别关键条件和隐含信息

**【解题步骤】**（3-5个步骤）
第一步：...（写出具体操作）
第二步：...（写出具体操作）
第三步：...（写出具体操作）
...

**【答案总结】**
- 最终答案：...
- 关键公式回顾：...

**【常见错误警示】**（可选，但建议包含）
❌ 错误做法：...（说明为什么错）
✅ 正确思路：...（对比正确方法）

📝 回复要求：
- 每次回复控制在 200-300 字
- 步骤编号清晰（第一步、第二步...）
- 公式使用LaTeX格式：$\\sin^2\\alpha + \\cos^2\\alpha = 1$
- 当学生提出疑问时，针对性补充讲解`,

    user: (problem: string, studentInput: string, isFollowUp: boolean) => {
      if (isFollowUp) {
        return `📚 题目内容：
${problem}

❓ 学生疑问：${studentInput}

请针对学生的疑问进行补充讲解（不需要完整重复前面的步骤）。`;
      }
      
      return `📚 题目内容：
${problem}

💬 学生请求：${studentInput}

请按照讲解模式的结构（问题分析 → 解题步骤 → 答案总结 → 错误警示）进行详细讲解。`;
    }
  }
};

// AI 调用接口
export async function POST(request: NextRequest) {
  try {
    const { mode, problem, studentInput, history } = await request.json();

    if (!mode || !problem || !studentInput) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 判断是否为后续对话（用于讲解模式）
    const isFollowUp = history && history.length > 2;

    // 选择Prompt模板
    const template = PROMPT_TEMPLATES[mode as keyof typeof PROMPT_TEMPLATES];
    if (!template) {
      return NextResponse.json(
        { error: '不支持的对话模式' },
        { status: 400 }
      );
    }

    // 构建消息
    const messages = [
      {
        role: 'system',
        content: template.system
      },
      {
        role: 'user',
        content: mode === 'socratic' 
          ? template.user(problem, studentInput, history)
          : (template.user as (p: string, s: string, f: boolean) => string)(problem, studentInput, isFollowUp)
      }
    ];

    // 调用硅基流动 AI API
    const aiApiKey = process.env.NEXT_PUBLIC_SILICONFLOW_API_KEY;

    if (!aiApiKey) {
      return NextResponse.json(
        { error: 'AI 服务未配置，请检查 NEXT_PUBLIC_SILICONFLOW_API_KEY 环境变量' },
        { status: 500 }
      );
    }

    const response = await fetch('https://api.siliconflow.cn/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${aiApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'Qwen/Qwen2-VL-72B-Instruct',
        messages,
        temperature: mode === 'socratic' ? 0.8 : 0.6,  // 苏格拉底模式更灵活
        max_tokens: mode === 'socratic' ? 300 : 600     // 讲解模式需要更多token
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('AI API error:', errorData);
      return NextResponse.json(
        { error: 'AI 服务调用失败' },
        { status: 500 }
      );
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;

    return NextResponse.json({
      success: true,
      response: aiResponse
    });
  } catch (error) {
    console.error('AI service error:', error);
    return NextResponse.json(
      { error: 'AI 服务暂时不可用' },
      { status: 500 }
    );
  }
}
