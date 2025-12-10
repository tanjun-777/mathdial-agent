'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal, message } from 'antd';
import { getCurrentUser, refreshSession, getRemainingSessionTime, signOut } from '@/lib/auth';

export default function SessionTimeout() {
  const router = useRouter();
  const [warningVisible, setWarningVisible] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState(60);

  useEffect(() => {
    // 每分钟检查一次会话状态
    const interval = setInterval(async () => {
      const user = await getCurrentUser();
      
      if (!user) {
        // 会话已过期，跳转到登录页
        message.warning('会话已过期，请重新登录');
        router.push('/login');
        return;
      }

      const remaining = getRemainingSessionTime();
      setRemainingMinutes(remaining);

      // 剩余时间少于5分钟时显示警告
      if (remaining <= 5 && remaining > 0) {
        setWarningVisible(true);
      } else {
        setWarningVisible(false);
      }
    }, 60000); // 每分钟检查一次

    // 监听用户活动，刷新会话
    const handleActivity = () => {
      refreshSession();
    };

    window.addEventListener('click', handleActivity);
    window.addEventListener('keypress', handleActivity);
    window.addEventListener('scroll', handleActivity);

    return () => {
      clearInterval(interval);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('keypress', handleActivity);
      window.removeEventListener('scroll', handleActivity);
    };
  }, [router]);

  const handleContinue = () => {
    refreshSession();
    setWarningVisible(false);
    message.success('会话已延长');
  };

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <Modal
      title="⏰ 会话即将过期"
      open={warningVisible}
      onOk={handleContinue}
      onCancel={handleLogout}
      okText="继续使用"
      cancelText="退出登录"
      closable={false}
    >
      <p>您的会话将在 <strong>{remainingMinutes} 分钟</strong>后过期。</p>
      <p>如需继续使用，请点击&ldquo;继续使用&rdquo;按钮。</p>
    </Modal>
  );
}
