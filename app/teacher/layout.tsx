'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { App, Layout, Menu, Avatar, Dropdown, Drawer, Button } from 'antd';
import {
  UserOutlined,
  FileTextOutlined,
  TeamOutlined,
  BarChartOutlined,
  LogoutOutlined,
  DownloadOutlined,
  MenuOutlined
} from '@ant-design/icons';
import { getCurrentUser, signOut } from '@/lib/auth';
import type { UserProfile } from '@/lib/supabase';
import SessionTimeout from '@/app/components/SessionTimeout';

const { Header, Sider, Content } = Layout;

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    checkAuth();
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const checkMobile = () => {
    setIsMobile(window.innerWidth < 768);
  };

  const checkAuth = async () => {
    const userData = await getCurrentUser();
    if (!userData || userData.profile.role !== 'teacher') {
      message.error('请先登录');
      router.push('/login');
      return;
    }
    setProfile(userData.profile);
  };

  const handleLogout = async () => {
    try {
      await signOut();
      message.success('已退出登录');
      router.push('/');
    } catch (error) {
      message.error('退出失败');
    }
  };

  const menuItems = [
    {
      key: '/teacher/tasks',
      icon: <FileTextOutlined />,
      label: '任务管理',
    },
    {
      key: '/teacher/students',
      icon: <TeamOutlined />,
      label: '学生管理',
    },
    {
      key: '/teacher/export',
      icon: <DownloadOutlined />,
      label: '数据导出',
    },
    {
      key: '/teacher/analytics',
      icon: <BarChartOutlined />,
      label: '数据分析',
    },
  ];

  const userMenuItems = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    router.push(key);
    if (isMobile) {
      setMobileDrawerOpen(false);
    }
  };

  const sidebarContent = (
    <>
      <div style={{
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: collapsed ? 16 : 18,
        fontWeight: 'bold',
        color: '#667eea',
        overflow: 'hidden',
        whiteSpace: 'nowrap'
      }}>
        {collapsed ? '教师' : '教师端'}
      </div>
      <Menu
        mode="inline"
        selectedKeys={[pathname]}
        items={menuItems}
        onClick={handleMenuClick}
      />
    </>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <SessionTimeout />
      
      {/* 桌面端侧边栏 */}
      {!isMobile && (
        <Sider 
          width={200} 
          theme="light"
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
        >
          {sidebarContent}
        </Sider>
      )}

      {/* 移动端抽屉 */}
      {isMobile && (
        <Drawer
          placement="left"
          onClose={() => setMobileDrawerOpen(false)}
          open={mobileDrawerOpen}
          bodyStyle={{ padding: 0 }}
          width={200}
        >
          {sidebarContent}
        </Drawer>
      )}
      
      <Layout>
        <Header style={{
          background: '#fff',
          padding: isMobile ? '0 12px' : '0 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          height: isMobile ? 56 : 64
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isMobile && (
              <Button 
                type="text" 
                icon={<MenuOutlined />} 
                onClick={() => setMobileDrawerOpen(true)}
              />
            )}
            <div style={{ fontSize: isMobile ? 16 : 18, fontWeight: 500 }}>
              {isMobile ? '教师端' : '数学对话智能体系统'}
            </div>
          </div>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar size={isMobile ? 32 : 40} icon={<UserOutlined />} />
              {!isMobile && <span>{profile?.name || '教师'}</span>}
            </div>
          </Dropdown>
        </Header>
        
        <Content style={{ 
          margin: isMobile ? 12 : 24, 
          background: '#fff', 
          padding: isMobile ? 16 : 24, 
          borderRadius: 8 
        }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
