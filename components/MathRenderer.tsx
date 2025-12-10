'use client';

import React, { useEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathRendererProps {
  content: string;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * 数学公式渲染组件
 * 将文本中的 LaTeX 公式（用 $ 包裹）渲染为数学符号
 * 支持行内公式 $...$ 和块级公式 $$...$$
 */
export default function MathRenderer({ content, style, className }: MathRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    try {
      // 处理内容，渲染 LaTeX 公式
      const processedHtml = renderMath(content);
      containerRef.current.innerHTML = processedHtml;
    } catch (error) {
      console.error('渲染公式失败:', error);
      // 如果渲染失败，显示原始内容
      containerRef.current.textContent = content;
    }
  }, [content]);

  return (
    <div
      ref={containerRef}
      style={{
        wordWrap: 'break-word',
        whiteSpace: 'pre-wrap',
        ...style
      }}
      className={className}
    />
  );
}

/**
 * 渲染文本中的数学公式
 * 支持：
 * - 行内公式：$x^2$
 * - 块级公式：$$\frac{a}{b}$$
 */
function renderMath(text: string): string {
  if (!text) return '';

  // 先处理块级公式 $$...$$
  let result = text.replace(/\$\$(.*?)\$\$/g, (match, latex) => {
    try {
      return katex.renderToString(latex.trim(), {
        displayMode: true,
        throwOnError: false,
        errorColor: '#cc0000',
        strict: false,
        trust: true
      });
    } catch (e) {
      console.error('块级公式渲染失败:', latex, e);
      return match; // 返回原始文本
    }
  });

  // 再处理行内公式 $...$
  result = result.replace(/\$([^\$]+)\$/g, (match, latex) => {
    try {
      return katex.renderToString(latex.trim(), {
        displayMode: false,
        throwOnError: false,
        errorColor: '#cc0000',
        strict: false,
        trust: true
      });
    } catch (e) {
      console.error('行内公式渲染失败:', latex, e);
      return match; // 返回原始文本
    }
  });

  // 处理换行
  result = result.replace(/\n/g, '<br/>');

  return result;
}

/**
 * 简单的文本渲染（不含公式）
 */
export function SimpleTextRenderer({ content, style, className }: MathRendererProps) {
  return (
    <div
      style={{
        wordWrap: 'break-word',
        whiteSpace: 'pre-wrap',
        ...style
      }}
      className={className}
    >
      {content}
    </div>
  );
}

/**
 * 检查文本是否包含 LaTeX 公式
 */
export function hasLatex(text: string): boolean {
  return /\$.*?\$/.test(text);
}
