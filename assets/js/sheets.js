/**
 * sheets.js — الربط مع Google Apps Script (Google Sheets)
 * الرابط يُقرأ من window.SCRIPT_URL (معرّف في index.html).
 * شكل الطلب المتوقع من السكربت: { action, data: {...} }
 */
const Sheets = (() => {
  const FALLBACK_URL =
    'https://script.google.com/macros/s/AKfycbwVD9soop29s9uux7P2v_ZJT7jv4taa-ynOiaTvf1Wd1iyHCXTyyYz5K_z0Vqfbqu-I/exec';
  const url = () => window.SCRIPT_URL || FALLBACK_URL;

  // POST بـ text/plain لتجنّب CORS preflight (سكربت جوجل لا يدعم OPTIONS)
  async function call(action, data = {}) {
    try {
      const res = await fetch(url(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data }),
        redirect: 'follow'
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      console.error('Sheets error:', action, err);
      return { success: false, message: 'تعذّر الاتصال بالخادم، تأكد من الإنترنت وحاول مرة أخرى' };
    }
  }

  // GET (للقراءة فقط)
  async function get(action, data = {}) {
    try {
      const qs = new URLSearchParams({ action, data: JSON.stringify(data) });
      const res = await fetch(url() + '?' + qs.toString(), { redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      console.error('Sheets error:', action, err);
      return { success: false, message: 'تعذّر الاتصال بالخادم' };
    }
  }

  return {
    call, get,
    ping:               ()  => call('ping'),
    // البدل
    getSuits:           ()  => call('getSuits'),
    addSuit:            (d) => call('addSuit', d),
    updateSuit:         (d) => call('updateSuit', d),
    deleteSuit:         (suit_id) => call('deleteSuit', { suit_id }),
    updateSuitStatus:   (suit_id, status) => call('updateSuitStatus', { suit_id, status }),
    // التأجير
    getRentals:         ()  => call('getRentals'),
    addRental:          (d) => call('addRental', d),
    returnRental:       (d) => call('returnRental', d),
    // المستخدمون
    getUsers:           ()  => call('getUsers'),
    addUser:            (d) => call('addUser', d),
    updateUser:         (d) => call('updateUser', d),
    deleteUser:         (username) => call('deleteUser', { username }),
    // الاشتراكات
    getSubscriptions:   ()  => call('getSubscriptions'),
    addSubscription:    (d) => call('addSubscription', d),
    updateSubscription: (d) => call('updateSubscription', d),
    deleteSubscription: (sub_id) => call('deleteSubscription', { sub_id }),
    checkSubscription:  (query) => call('checkSubscription', { query }),
    toggleApproval:     (sub_id, approved) => call('toggleApproval', { sub_id, approved })
  };
})();

window.Sheets = Sheets;
