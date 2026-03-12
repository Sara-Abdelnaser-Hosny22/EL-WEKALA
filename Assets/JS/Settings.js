/* ═══════════════════════════════════════
   SETTINGS.JS — Personal
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';
let allProducts = [];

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
  const name  = user.name || user.username || 'User';
  const email = user.email || '';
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
  const name = user.name || user.username || user.email || 'User';
  authArea.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Orders.html"><i class="bi bi-bag"></i><span>My Orders</span></a></li>
        <li><a class="dropdown-item" href="My_Listings.html"><i class="bi bi-box-seam"></i><span>My Listings</span></a></li>
        <li><a class="dropdown-item" href="My_Donations.html"><i class="bi bi-heart-fill"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Settings.html"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

// ── Cart ──
function updateCartCount() {
  const user = getUser();
  const el = document.getElementById('cartCount'); if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const cart = JSON.parse(localStorage.getItem(`cart_${user.email||user._id}`)) || [];
  el.textContent = cart.reduce((s,i) => s + i.quantity, 0);
}

// ── Settings Key ──
function getSettingsKey() { const u = getUser(); return u ? `settings_${u.email||u._id}` : null; }

// ── Load Settings ──
function loadSettings() {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};

  ['notif_orders','notif_messages','notif_donations','notif_promo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = saved[id] !== undefined ? saved[id] : id !== 'notif_promo';
  });

  ['privacy_profile','privacy_listings','privacy_messages'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = saved[id] !== undefined ? saved[id] : true;
  });

  // Theme
  const theme = saved.theme || 'light';
  applyTheme(theme, false);

  // Language
  const lang = saved.lang || 'en';
  const langEl = document.getElementById('langSelect');
  if (langEl) langEl.value = lang;
}

// ── Save Notifications ──
function saveNotifSettings() {
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  ['notif_orders','notif_messages','notif_donations','notif_promo'].forEach(id => {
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
  ['privacy_profile','privacy_listings','privacy_messages'].forEach(id => {
    const el = document.getElementById(id);
    if (el) saved[id] = el.checked;
  });
  localStorage.setItem(key, JSON.stringify(saved));
  showToast('Privacy settings saved!', 'success');
  addNotification('Settings Updated 🔒', 'Your privacy settings have been saved.', 'bi-shield-lock-fill');
}

// ── Theme ──
function setTheme(theme) {
  applyTheme(theme, true);
  const key = getSettingsKey(); if (!key) return;
  const saved = JSON.parse(localStorage.getItem(key)) || {};
  saved.theme = theme;
  localStorage.setItem(key, JSON.stringify(saved));
}

function applyTheme(theme, save) {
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
  if (!confirm('Are you sure you want to deactivate your account?')) return;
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

// ── Search ──
async function loadProductsForSearch() {
  try {
    const res = await fetch(`${API_BASE}/api/listings`); if (!res.ok) return;
    const data = await res.json();
    allProducts = (data.listings||[]).map(l => ({
      dbId: l._id, title: l.title, price: l.price,
      category: l.category||'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch(e) {}
}

function liveSearch(query) {
  const dropdown = document.getElementById('searchDropdown');
  const list = document.getElementById('searchDropdownList');
  if (!dropdown || !list) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display = 'none'; return; }
  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  if (!matched.length) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No results for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
  }
  list.innerHTML = matched.slice(0,5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${escapeHtml(p.title)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price} EGP</div>
      </div>
    </div>`).join('');
  dropdown.style.display = 'block';
}

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if(d) d.style.display='none'; }
function applySearch() {
  const input = document.getElementById('searchInput'); if (!input) return;
  closeSearchDropdown();
  if (input.value.trim()) window.location.href = `Shopping.html?search=${encodeURIComponent(input.value.trim())}`;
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
  if (!notifs.length) { listEl.innerHTML = `<li class="notif-empty"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`; return; }
  listEl.innerHTML = notifs.map(n => `
    <li class="notif-item ${n.read?'':'unread'}" onclick="markAsRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon||'bi-bell')}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.title)}</div>
        <div class="notif-text">${escapeHtml(n.text)}</div>
        <div class="notif-time">${timeAgo(n.time)}</div>
      </div>
      <button class="notif-delete-btn" onclick="event.stopPropagation();deleteNotification(${n.id})"><i class="bi bi-x-lg"></i></button>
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
window.liveSearch = liveSearch; window.applySearch = applySearch;
window.closeSearchDropdown = closeSearchDropdown;

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }
  if (user.accountType === 'charity') { window.location.href = 'Settings_Charity.html'; return; }

  renderAuthArea(); updateCartCount(); renderNotifications();
  renderSidebar(user); initTabs(); loadSettings();
  loadProductsForSearch();

  if (document.getElementById('year')) document.getElementById('year').textContent = new Date().getFullYear();

  document.addEventListener('click', e => {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });
  document.getElementById('deleteModal')?.addEventListener('click', e => {
    if (e.target === document.getElementById('deleteModal')) closeModal();
  });
  document.getElementById('newsletterForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const msg = document.getElementById('newsletterMsg');
    if (msg) { msg.textContent = '✅ Subscribed!'; msg.style.color = 'green'; }
  });
});