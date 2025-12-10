'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Typography } from 'antd';
import { BookOutlined, UserOutlined } from '@ant-design/icons';
import { getCurrentUser } from '@/lib/auth';

const { Title, Paragraph } = Typography;

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    const userData = await getCurrentUser();
    if (userData) {
      // 已登录，跳转到对应角色页面
      if (userData.profile.role === 'teacher') {
        router.push('/teacher/tasks');
      } else {
        router.push('/student/tasks');
      }
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    }}>
      <Card 
        style={{ 
          width: 500,
          boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
          borderRadius: 16
        }}
      >
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <BookOutlined style={{ fontSize: 64, color: '#667eea', marginBottom: 20 }} />
          <Title level={2}>数学对话智能体系统</Title>
          <Title level={4} type="secondary">MathDial Agent</Title>
          
          <Paragraph style={{ margin: '30px 0', fontSize: 16, color: '#666' }}>
            双模式智能对话 · 个性化学习体验
          </Paragraph>

          <div style={{ marginTop: 40 }}>
            <Button
              type="primary"
              size="large"
              icon={<UserOutlined />}
              onClick={() => router.push('/login')}
              style={{
                width: '80%',
                height: 48,
                fontSize: 18,
                borderRadius: 8,
                marginBottom: 16
              }}
            >
              登录系统
            </Button>
          </div>

          <Paragraph type="secondary" style={{ marginTop: 20 }}>
            v2.4 | 支持苏格拉底式引导 & 直接讲解模式
          </Paragraph>
        </div>
      </Card>
    </div>
  );
}
