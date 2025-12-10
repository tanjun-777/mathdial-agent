const SESSION_TIMEOUT = 60 * 60 * 1000; // 60分钟（毫秒）

// 获取当前用户（从 localStorage）并检查会话超时
export async function getCurrentUser() {
  if (typeof window === 'undefined') return null;
  
  const userStr = localStorage.getItem('user');
  const loginTime = localStorage.getItem('loginTime');
  
  if (!userStr) return null;
  
  // 检查会话是否超时
  if (loginTime) {
    const elapsed = Date.now() - parseInt(loginTime);
    if (elapsed > SESSION_TIMEOUT) {
      // 会话超时，自动登出
      await signOut();
      return null;
    }
  }
  
  try {
    const profile = JSON.parse(userStr);
    return { user: { id: profile.id }, profile };
  } catch {
    return null;
  }
}

// 保存登录信息
export function saveUserSession(user: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('loginTime', Date.now().toString());
  }
}

// 刷新会话时间（用户活动时调用）
export function refreshSession() {
  if (typeof window !== 'undefined') {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      localStorage.setItem('loginTime', Date.now().toString());
    }
  }
}

// 检查会话是否即将过期（剩余时间 < 5分钟）
export function isSessionExpiringSoon(): boolean {
  if (typeof window === 'undefined') return false;
  
  const loginTime = localStorage.getItem('loginTime');
  if (!loginTime) return false;
  
  const elapsed = Date.now() - parseInt(loginTime);
  const remaining = SESSION_TIMEOUT - elapsed;
  
  return remaining > 0 && remaining < 5 * 60 * 1000; // 剩余时间小于5分钟
}

// 获取剩余会话时间（分钟）
export function getRemainingSessionTime(): number {
  if (typeof window === 'undefined') return 0;
  
  const loginTime = localStorage.getItem('loginTime');
  if (!loginTime) return 0;
  
  const elapsed = Date.now() - parseInt(loginTime);
  const remaining = SESSION_TIMEOUT - elapsed;
  
  return Math.max(0, Math.floor(remaining / 60000)); // 转换为分钟
}

// 登出
export async function signOut() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('user');
    localStorage.removeItem('loginTime');
  }
}
