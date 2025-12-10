'use client';

import React, { useState } from 'react';
import { App, Upload, Button, Modal, Spin, Alert, UploadProps } from 'antd';
import { CameraOutlined, FileImageOutlined, EditOutlined } from '@ant-design/icons';
import { recognizeMathFormula, fileToBase64, isSiliconFlowConfigured } from '@/lib/siliconflow';
import MathRenderer from './MathRenderer';

interface MathImageUploadProps {
  /**
   * 识别成功后的回调
   * @param latex 识别出的LaTeX内容
   * @param originalImage 原始图片的Base64 URL
   */
  onRecognized?: (latex: string, originalImage: string) => void;
  
  /**
   * 是否显示编辑按钮（允许用户修改识别结果）
   */
  showEditButton?: boolean;
  
  /**
   * 按钮文字
   */
  buttonText?: string;
  
  /**
   * 按钮类型
   */
  buttonType?: 'primary' | 'default' | 'dashed' | 'link' | 'text';
  
  /**
   * 是否禁用
   */
  disabled?: boolean;
}

/**
 * 数学公式拍照识别组件
 * 支持上传图片并自动识别数学公式
 */
export default function MathImageUpload({
  onRecognized,
  showEditButton = true,
  buttonText = '拍照识别公式',
  buttonType = 'default',
  disabled = false
}: MathImageUploadProps) {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [recognizedLatex, setRecognizedLatex] = useState('');
  const [originalImage, setOriginalImage] = useState('');
  const [editedLatex, setEditedLatex] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);

  // 检查API配置
  if (!isSiliconFlowConfigured()) {
    return (
      <Alert
        message="配置提示"
        description="请在环境变量中配置 NEXT_PUBLIC_SILICONFLOW_API_KEY"
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
      />
    );
  }

  const handleUpload: UploadProps['customRequest'] = async (options) => {
    const { file } = options;
    
    setLoading(true);
    setPreviewVisible(true);

    try {
      // 转换为Base64
      const base64 = await fileToBase64(file as File);
      setOriginalImage(base64);

      // 调用OCR识别
      const result = await recognizeMathFormula(base64);

      if (result.success && result.latex) {
        setRecognizedLatex(result.latex);
        setEditedLatex(result.latex);
        message.success('识别成功！');
      } else {
        message.error(result.error || '识别失败，请重试');
        setPreviewVisible(false);
      }
    } catch (error) {
      console.error('上传失败:', error);
      message.error('上传失败，请重试');
      setPreviewVisible(false);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (onRecognized) {
      onRecognized(editedLatex, originalImage);
    }
    setPreviewVisible(false);
    setRecognizedLatex('');
    setOriginalImage('');
    setEditedLatex('');
  };

  const handleCancel = () => {
    setPreviewVisible(false);
    setRecognizedLatex('');
    setOriginalImage('');
    setEditedLatex('');
  };

  const handleEdit = () => {
    setShowEditModal(true);
  };

  const handleEditConfirm = () => {
    setRecognizedLatex(editedLatex);
    setShowEditModal(false);
    message.success('修改成功');
  };

  return (
    <>
      <Upload
        accept="image/*"
        showUploadList={false}
        customRequest={handleUpload}
        disabled={disabled || loading}
      >
        <Button
          icon={<CameraOutlined />}
          type={buttonType}
          loading={loading}
          disabled={disabled}
        >
          {loading ? '识别中...' : buttonText}
        </Button>
      </Upload>

      {/* 识别结果预览弹窗 */}
      <Modal
        title="📸 识别结果预览"
        open={previewVisible}
        onOk={handleConfirm}
        onCancel={handleCancel}
        width={800}
        okText="确认使用"
        cancelText="重新上传"
        confirmLoading={loading}
      >
        <Spin spinning={loading} tip="正在识别公式...">
          <div style={{ minHeight: '300px' }}>
            {/* 原始图片 */}
            {originalImage && (
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ marginBottom: '12px', display: 'flex', alignItems: 'center' }}>
                  <FileImageOutlined style={{ marginRight: '8px' }} />
                  原始图片：
                </h4>
                <div
                  style={{
                    padding: '16px',
                    backgroundColor: '#f5f5f5',
                    borderRadius: '8px',
                    textAlign: 'center'
                  }}
                >
                  <img
                    src={originalImage}
                    alt="原始图片"
                    loading="lazy"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '300px',
                      objectFit: 'contain'
                    }}
                  />
                </div>
              </div>
            )}

            {/* 识别结果 */}
            {recognizedLatex && (
              <div>
                <h4 style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>
                    <EditOutlined style={{ marginRight: '8px' }} />
                    识别结果：
                  </span>
                  {showEditButton && (
                    <Button size="small" onClick={handleEdit}>
                      编辑修正
                    </Button>
                  )}
                </h4>
                <div
                  style={{
                    padding: '20px',
                    backgroundColor: '#fff',
                    border: '1px solid #e8e8e8',
                    borderRadius: '8px',
                    minHeight: '100px'
                  }}
                >
                  <MathRenderer content={recognizedLatex} />
                </div>

                {/* LaTeX源码 */}
                <div style={{ marginTop: '16px' }}>
                  <h4 style={{ marginBottom: '8px', fontSize: '12px', color: '#999' }}>
                    LaTeX 源码：
                  </h4>
                  <pre
                    style={{
                      padding: '12px',
                      backgroundColor: '#f5f5f5',
                      border: '1px solid #e8e8e8',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                      overflow: 'auto',
                      maxHeight: '120px'
                    }}
                  >
                    {recognizedLatex}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </Spin>
      </Modal>

      {/* 编辑弹窗 */}
      <Modal
        title="✏️ 编辑识别结果"
        open={showEditModal}
        onOk={handleEditConfirm}
        onCancel={() => setShowEditModal(false)}
        width={700}
        okText="保存"
        cancelText="取消"
      >
        <div>
          <p style={{ marginBottom: '12px', color: '#666' }}>
            如果识别有误，可以在下方直接修改LaTeX代码：
          </p>
          <textarea
            value={editedLatex}
            onChange={(e) => setEditedLatex(e.target.value)}
            rows={6}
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

          {/* 实时预览 */}
          <div style={{ marginTop: '16px' }}>
            <h4 style={{ marginBottom: '8px' }}>实时预览：</h4>
            <div
              style={{
                padding: '16px',
                backgroundColor: '#f5f5f5',
                border: '1px solid #e8e8e8',
                borderRadius: '6px',
                minHeight: '80px'
              }}
            >
              <MathRenderer content={editedLatex} />
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
