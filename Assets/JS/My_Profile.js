/* ═══════════════════════════════════════
   MY_PROFILE.JS — Personal Account
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';
let allProducts = [];

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch (e) { return null; }
}

function escapeHtml(s) {
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }
function setValue(id, val) { const el = document.getElementById(id); if (el) el.value = val ?? ''; }

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ════════════════════════════════════════
//  TABS
// ════════════════════════════════════════
function initTabs() {
  const btns = document.querySelectorAll('.sidebar-link[data-tab]');
  btns.forEach(btn => {
    btn.addEventListener('click', function () {
      btns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
      document.getElementById(`tab-${this.dataset.tab}`)?.classList.add('active');
    });
  });
  const tabParam = new URLSearchParams(window.location.search).get('tab');
  if (tabParam) document.querySelector(`.sidebar-link[data-tab="${tabParam}"]`)?.click();
}

// ════════════════════════════════════════
//  AUTH AREA — Personal
// ════════════════════════════════════════
function renderAuthArea() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;
  const user = getUser();
  if (!user) { authArea.innerHTML = `<a href="Signin.html" class="btn btn-join text-decoration-none">Join Us</a>`; return; }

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
        <li><a class="dropdown-item" href="Account.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

// ════════════════════════════════════════
//  SIDEBAR
// ════════════════════════════════════════
function renderSidebar(user) {
  const name  = user.name || user.username || 'User';
  const email = user.email || '';
  const el = id => document.getElementById(id);
  if (el('sidebarAvatar')) el('sidebarAvatar').textContent = name.charAt(0).toUpperCase();
  if (el('sidebarName'))   el('sidebarName').textContent   = name;
  if (el('sidebarEmail'))  el('sidebarEmail').textContent  = email;
}

// ════════════════════════════════════════
//  LOAD PROFILE
// ════════════════════════════════════════
async function loadProfileFromAPI() {
  const user = getUser();
  if (!user) return;
  try {
    const res  = await fetch(`${API_BASE}/api/account/${user._id}/profile`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    const fresh = { ...user, ...data.user };
    localStorage.setItem('user', JSON.stringify(fresh));
    renderSidebar(fresh);
    populateForm(fresh);
    renderAuthArea();
  } catch (err) {
    renderSidebar(user);
    populateForm(user);
  }
}

function populateForm(user) {
  setValue('profileName',        user.name || user.username || '');
  setValue('profileEmail',       user.email || '');
  setValue('profilePhone',       user.phone || '');
  setValue('profileAccountType', 'Personal Account');
}

// ════════════════════════════════════════
//  SAVE PERSONAL INFO
// ════════════════════════════════════════
async function handlePersonalSubmit(e) {
  e.preventDefault();
  const user = getUser(); if (!user) return;
  const btn  = document.querySelector('#personalForm .btn-save');
  btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Saving...';

  const payload = {
    name:  document.getElementById('profileName')?.value.trim(),
    phone: document.getElementById('profilePhone')?.value.trim(),
    email: document.getElementById('profileEmail')?.value.trim(),
  };

  try {
    const res  = await fetch(`${API_BASE}/api/account/${user._id}/profile`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Update failed');
    const updated = { ...user, ...data.user };
    localStorage.setItem('user', JSON.stringify(updated));
    renderSidebar(updated);
    renderAuthArea();
    showToast('Profile updated successfully!', 'success');
    addNotification('Profile Updated ✅', 'Your profile has been updated successfully.', 'bi-person-fill');
  } catch (err) {
    showToast(err.message || 'Failed to update profile', 'error');
  } finally {
    btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-circle-fill"></i> Save Changes';
  }
}

// ════════════════════════════════════════
//  CHANGE PASSWORD
// ════════════════════════════════════════
async function handlePasswordSubmit(e) {
  e.preventDefault();
  const user = getUser(); if (!user) return;
  const current = document.getElementById('currentPassword').value;
  const newPass  = document.getElementById('newPassword').value;
  const confirm  = document.getElementById('confirmPassword').value;

  if (!current || !newPass || !confirm) { showToast('Please fill all fields', 'error'); return; }
  if (newPass !== confirm)              { showToast('New passwords do not match', 'error'); return; }
  if (newPass.length < 6)              { showToast('Password must be at least 6 characters', 'error'); return; }

  const btn = document.querySelector('#passwordForm .btn-save');
  btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Updating...';

  try {
    const res  = await fetch(`${API_BASE}/api/account/${user._id}/password`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: current, newPassword: newPass })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Update failed');
    showToast('Password updated successfully!', 'success');
    addNotification('Password Changed 🔒', 'Your password has been updated successfully.', 'bi-lock-fill');
    e.target.reset();
  } catch (err) {
    showToast(err.message || 'Failed to update password', 'error');
  } finally {
    btn.disabled = false; btn.innerHTML = '<i class="bi bi-shield-lock-fill"></i> Update Password';
  }
}

function togglePass(inputId, btn) {
  const input = document.getElementById(inputId);
  const icon  = btn.querySelector('i');
  input.type     = input.type === 'password' ? 'text' : 'password';
  icon.className = input.type === 'text' ? 'bi bi-eye-slash' : 'bi bi-eye';
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const user = getUser();
  const el   = document.getElementById('cartCount'); if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const cart = JSON.parse(localStorage.getItem(`cart_${user.email || user._id}`)) || [];
  el.textContent = cart.reduce((s, i) => s + i.quantity, 0);
}

// ════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════
async function loadProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`); if (!res.ok) return;
    const data = await res.json();
    allProducts = (data.listings || []).map(l => ({
      dbId: l._id, title: l.title, price: l.price,
      category: l.category || 'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch (e) { console.error(e); }
}

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const q = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${q})`, 'gi'), `<span class="search-highlight">$1</span>`);
}

function liveSearch(query) {
  const dropdown = document.getElementById('searchDropdown');
  const list     = document.getElementById('searchDropdownList');
  if (!dropdown || !list) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display = 'none'; return; }

  const matched = allProducts.filter(p =>
    p.title.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q))
  );

  if (!matched.length) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No products found for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
  }

  list.innerHTML = matched.slice(0,5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${highlightMatch(p.title, q)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd;font-size:0.8rem;"></i>
    </div>`).join('');

  if (matched.length > 5)
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); applySearch()">View all ${matched.length} results →</div>`;

  dropdown.style.display = 'block';
}

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if (d) d.style.display = 'none'; }

function applySearch() {
  const input = document.getElementById('searchInput'); if (!input) return;
  const q = input.value.trim(); closeSearchDropdown();
  if (q) window.location.href = `Shopping.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function getNotifKey() { const u = getUser(); return u ? `notifications_${u.email||u._id}` : null; }

function addNotification(title, text, icon = 'bi-bell') {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
}

function markAsRead(id) {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key))||[]).map(n => n.id===id ? {...n,read:true} : n)));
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
  const notifs = key ? (JSON.parse(localStorage.getItem(key)) || []) : [];
  const unread = notifs.filter(n => !n.read).length;
  countEl.textContent = unread;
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
      <button class="notif-delete-btn" onclick="event.stopPropagation();deleteNotification(${n.id})"><i class="bi bi-x-lg"></i></button>
    </li>`).join('');
}

// ════════════════════════════════════════
//  EXPORTS
// ════════════════════════════════════════
window.logout                = logout;
window.togglePass            = togglePass;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.liveSearch            = liveSearch;
window.applySearch           = applySearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.addNotification       = addNotification;
window.deleteNotification    = deleteNotification;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { showToast('Please sign in', 'error'); setTimeout(() => window.location.href = 'Signin.html', 1500); return; }

  // لو charity يتحول تلقائي لصفحة الـ charity
  if (user.accountType === 'charity') { window.location.href = 'My_Profile_Charity.html'; return; }

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  initTabs();
  loadProfileFromAPI();
  loadProductsForSearch();

  document.getElementById('personalForm')?.addEventListener('submit', handlePersonalSubmit);
  document.getElementById('passwordForm')?.addEventListener('submit', handlePasswordSubmit);

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', e => {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });
});