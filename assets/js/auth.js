/**
 * auth.js — تسجيل الدخول والجلسة
 * يقرأ المستخدمين من شيت users عبر Google Apps Script.
 */
const Auth = (() => {
  const KEY = 'milano_user';

  function getCurrentUser() {
    try {
      const s = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  }

  async function login(username, password, remember) {
    const res = await Sheets.getUsers();
    if (!res || !res.success) {
      return { success: false, message: (res && res.message) || 'تعذّر الاتصال بالخادم' };
    }
    const uname = String(username).trim().toLowerCase();
    const u = (res.users || []).find(x =>
      String(x.username).trim().toLowerCase() === uname &&
      String(x.password) === String(password)
    );
    if (!u) return { success: false, message: 'اسم المستخدم أو كلمة السر غير صحيحة' };

    const user = {
      username: String(u.username),
      name: String(u.name || u.username),
      role: String(u.role).trim().toLowerCase() === 'admin' ? 'admin' : 'employee'
    };
    try {
      sessionStorage.removeItem(KEY);
      localStorage.removeItem(KEY);
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(user));
    } catch (e) {}
    return { success: true, user };
  }

  function logout() {
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch (e) {}
    location.href = '../index.html';
  }

  // تُستخدم في الصفحات الداخلية (admin/ و employee/)
  function requireRole(role) {
    const user = getCurrentUser();
    if (!user) { location.href = '../index.html'; return null; }
    if (user.role !== role) {
      location.href = user.role === 'admin' ? '../admin/dashboard.html' : '../employee/home.html';
      return null;
    }
    return user;
  }

  return { getCurrentUser, login, logout, requireRole };
})();
window.Auth = Auth;
