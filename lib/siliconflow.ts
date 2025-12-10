/**
 * 硅基流动 API 封装
 * 提供 OCR 识别和数学对话能力
 */

// API配置
const SILICONFLOW_API_BASE = 'https://api.siliconflow.cn/v1';
const SILICONFLOW_API_KEY = process.env.NEXT_PUBLIC_SILICONFLOW_API_KEY || '';

// OCR模型配置 - 支持视觉输入的多模态模型
// 使用 Qwen2-VL-72B-Instruct 大模型，识别准确率高
const OCR_MODELS = [
  'Qwen/Qwen2-VL-72B-Instruct',  // 主力模型：高性能视觉理解
];

// 对话模型配置 - 同样使用 Qwen2-VL-72B-Instruct
// 该模型同时支持视觉和文本对话
const CHAT_MODEL = 'Qwen/Qwen2-VL-72B-Instruct';

/**
 * 数学公式OCR识别（支持自动降级）
 * @param imageBase64 图片的Base64编码（不含data:image前缀）或完整的data URL
 * @returns LaTeX格式的公式
 */
export async function recognizeMathFormula(imageBase64: string): Promise<{
  success: boolean;
  latex?: string;
  text?: string;
  error?: string;
}> {
  // 检查API Key
  if (!SILICONFLOW_API_KEY) {
    return {
      success: false,
      error: '未配置SILICONFLOW_API_KEY，请检查环境变量'
    };
  }

  // 确保imageBase64是完整的data URL格式
  const imageUrl = imageBase64.startsWith('data:') 
    ? imageBase64 
    : `data:image/png;base64,${imageBase64}`;

  // 尝试多个模型（自动降级）
  for (let i = 0; i < OCR_MODELS.length; i++) {
    const model = OCR_MODELS[i];
    
    try {
      console.log(`尝试模型 ${i + 1}/${OCR_MODELS.length}: ${model}`);
      console.log('API Key前缀:', SILICONFLOW_API_KEY.substring(0, 10) + '...');

      const response = await fetch(`${SILICONFLOW_API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SILICONFLOW_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'image_url',
                  image_url: {
                    url: imageUrl
                  }
                },
                {
                  type: 'text',
                  text: '请识别图片中的数学公式和文字内容。如果有数学公式，请用LaTeX格式输出（用$...$包裹行内公式，用$$...$$包裹独立公式）。如果是普通文字，直接输出文字内容。'
                }
              ]
            }
          ],
          temperature: 0.1,
          max_tokens: 2000
        })
      });

      console.log(`模型 ${model} 响应状态:`, response.status);

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        
        console.log('✅ 识别成功！使用模型:', model);
        console.log('识别内容预览:', content.substring(0, 100) + '...');

        return {
          success: true,
          latex: content,
          text: content
        };
      }

      // 记录失败原因并尝试下一个模型
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || errorData.message || '未知错误';
      console.warn(`❌ 模型 ${model} 失败 (${response.status}): ${errorMsg}`);
      
      // 如果是最后一个模型，抛出错误
      if (i === OCR_MODELS.length - 1) {
        throw new Error(`所有模型都失败。最后尝试的模型 ${model} 错误: ${errorMsg} (HTTP ${response.status})`);
      }
      
      console.log(`⏭️  切换到下一个模型...`);
      
    } catch (error) {
      console.error(`模型 ${model} 异常:`, error);
      
      // 如果是最后一个模型，返回错误
      if (i === OCR_MODELS.length - 1) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '识别失败，请重试'
        };
      }
    }
  }

  return {
    success: false,
    error: '所有识别模型均不可用'
  };
}

/**
 * 数学对话 - 基于识别的公式进行解题辅导
 * @param latex 识别出的LaTeX公式或问题描述
 * @param studentQuestion 学生的具体问题（可选）
 * @param chatHistory 对话历史
 * @returns AI回复内容
 */
export async function solveMathProblem(
  latex: string,
  studentQuestion?: string,
  chatHistory: Array<{ role: 'user' | 'assistant'; content: string }> = []
): Promise<{
  success: boolean;
  content?: string;
  error?: string;
}> {
  try {
    // 构建系统提示
    const systemPrompt = `你是一个数学辅导AI助手，擅长帮助K12学生理解和解决数学问题。

你的职责：
1. 识别学生提供的数学题目或公式
2. 提供清晰的解题思路和步骤
3. 使用苏格拉底式提问引导学生思考
4. 回复时数学公式用LaTeX格式表示（行内公式用$...$，独立公式用$$...$$）

要求：
- 循序渐进，不要直接给出完整答案
- 鼓励学生自主思考
- 语言亲切友好，适合中学生理解`;

    // 构建用户消息
    const userMessage = studentQuestion 
      ? `题目：${latex}\n\n我的问题：${studentQuestion}`
      : `题目：${latex}\n\n请帮我分析这道题目，给出解题思路。`;

    const response = await fetch(`${SILICONFLOW_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SILICONFLOW_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          ...chatHistory,
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API请求失败: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';

    return {
      success: true,
      content
    };
  } catch (error) {
    console.error('数学对话失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '对话失败，请重试'
    };
  }
}

/**
 * 流式数学对话（实时返回）
 * @param latex 识别出的LaTeX公式或问题描述
 * @param studentQuestion 学生的具体问题
 * @param chatHistory 对话历史
 * @param onChunk 接收每个文本块的回调
 */
export async function solveMathProblemStream(
  latex: string,
  studentQuestion: string,
  chatHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [],
  onChunk: (text: string) => void
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const systemPrompt = `你是一个数学辅导AI助手，擅长帮助K12学生理解和解决数学问题。

你的职责：
1. 识别学生提供的数学题目或公式
2. 提供清晰的解题思路和步骤
3. 使用苏格拉底式提问引导学生思考
4. 回复时数学公式用LaTeX格式表示（行内公式用$...$，独立公式用$$...$$）

要求：
- 循序渐进，不要直接给出完整答案
- 鼓励学生自主思考
- 语言亲切友好，适合中学生理解`;

    const userMessage = studentQuestion 
      ? `题目：${latex}\n\n我的问题：${studentQuestion}`
      : `题目：${latex}\n\n请帮我分析这道题目，给出解题思路。`;

    const response = await fetch(`${SILICONFLOW_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SILICONFLOW_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          ...chatHistory,
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        stream: true // 启用流式输出
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API请求失败: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('无法获取响应流');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const json = JSON.parse(data);
            const content = json.choices?.[0]?.delta?.content;
            if (content) {
              onChunk(content);
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    }

    return { success: true };
  } catch (error) {
    console.error('流式对话失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '对话失败，请重试'
    };
  }
}

/**
 * 将文件转换为Base64
 * @param file File对象
 * @returns Base64字符串
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 验证API Key是否已配置
 */
export function isSiliconFlowConfigured(): boolean {
  return !!SILICONFLOW_API_KEY && SILICONFLOW_API_KEY.length > 0;
}
