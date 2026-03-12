/* ═══════════════════════════════════════
   DONATIONS CHARITY PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE   = 'http://localhost:3000';
let allDonations = [];

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch(e) { return null; }
}
function getNotifKey() {
  const u = getCurrentUser();
  return u ? `notifications_${u.email || u._id}` : null;
}
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}

const STATUS_CONFIG = {
  Pending:         { label: 'Pending',         class: 'status-pending',   icon: 'bi-hourglass-split' },
  Accepted:        { label: 'Accepted',         class: 'status-accepted',  icon: 'bi-check-circle' },
  Rejected:        { label: 'Rejected',         class: 'status-rejected',  icon: 'bi-x-circle' },
  Cancelled:       { label: 'Cancelled',        class: 'status-cancelled', icon: 'bi-slash-circle' },
  PickupScheduled: { label: 'Pickup Scheduled', class: 'status-scheduled', icon: 'bi-calendar-check' },
  OutForPickup:    { label: 'Out for Pickup',   class: 'status-pickup',    icon: 'bi-truck' },
  Received:        { label: 'Completed ✓',      class: 'status-completed', icon: 'bi-check-circle-fill' }
};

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
//  LOAD DONATIONS
// ════════════════════════════════════════
async function loadDonations() {
  const user = getCurrentUser();
  if (!user) return;
  try {
    const res  = await fetch(`${API_BASE}/api/donations/charity/${user._id}`);
    const data = await res.json();
    const all = data.donations || [];
    // بس التبرعات النشطة
    allDonations = all.filter(d => d.status === 'Pending');
    document.getElementById('loadingState').classList.add('d-none');
    renderCards(allDonations);
  } catch (err) {
    console.error('loadDonations error:', err);
    document.getElementById('loadingState').classList.add('d-none');
    showToast('Failed to load donations', 'error');
  }
}

// ════════════════════════════════════════
//  RENDER CARDS
// ════════════════════════════════════════
function renderCards(donations) {
  const grid = document.getElementById('donationsGrid');

  if (!donations.length) {
    grid.innerHTML = `
      <div class="empty-cards">
        <div class="empty-icon-wrap mb-3">
          <i class="bi bi-heart"></i>
        </div>
        <h5 class="mt-2 mb-2 fw-bold">No pending donations</h5>
        <p class="text-muted mb-0">No new donations waiting for your response.</p>
      </div>`;
    return;
  }

  grid.innerHTML = donations.map(d => {
    const cfg        = STATUS_CONFIG[d.status] || STATUS_CONFIG['Pending'];
    const donorName  = d.donor?.username || d.donor?.email || 'Unknown Donor';
    const donorEmail = d.donor?.email || '';
    const itemCount  = d.items?.length || 0;
    const shortId    = '#' + d._id.slice(-8).toUpperCase();
    const isDisabled = d.status === 'Received' || d.status === 'Rejected' || d.status === 'Cancelled';

    const previewImgs = (d.items || []).slice(0, 3).map(item =>
      item.imageUrl
        ? `<img src="${API_BASE}/${item.imageUrl}" class="items-preview-img" alt="" onerror="this.style.display='none'">`
        : `<div class="items-preview-placeholder"><i class="bi bi-image"></i></div>`
    ).join('');

    return `
      <div class="donation-card ${isDisabled ? 'opacity-75' : ''}">
        <div class="donation-card-header">
          <div>
            <div class="donation-card-id">${shortId}</div>
            <div class="donation-card-date"><i class="bi bi-calendar3 me-1"></i>${formatDate(d.createdAt)}</div>
          </div>
          <span class="donation-status-badge ${cfg.class}">
            <i class="bi ${cfg.icon} me-1"></i>${cfg.label}
          </span>
        </div>
        <div class="donation-card-body">
          <div class="donor-row">
            <div class="donor-avatar"><i class="bi bi-person-heart"></i></div>
            <div>
              <div class="donor-name">${escapeHtml(donorName)}</div>
              ${donorEmail ? `<div class="donor-email">${escapeHtml(donorEmail)}</div>` : ''}
            </div>
          </div>
          <div class="items-preview">
            <div class="items-preview-imgs">${previewImgs}</div>
            <span class="items-count">
              <i class="bi bi-box-seam me-1 text-muted"></i>
              ${itemCount} item${itemCount !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <div class="donation-card-footer">
          <span class="text-muted" style="font-size:0.78rem;">
            <i class="bi bi-clock me-1"></i>${formatDate(d.createdAt)}
          </span>
          <button class="btn-view-card"
                  onclick="window.location.href='Donations_Details_Charity.html?id=${d._id}'"
                  ${isDisabled ? 'disabled' : ''}>
            <i class="bi bi-eye"></i> View
          </button>
        </div>
      </div>`;
  }).join('');
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60) return 'Just now';
  if (d < 3600) return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}

function renderNotifications() {
  const key     = getNotifKey();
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
    <li class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon||'bi-bell')}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.title)}</div>
        <div class="notif-text">${escapeHtml(n.text)}</div>
        <div class="notif-time">${timeAgo(n.time)}</div>
      </div>
      <button class="notif-delete-btn" onclick="event.stopPropagation(); deleteNotification(${n.id})">
        <i class="bi bi-x-lg"></i>
      </button>
    </li>`).join('');
}

function markNotifRead(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? {...n, read:true} : n)));
  renderNotifications();
}
function deleteNotification(id) {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key))||[]).filter(n => n.id !== id)));
  renderNotifications();
}
function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, '[]');
  renderNotifications();
}

// ════════════════════════════════════════
//  AUTH AREA
// ════════════════════════════════════════
function renderAuthArea() {
  const area = document.getElementById('authArea'); if (!area) return;
  const user = getCurrentUser();
  if (!user) { area.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const name = user.charityName || user.username || user.email;
  area.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile_Charity.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Donations_Charity.html"><i class="bi bi-heart"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="Account_Charity.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ════════════════════════════════════════
//  GLOBALS
// ════════════════════════════════════════
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  renderAuthArea();
  renderNotifications();
  loadDonations();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const msg = document.getElementById('newsletterMsg');
      if (msg) { msg.textContent = '✅ Subscribed!'; msg.style.color = 'green'; }
    });
  }
});