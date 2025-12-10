'use client';

import React, { useRef, useState, useMemo } from 'react';
import { App, Button, Modal, Tabs } from 'antd';
import { FunctionOutlined } from '@ant-design/icons';
import 'katex/dist/katex.min.css';
import katex from 'katex';

interface VisualMathEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  style?: React.CSSProperties;
}

/**
 * 可视化公式编辑器
 * 提供实时预览和模板插入
 */
export default function VisualMathEditor({
  value = '',
  onChange,
  placeholder = '输入内容，点击「插入公式」打开可视化编辑器...',
  rows = 4,
  disabled = false,
  style
}: VisualMathEditorProps) {
  const { message } = App.useApp();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [latexInput, setLatexInput] = useState('');
  
  // 计算预览内容（派生状态）
  const preview = useMemo(() => {
    if (!latexInput) {
      return '';
    }

    try {
      const html = katex.renderToString(latexInput, {
        displayMode: true,
        throwOnError: false,
        errorColor: '#cc0000'
      });
      return html;
    } catch {
      return '公式格式错误';
    }
  }, [latexInput]);

  // 快捷模板
  const templates = {
    basic: [
      { name: '分数', latex: '\\frac{a}{b}' },
      { name: '上标', latex: 'x^{2}' },
      { name: '下标', latex: 'x_{n}' },
      { name: '根号', latex: '\\sqrt{x}' },
      { name: 'n次根', latex: '\\sqrt[n]{x}' },
    ],
    advanced: [
      { name: '求和', latex: '\\sum_{i=1}^{n} x_i' },
      { name: '积分', latex: '\\int_{a}^{b} f(x) dx' },
      { name: '极限', latex: '\\lim_{x \\to 0} f(x)' },
      { name: '偏导', latex: '\\frac{\\partial f}{\\partial x}' },
      { name: '矩阵', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
    ],
    functions: [
      { name: 'sin', latex: '\\sin(x)' },
      { name: 'cos', latex: '\\cos(x)' },
      { name: 'tan', latex: '\\tan(x)' },
      { name: 'log', latex: '\\log(x)' },
      { name: 'ln', latex: '\\ln(x)' },
      { name: 'e^x', latex: 'e^{x}' },
    ],
    common: [
      { name: '二次公式', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
      { name: '勾股定理', latex: 'a^2 + b^2 = c^2' },
      { name: '圆的方程', latex: '(x-h)^2 + (y-k)^2 = r^2' },
      { name: '三角恒等式', latex: '\\sin^2(x) + \\cos^2(x) = 1' },
    ]
  };

  const insertTemplate = (latex: string) => {
    setLatexInput(latex);
  };

  const confirmInsert = () => {
    if (!latexInput.trim()) {
      message.warning('请输入公式');
      return;
    }

    if (!textareaRef.current) return;

    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const before = text.substring(0, start);
    const after = text.substring(end);
    const newText = `${before}$${latexInput}$${after}`;

    if (onChange) {
      onChange(newText);
    }

    setShowEditor(false);
    setLatexInput('');

    setTimeout(() => {
      textarea.focus();
      const newPosition = start + latexInput.length + 2;
      textarea.setSelectionRange(newPosition, newPosition);
    }, 0);
  };

  return (
    <div style={{ width: '100%', ...style }}>
      {/* 文本输入框 */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        rows={rows}
        style={{
          width: '100%',
          padding: '12px',
          fontSize: '14px',
          lineHeight: '1.6',
          border: '1px solid #d9d9d9',
          borderRadius: '6px',
          resize: 'vertical',
          fontFamily: 'inherit',
          outline: 'none'
        }}
      />

      {/* 插入公式按钮 */}
      <div style={{ marginTop: '8px' }}>
        <Button
          icon={<FunctionOutlined />}
          onClick={() => setShowEditor(true)}
          disabled={disabled}
          type="primary"
        >
          插入公式（可视化编辑器）
        </Button>
        <span style={{ marginLeft: '12px', fontSize: '12px', color: '#999' }}>
          提供实时预览和常用模板
        </span>
      </div>

      {/* 可视化编辑器弹窗 */}
      <Modal
        title="📐 可视化公式编辑器"
        open={showEditor}
        onOk={confirmInsert}
        onCancel={() => {
          setShowEditor(false);
          setLatexInput('');
        }}
        width={900}
        okText="插入公式"
        cancelText="取消"
      >
        <Tabs
          defaultActiveKey="basic"
          items={[
            {
              key: 'basic',
              label: '🔤 基础符号',
              children: (
                <div>
                  <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ marginBottom: '8px' }}>快捷模板：</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {templates.basic.map((item, index) => (
                        <Button
                          key={index}
                          onClick={() => insertTemplate(item.latex)}
                          size="small"
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )
            },
            {
              key: 'advanced',
              label: '📊 高级数学',
              children: (
                <div>
                  <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ marginBottom: '8px' }}>快捷模板：</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {templates.advanced.map((item, index) => (
                        <Button
                          key={index}
                          onClick={() => insertTemplate(item.latex)}
                          size="small"
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )
            },
            {
              key: 'functions',
              label: '📈 函数',
              children: (
                <div>
                  <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ marginBottom: '8px' }}>快捷模板：</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {templates.functions.map((item, index) => (
                        <Button
                          key={index}
                          onClick={() => insertTemplate(item.latex)}
                          size="small"
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )
            },
            {
              key: 'common',
              label: '⭐ 常用公式',
              children: (
                <div>
                  <div style={{ marginBottom: '16px' }}>
                    <h4 style={{ marginBottom: '8px' }}>快捷模板：</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {templates.common.map((item, index) => (
                        <Button
                          key={index}
                          onClick={() => insertTemplate(item.latex)}
                          size="small"
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )
            },
            {
              key: 'help',
              label: '❓ 帮助',
              children: (
                <div style={{ fontSize: '13px', lineHeight: '1.8' }}>
                  <h4>LaTeX 语法快速参考：</h4>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr><td><code>\frac{'{'}a{'}'}{'{'} b{'}'}</code></td><td>→</td><td>分数 a/b</td></tr>
                      <tr><td><code>x^{'{'}2{'}'}</code></td><td>→</td><td>上标 x²</td></tr>
                      <tr><td><code>x_{'{'}n{'}'}</code></td><td>→</td><td>下标 xₙ</td></tr>
                      <tr><td><code>\sqrt{'{'}x{'}'}</code></td><td>→</td><td>根号 √x</td></tr>
                      <tr><td><code>\sum_{'{'}i=1{'}'}^{'{'}n{'}'}</code></td><td>→</td><td>求和 Σ</td></tr>
                      <tr><td><code>\int_{'{'}a{'}'}^{'{'}b{'}'}</code></td><td>→</td><td>积分 ∫</td></tr>
                      <tr><td><code>\alpha, \beta, \pi</code></td><td>→</td><td>希腊字母 α β π</td></tr>
                    </tbody>
                  </table>
                  <p style={{ marginTop: '16px', color: '#666' }}>
                    💡 提示：点击上方模板快速插入，也可以直接在输入框中编辑 LaTeX 代码。
                  </p>
                </div>
              )
            }
          ]}
        />

        {/* LaTeX 输入框 */}
        <div style={{ marginTop: '16px' }}>
          <h4 style={{ marginBottom: '8px' }}>LaTeX 代码：</h4>
          <textarea
            value={latexInput}
            onChange={(e) => setLatexInput(e.target.value)}
            placeholder="输入 LaTeX 公式，例如：x^2 + y^2 = r^2"
            rows={3}
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '14px',
              fontFamily: 'monospace',
              border: '1px solid #d9d9d9',
              borderRadius: '6px',
              resize: 'vertical'
            }}
          />
        </div>

        {/* 实时预览 */}
        <div style={{ marginTop: '16px' }}>
          <h4 style={{ marginBottom: '8px' }}>实时预览：</h4>
          <div
            style={{
              minHeight: '80px',
              padding: '16px',
              backgroundColor: '#f5f5f5',
              border: '1px solid #e8e8e8',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px'
            }}
            dangerouslySetInnerHTML={{ __html: preview || '<span style="color: #999">公式预览将显示在这里</span>' }}
          />
        </div>
      </Modal>
    </div>
  );
}
