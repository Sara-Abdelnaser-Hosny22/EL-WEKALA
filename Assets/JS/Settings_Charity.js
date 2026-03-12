/* ═══════════════════════════════════════
   SETTINGS_CHARITY.JS — Charity Settings
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

function getUser() { try { return JSON.parse(localStorage.getItem('user')); } catch(e) { return null; } }
function escapeHtml(s) { return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60) return 'Just now';
  if (d < 3600) return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}
function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ── Toast ──
function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const t = document.createElement('div');
  t.className = `toast-message ${type}`;
  t.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ── Tabs ──
function initTabs() {
  const btns = document.querySelectorAll('.sidebar-link[data-tab]');
  btns.forEach(btn => {
    btn.addEventListener('click', function() {
      btns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
      document.getElementById(`tab-${this.dataset.tab}`)?.classList.add('active');
    });
  });
  const tabParam = new URLSearchParams(window.location.search).get('tab');
  if (tabParam) document.querySelector(`.sidebar-link[data-tab="${tabParam}"]`)?.click();
}

// ── Sidebar ──
function renderSidebar(user) {
  const name  = user.charityName || user.name || 'Charity';
  const email = user.email || user.charityEmail || '';
  const el = id => document.getElementById(id);
  if (el('sidebarAvatar')) el('sidebarAvatar').textContent = name.charAt(0).toUpperCase();
  if (el('sidebarName'))   el('sidebarName').textContent   = name;
  if (el('sidebarEmail'))  el('sidebarEmail').textContent  = email;
}

// ── Auth Area ──
function renderAuthArea() {
  const authArea = document.getElementById('authArea'); if (!authArea) return;
  const user = getUser();
  if (!user) { authArea.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const name = user.charityName || user.email || 'Charity';
  authArea.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile_Charity.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Donations_Charity.html"><i class="bi bi-building-heart"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="Settings_Charity.html"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

// ── Settings Key ──
function getSettingsKey() { const u = getUser(); return u ? `settings_${u.email||u._id}` : null; }

// ── Load Settings ──
function loadSettings() {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};

  ['notif_donations','notif_status','notif_announcements'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = saved[id] !== undefined ? saved[id] : id !== 'notif_announcements';
  });

  ['privacy_profile','privacy_donations'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = saved[id] !== undefined ? saved[id] : true;
  });

  // Theme
  const theme = saved.theme || 'light';
  applyTheme(theme);

  // Language
  const langEl = document.getElementById('langSelect');
  if (langEl) langEl.value = saved.lang || 'en';
}

// ── Save Notifications ──
function saveNotifSettings() {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  ['notif_donations','notif_status','notif_announcements'].forEach(id => {
    const el = document.getElementById(id);
    if (el) saved[id] = el.checked;
  });
  localStorage.setItem(key, JSON.stringify(saved));
  showToast('Notification preferences saved!', 'success');
  addNotification('Settings Updated 🔔', 'Your notification preferences have been saved.', 'bi-bell-fill');
}

// ── Save Privacy ──
function savePrivacySettings() {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  ['privacy_profile','privacy_donations'].forEach(id => {
    const el = document.getElementById(id);
    if (el) saved[id] = el.checked;
  });
  localStorage.setItem(key, JSON.stringify(saved));
  showToast('Privacy settings saved!', 'success');
  addNotification('Settings Updated 🔒', 'Your privacy settings have been saved.', 'bi-shield-lock-fill');
}

// ── Theme ──
function setTheme(theme) {
  applyTheme(theme);
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  saved.theme = theme;
  localStorage.setItem(key, JSON.stringify(saved));
}

function applyTheme(theme) {
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`theme_${theme}`)?.classList.add('active');
  document.body.setAttribute('data-theme', theme);
}

// ── Language ──
function saveLang(lang) {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  saved.lang = lang;
  localStorage.setItem(key, JSON.stringify(saved));
  showToast('Language preference saved!', 'success');
}

// ── Danger Zone ──
function deactivateAccount() {
  if (!confirm('Are you sure you want to deactivate your charity account?')) return;
  showToast('Account deactivated. Signing out...', 'info');
  setTimeout(() => { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }, 2000);
}

function deleteAccount() { document.getElementById('deleteModal').style.display = 'flex'; }
function closeModal()     { document.getElementById('deleteModal').style.display = 'none'; }

async function confirmDeleteAccount() {
  const user = getUser(); if (!user) return;
  const btn = document.querySelector('.btn-confirm-delete');
  btn.disabled = true; btn.textContent = 'Deleting...';
  try {
    const res = await fetch(`${API_BASE}/api/account/${user._id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed');
    localStorage.clear();
    window.location.href = 'Signin.html';
  } catch (err) {
    showToast('Failed to delete account. Please try again.', 'error');
    btn.disabled = false; btn.textContent = 'Yes, Delete';
    closeModal();
  }
}

// ── Notifications ──
function getNotifKey() { const u = getUser(); return u ? `notifications_${u.email||u._id}` : null; }

function addNotification(title, text, icon='bi-bell') {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
}

function markAsRead(id) {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key))||[]).map(n => n.id===id?{...n,read:true}:n)));
  renderNotifications();
}

function deleteNotification(id) {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key))||[]).filter(n => n.id!==id)));
  renderNotifications();
}

function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, '[]'); renderNotifications();
}

function renderNotifications() {
  const key = getNotifKey();
  const listEl  = document.getElementById('notifList');
  const countEl = document.getElementById('notifCount');
  if (!listEl || !countEl) return;
  const notifs = key ? (JSON.parse(localStorage.getItem(key))||[]) : [];
  countEl.textContent = notifs.filter(n => !n.read).length;
  countEl.classList.remove('d-none');
  if (!notifs.length) {
    listEl.innerHTML = `<li class="notif-empty"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`;
    return;
  }
  listEl.innerHTML = notifs.map(n => `
    <li class="notif-item ${n.read?'':'unread'}" onclick="markAsRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon||'bi-bell')}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.title)}</div>
        <div class="notif-text">${escapeHtml(n.text)}</div>
        <div class="notif-time">${timeAgo(n.time)}</div>
      </div>
      <button class="notif-delete-btn" onclick="event.stopPropagation();deleteNotification(${n.id})">
        <i class="bi bi-x-lg"></i>
      </button>
    </li>`).join('');
}

// ── Exports ──
window.logout = logout; window.saveNotifSettings = saveNotifSettings;
window.savePrivacySettings = savePrivacySettings; window.setTheme = setTheme;
window.saveLang = saveLang; window.deactivateAccount = deactivateAccount;
window.deleteAccount = deleteAccount; window.closeModal = closeModal;
window.confirmDeleteAccount = confirmDeleteAccount;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead = markAsRead; window.deleteNotification = deleteNotification;

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }
  if (user.accountType !== 'charity') { window.location.href = 'Settings.html'; return; }

  renderAuthArea(); renderNotifications();
  renderSidebar(user); initTabs(); loadSettings();

  if (document.getElementById('year')) document.getElementById('year').textContent = new Date().getFullYear();

  document.getElementById('deleteModal')?.addEventListener('click', e => {
    if (e.target === document.getElementById('deleteModal')) closeModal();
  });
  document.getElementById('newsletterForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const msg = document.getElementById('newsletterMsg');
    if (msg) { msg.textContent = '✅ Subscribed!'; msg.style.color = 'green'; }
  });
});