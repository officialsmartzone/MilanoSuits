/**
 * app.js — أدوات مشتركة لصفحات المدير والموظف
 */
(function () {
  const css = `
  .toast-wrap{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:5000;display:flex;flex-direction:column;gap:8px;width:min(92vw,420px)}
  .toast{padding:12px 16px;border-radius:10px;color:#fff;font-weight:600;font-size:14px;box-shadow:0 4px 24px rgba(0,0,0,.2);animation:slideDown .25s ease}
  .toast.success{background:#28a745}.toast.error{background:#dc3545}.toast.info{background:#1a1a2e}
  .suit-thumb{width:44px;height:44px;border-radius:8px;object-fit:cover;background:#e9ecef}
  .table-actions{display:flex;gap:6px;flex-wrap:wrap}
  .confirm-text{font-size:15px;line-height:1.8;color:#343a40}
  .muted-note{font-size:12px;color:#6c757d;margin-top:4px}
  .modal-footer .btn{min-width:90px;justify-content:center}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- تنسيقات ---------- */
const Fmt = {
  pad: n => String(n).padStart(2, '0'),
  ymd(v) {
    if (!v) return '';
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = v instanceof Date ? v : new Date(s);
    if (isNaN(d)) return s;
    return d.getFullYear() + '-' + Fmt.pad(d.getMonth() + 1) + '-' + Fmt.pad(d.getDate());
  },
  today() { return Fmt.ymd(new Date()); },
  addDays(ymd, n) { const d = new Date(ymd + 'T12:00:00'); d.setDate(d.getDate() + n); return Fmt.ymd(d); },
  money(v) { return (Number(v) || 0).toLocaleString('en-US') + ' ج.م'; },
  phone(v) { const s = String(v == null ? '' : v).trim(); return /^1\d{9}$/.test(s) ? '0' + s : s; }
};

/* ---------- واجهة ---------- */
const UI = {
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  toast(msg, type = 'success') {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg;
    w.appendChild(t); setTimeout(() => t.remove(), 3500);
  },
  loading(show, text) {
    let o = document.getElementById('loadingOverlay');
    if (show) {
      if (!o) {
        o = document.createElement('div'); o.id = 'loadingOverlay'; o.className = 'loading-overlay';
        o.innerHTML = '<div class="spinner-lg"></div><div class="text-muted" id="loadingText"></div>';
        document.body.appendChild(o);
      }
      o.querySelector('#loadingText').textContent = text || 'جاري التحميل...';
    } else if (o) o.remove();
  },
  modal({ title, body, buttons = [], large = false }) {
    const ov = document.createElement('div');
    ov.className = 'modal-overlay active';
    ov.innerHTML = `<div class="modal ${large ? 'modal-lg' : ''}">
      <div class="modal-header"><div class="modal-title">${title}</div><button type="button" class="modal-close">×</button></div>
      <div class="modal-body">${body}</div><div class="modal-footer"></div></div>`;
    const close = () => ov.remove();
    const m = { el: ov, close, $: s => ov.querySelector(s) };
    ov.querySelector('.modal-close').onclick = close;
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    const f = ov.querySelector('.modal-footer');
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn ' + (b.cls || 'btn-outline'); btn.textContent = b.text;
      btn.onclick = async () => {
        if (!b.onClick) { close(); return; }
        btn.disabled = true;
        try { await b.onClick(m, btn); } finally { btn.disabled = false; }
      };
      f.appendChild(btn);
    });
    document.body.appendChild(ov);
    return m;
  },
  confirm(message, okText = 'تأكيد', danger = false) {
    return new Promise(res => {
      const m = UI.modal({
        title: 'تأكيد', body: `<div class="confirm-text">${message}</div>`,
        buttons: [
          { text: 'إلغاء', cls: 'btn-outline', onClick: () => { m.close(); res(false); } },
          { text: okText, cls: danger ? 'btn-danger' : 'btn-accent', onClick: () => { m.close(); res(true); } }
        ]
      });
      m.el.querySelector('.modal-close').onclick = () => { m.close(); res(false); };
    });
  },
  // جدول متجاوب: headers = [..]، rows = [[html, html, ...], ...]
  table(headers, rows, emptyText = 'لا توجد بيانات') {
    if (!rows.length) return `<div class="empty-state"><div class="empty-state-icon">📭</div><div class="empty-state-text">${emptyText}</div></div>`;
    return `<div class="table-wrapper"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${
      rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${r.map((c, i) => `<td data-label="${UI.esc(headers[i])}">${c}</td>`).join('')}</tr>`).join('')
    }</tbody></table></div>`;
  },
  // نتيجة العملية: يعرض رسالة ويرجع true عند النجاح
  result(res, okMsg) {
    if (res && res.success) { UI.toast(okMsg || res.message || 'تم'); return true; }
    UI.toast((res && res.message) || 'حدث خطأ', 'error'); return false;
  }
};

/* ---------- بيانات ---------- */
const SUIT = { AVAILABLE: 'متاحة', RENTED: 'مؤجَّرة', MAINT: 'صيانة' };
const Data = {
  async suits() { const r = await Sheets.getSuits(); if (!r.success) { UI.toast(r.message || 'تعذّر تحميل البدل', 'error'); return []; } return r.suits || []; },
  async rentals() { const r = await Sheets.getRentals(); if (!r.success) { UI.toast(r.message || 'تعذّر تحميل التأجير', 'error'); return []; } return r.rentals || []; },
  async users() { const r = await Sheets.getUsers(); if (!r.success) { UI.toast(r.message || 'تعذّر تحميل المستخدمين', 'error'); return []; } return r.users || []; },
  async subscriptions() { const r = await Sheets.getSubscriptions(); if (!r.success) { UI.toast(r.message || 'تعذّر تحميل الاشتراكات', 'error'); return []; } return r.subscriptions || []; },
  nextSuitId(suits) {
    let max = 0;
    suits.forEach(s => { const m = String(s.suit_id).match(/(\d+)$/); if (m) max = Math.max(max, parseInt(m[1], 10)); });
    return 'S-' + String(max + 1).padStart(4, '0');
  },
  suitBadge(status) {
    const s = String(status);
    if (s === SUIT.AVAILABLE) return '<span class="badge badge-success">متاحة</span>';
    if (s === SUIT.RENTED) return '<span class="badge badge-orange">مؤجَّرة</span>';
    return `<span class="badge badge-secondary">${UI.esc(s || '—')}</span>`;
  }
};

/* ---------- التأجير ---------- */
const Rentals = {
  DONE: 'مُعادة', ACTIVE: 'نشطة',
  isDone(r) { return String(r.status) === Rentals.DONE || !!r.actual_return; },
  daysLate(r) {
    if (Rentals.isDone(r)) return 0;
    const exp = Fmt.ymd(r.expected_return); if (!exp) return 0;
    const d = Math.round((new Date(Fmt.today()) - new Date(exp)) / 864e5);
    return d > 0 ? d : 0;
  },
  level(r) { const d = Rentals.daysLate(r); return d === 0 ? 0 : d < 3 ? 1 : d < 7 ? 2 : 3; },
  badge(r) {
    if (Rentals.isDone(r)) return '<span class="badge badge-success">مُعادة</span>';
    const d = Rentals.daysLate(r);
    if (d > 0) return `<span class="badge badge-danger">متأخرة ${d} يوم</span>`;
    return '<span class="badge badge-gold">جارية</span>';
  },
  rowClass(r) { const l = Rentals.level(r); return l ? 'row-late-' + l : ''; },

  details(r) {
    const it = (l, v) => `<div class="detail-item"><div class="detail-label">${l}</div><div class="detail-value">${v || '—'}</div></div>`;
    UI.modal({
      title: 'تفاصيل عملية التأجير', large: true,
      body: `<div class="detail-grid">
        ${it('رقم العملية', UI.esc(r.rental_id))}${it('الحالة', Rentals.badge(r))}
        ${it('البدلة', UI.esc(r.suit_id) + ' — ' + UI.esc(r.suit_type))}${it('القطع', UI.esc(r.suit_parts))}
        ${it('اللون / المقاس', UI.esc(r.color) + ' / ' + UI.esc(r.size))}${it('المستأجر', UI.esc(r.tenant_name))}
        ${it('الهاتف', UI.esc(Fmt.phone(r.tenant_phone)))}${it('الرقم القومي', UI.esc(r.national_id))}
        ${it('العنوان', UI.esc(r.tenant_address))}${it('تاريخ الاستلام', Fmt.ymd(r.checkout_date))}
        ${it('الإرجاع المتوقع', Fmt.ymd(r.expected_return))}${it('الإرجاع الفعلي', Fmt.ymd(r.actual_return))}
        ${it('سعر الإيجار', Fmt.money(r.rental_price))}${it('طريقة الدفع', UI.esc(r.payment_method))}
        ${it('مبلغ التأمين', Fmt.money(r.deposit_amount))}${it('رُدّ التأمين؟', UI.esc(r.deposit_returned))}
        ${it('أجّرها', UI.esc(r.rented_by))}${it('استلمها', UI.esc(r.returned_by))}
        <div class="detail-item" style="grid-column:1/-1"><div class="detail-label">ملاحظات</div><div class="detail-value">${UI.esc(r.notes) || '—'}</div></div>
      </div>`,
      buttons: [{ text: 'إغلاق' }]
    });
  },

  openReturn(r, onDone) {
    const user = Auth.getCurrentUser();
    UI.modal({
      title: 'استلام بدلة',
      body: `<div class="alert-banner alert-info">${UI.esc(r.suit_id)} — ${UI.esc(r.suit_type)} | ${UI.esc(r.tenant_name)}</div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">تاريخ الاستلام الفعلي</label><input type="date" id="rt_date" class="form-control" value="${Fmt.today()}"></div>
          <div class="form-group"><label class="form-label">رُدّ التأمين؟ (${Fmt.money(r.deposit_amount)})</label>
            <select id="rt_dep" class="form-control"><option>نعم</option><option>لا</option></select></div>
        </div>
        <div class="form-group"><label class="form-label">ملاحظات (حالة البدلة...)</label><textarea id="rt_notes" class="form-control" rows="2"></textarea></div>`,
      buttons: [
        { text: 'إلغاء' },
        { text: 'تأكيد الاستلام', cls: 'btn-success', onClick: async (mm) => {
          const res = await Sheets.returnRental({
            rental_id: r.rental_id, actual_return: mm.$('#rt_date').value || Fmt.today(),
            deposit_returned: mm.$('#rt_dep').value, returned_by: user ? user.username : '', notes: mm.$('#rt_notes').value.trim()
          });
          if (UI.result(res, 'تم استلام البدلة')) { mm.close(); if (onDone) onDone(); }
        } }
      ]
    });
  }
};

/* ---------- تخطيط المدير ---------- */
const Layout = {
  admin(active, title) {
    const user = Auth.requireRole('admin'); if (!user) return null;
    const items = [
      ['dashboard', '📊', 'لوحة التحكم'], ['suits', '👔', 'إدارة البدل'], ['rentals', '📋', 'عمليات التأجير'],
      ['users', '👥', 'المستخدمون'], ['subscriptions', '💳', 'الاشتراكات']
    ];
    document.getElementById('root').innerHTML = `
    <div class="app-layout">
      <div class="sidebar-overlay" id="sbOverlay"></div>
      <aside class="sidebar">
        <div class="sidebar-logo">
          <img src="../drawable/logo.jpg" alt="" style="width:44px;height:44px;border-radius:10px;object-fit:cover">
          <div><div class="logo-text">Milano</div><div class="logo-sub">إدارة تأجير البدل</div></div>
        </div>
        <nav class="sidebar-nav">
          <div class="nav-section-title">القائمة</div>
          ${items.map(i => `<a class="nav-link ${i[0] === active ? 'active' : ''}" href="${i[0]}.html"><span class="nav-icon">${i[1]}</span>${i[2]}</a>`).join('')}
        </nav>
        <div class="sidebar-footer">
          <div class="user-info"><div class="user-avatar">${UI.esc((user.name || '?').charAt(0))}</div>
            <div><div class="user-name">${UI.esc(user.name)}</div><div class="user-role">مدير</div></div></div>
        </div>
      </aside>
      <div class="main-content">
        <header class="topbar">
          <div class="flex gap-2" style="align-items:center"><button class="sidebar-toggle-btn" id="sbToggle" type="button">☰</button><div class="topbar-title">${title}</div></div>
          <div class="topbar-actions"><button class="btn-logout" id="logoutBtn" type="button">🚪 خروج</button></div>
        </header>
        <div class="page-content" id="pageContent"></div>
      </div>
    </div>`;
    document.title = 'Milano Suits — ' + title;
    const mobile = () => matchMedia('(max-width:768px)').matches;
    const ov = document.getElementById('sbOverlay');
    if (mobile()) document.body.classList.add('sidebar-collapsed');
    document.getElementById('sbToggle').onclick = () => {
      if (mobile()) { const o = document.body.classList.toggle('sidebar-open'); ov.classList.toggle('active', o); }
      else document.body.classList.toggle('sidebar-collapsed');
    };
    ov.onclick = () => { document.body.classList.remove('sidebar-open'); ov.classList.remove('active'); };
    document.getElementById('logoutBtn').onclick = () => Auth.logout();
    return { user, el: document.getElementById('pageContent') };
  }
};

window.Fmt = Fmt; window.UI = UI; window.Data = Data; window.Rentals = Rentals; window.Layout = Layout; window.SUIT = SUIT;
