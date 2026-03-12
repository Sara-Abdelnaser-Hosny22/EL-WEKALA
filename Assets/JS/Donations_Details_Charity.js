/* ═══════════════════════════════════════
   DONATIONS DETAILS CHARITY PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let currentDonationId   = null;
let currentDonationData = null;
let rejectModal         = null;

// ════════════════════════════════════════
//  TRACKER CONFIG
// ════════════════════════════════════════
const TRACKER_STEPS = {
  Pending: [
    { label: 'Pending',          sub: 'Awaiting your response', icon: 'bi-hourglass-split',   state: 'active' },
    { label: 'Accepted',         sub: 'Pending...',             icon: 'bi-hand-thumbs-up',    state: '' },
    { label: 'Pickup Scheduled', sub: 'Pending...',             icon: 'bi-calendar2-heart',   state: '' },
    { label: 'Out for Pickup',   sub: 'Pending...',             icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',             icon: 'bi-check-circle-fill', state: '' }
  ],
  Accepted: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'You approved',           icon: 'bi-hand-thumbs-up',    state: 'active' },
    { label: 'Pickup Scheduled', sub: 'Waiting donor...',       icon: 'bi-calendar2-heart',   state: '' },
    { label: 'Out for Pickup',   sub: 'Pending...',             icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',             icon: 'bi-check-circle-fill', state: '' }
  ],
  PickupScheduled: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',                   icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Confirmed',              icon: 'bi-calendar2-heart',   state: 'active' },
    { label: 'Out for Pickup',   sub: 'Action needed',          icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',             icon: 'bi-check-circle-fill', state: '' }
  ],
  OutForPickup: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',                   icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Done',                   icon: 'bi-calendar2-heart',   state: 'done'   },
    { label: 'Out for Pickup',   sub: 'On the way',             icon: 'bi-truck',             state: 'active' },
    { label: 'Completed',        sub: 'Action needed',          icon: 'bi-check-circle-fill', state: '' }
  ],
  Received: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',                   icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Done',                   icon: 'bi-calendar2-heart',   state: 'done'   },
    { label: 'Out for Pickup',   sub: 'Done',                   icon: 'bi-truck',             state: 'done'   },
    { label: 'Completed ✓',      sub: 'All done!',              icon: 'bi-check-circle-fill', state: 'active' }
  ],
  Rejected: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'      },
    { label: 'Rejected',         sub: 'By you',                 icon: 'bi-x-circle',          state: 'cancelled' },
    { label: 'Closed',           sub: '—',                      icon: 'bi-lock',              state: '' }
  ],
  Cancelled: [
    { label: 'Pending',          sub: 'Done',                   icon: 'bi-hourglass-split',   state: 'done'      },
    { label: 'Cancelled',        sub: 'By donor',               icon: 'bi-slash-circle',      state: 'cancelled' },
    { label: 'Closed',           sub: '—',                      icon: 'bi-lock',              state: '' }
  ]
};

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
  return new Date(iso).toLocaleDateString('en-GB', {
    day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:true
  });
}

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// ════════════════════════════════════════
//  FETCH DONATION
// ════════════════════════════════════════
async function fetchDonation(id) {
  try {
    const res  = await fetch(`${API_BASE}/api/donations/${id}`);
    const data = await res.json();
    if (!res.ok || !data.donation) { showError(); return; }
    currentDonationData = data.donation;
    renderDonation(data.donation);
  } catch (err) {
    console.error(err);
    showError();
  }
}

// ════════════════════════════════════════
//  RENDER DONATION
// ════════════════════════════════════════
function renderDonation(donation) {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('donationContent').classList.remove('d-none');

  const shortId  = '#' + donation._id.slice(-8).toUpperCase();
  const status   = donation.status;
  const donorName = donation.donor?.username || donation.donor?.email || '—';

  document.getElementById('detailDonationId').textContent   = shortId;
  document.getElementById('detailDonationDate').textContent = formatDate(donation.createdAt);
  document.getElementById('detailDonorName').textContent    = donorName;

  const statusLabels = {
    Pending:         'Pending',
    Accepted:        'Accepted',
    Rejected:        'Rejected',
    Cancelled:       'Cancelled',
    PickupScheduled: 'Pickup Scheduled',
    OutForPickup:    'Out for Pickup',
    Received:        'Completed ✓'
  };

  const badge = document.getElementById('detailStatusBadge');
  badge.textContent = statusLabels[status] || status;
  badge.className   = `donation-status-badge badge-${status}`;

  renderTracker(status);
  renderItems(donation.items || []);
  renderDonorInfo(donation.donor);
  renderPickupInfo(donation.pickup);
  renderActions(donation);
}

// ════════════════════════════════════════
//  TRACKER
// ════════════════════════════════════════
function renderTracker(status) {
  const steps = TRACKER_STEPS[status] || TRACKER_STEPS['Pending'];
  const wrap  = document.getElementById('donationTracker');
  let html = '';
  steps.forEach((step, i) => {
    html += `
      <div class="tracker-step ${step.state}">
        <div class="tracker-dot"><i class="bi ${step.icon}"></i></div>
        <div class="tracker-label">${escapeHtml(step.label)}</div>
        <div class="tracker-sub">${escapeHtml(step.sub)}</div>
      </div>`;
    if (i < steps.length - 1)
      html += `<div class="tracker-line ${step.state === 'done' ? 'done' : ''}"></div>`;
  });
  wrap.innerHTML = html;
}

// ════════════════════════════════════════
//  ITEMS
// ════════════════════════════════════════
function renderItems(items) {
  const el = document.getElementById('donationItemsList');
  if (!items.length) {
    el.innerHTML = '<p class="text-muted small">No items found.</p>';
    return;
  }

  el.innerHTML = items.map(item => {
    const imgSrc = item.imageUrl
      ? `${API_BASE}/${item.imageUrl}`
      : 'Assets/Images/product1.jpeg';

    const sizes = (item.sizes || []).map(s => {
      const hasDims = s.length || s.width;
      const dims = hasDims
        ? `<span class="size-dims"><i class="bi bi-rulers me-1"></i>${s.length || 0} × ${s.width || 0} cm</span>`
        : '';
      return `
        <div class="size-pill-wrap">
          <span class="size-pill">
            ${escapeHtml(s.size)} <span class="size-qty">×${s.stock}</span>
          </span>
          ${dims}
        </div>`;
    }).join('');

    return `
      <div class="donation-item-row">
        <img src="${imgSrc}"
             class="donation-item-img"
             alt="${escapeHtml(item.title || '')}"
             onerror="this.src='Assets/Images/product1.jpeg'">
        <div class="donation-item-details">
          <div class="donation-item-title">${escapeHtml(item.title || 'Item')}</div>
          <div class="donation-item-category">
            <i class="bi bi-tag me-1"></i>${escapeHtml(item.category || 'General')}
          </div>
          <div class="donation-item-sizes mt-2">${sizes}</div>
        </div>
      </div>`;
  }).join('');
}

// ════════════════════════════════════════
//  DONOR INFO
// ════════════════════════════════════════
function renderDonorInfo(donor) {
  const el = document.getElementById('donorInfo');
  if (!donor) { el.innerHTML = '<p class="text-muted small">Not available</p>'; return; }
  el.innerHTML = `
    <div><strong>${escapeHtml(donor.username || donor.email || '—')}</strong></div>
    ${donor.email ? `<div><i class="bi bi-envelope me-1 text-muted"></i>${escapeHtml(donor.email)}</div>` : ''}
    ${donor.phone ? `<div><i class="bi bi-telephone me-1 text-muted"></i>${escapeHtml(donor.phone)}</div>` : ''}
  `;
}

// ════════════════════════════════════════
//  PICKUP INFO
// ════════════════════════════════════════
function renderPickupInfo(pickup) {
  const card = document.getElementById('pickupInfoCard');
  const el   = document.getElementById('pickupInfo');
  if (!pickup || !pickup.name) { card.classList.add('d-none'); return; }

  card.classList.remove('d-none');
  el.innerHTML = `
    <div><strong>${escapeHtml(pickup.name)}</strong></div>
    <div><i class="bi bi-telephone me-1 text-muted"></i>${escapeHtml(pickup.phone)}</div>
    <div><i class="bi bi-geo-alt me-1 text-muted"></i>${escapeHtml(pickup.street)}</div>
    <div class="ms-3">${escapeHtml(pickup.city)}, ${escapeHtml(pickup.gov)}</div>
    ${pickup.postal ? `<div class="ms-3 text-muted">Postal: ${escapeHtml(pickup.postal)}</div>` : ''}
    ${pickup.scheduledDate ? `<div><i class="bi bi-calendar me-1 text-muted"></i>Date: ${escapeHtml(pickup.scheduledDate)}</div>` : ''}
    ${pickup.notes ? `<div class="mt-2 text-muted"><i class="bi bi-chat-dots me-1"></i>${escapeHtml(pickup.notes)}</div>` : ''}
  `;
}

// ════════════════════════════════════════
//  ACTIONS — CHARITY PERSPECTIVE
// ════════════════════════════════════════
function renderActions(donation) {
  const el     = document.getElementById('donationActions');
  const status = donation.status;

  if (status === 'Pending') {
    el.innerHTML = `
      <p class="text-muted small mb-2">
        <i class="bi bi-hourglass-split me-1"></i>This donation is waiting for your response.
      </p>
      <button class="btn-action primary w-100" onclick="acceptDonation('${donation._id}')">
        <i class="bi bi-hand-thumbs-up"></i> Accept Donation
      </button>
      <button class="btn-action danger w-100 mt-2" onclick="openRejectModal('${donation._id}')">
        <i class="bi bi-x-circle"></i> Reject Donation
      </button>`;

  } else if (status === 'Accepted') {
    el.innerHTML = `
      <div class="accepted-alert mb-3">
        <i class="bi bi-patch-check-fill me-2"></i>
        You accepted this donation. Waiting for donor to schedule pickup.
      </div>`;

  } else if (status === 'PickupScheduled') {
    el.innerHTML = `
      <p class="text-muted small mb-2">
        <i class="bi bi-calendar-check me-1"></i>Pickup has been scheduled by the donor.
      </p>
      <button class="btn-action primary w-100" onclick="markOutForPickup('${donation._id}')">
        <i class="bi bi-truck"></i> Mark as Out for Pickup
      </button>`;

  } else if (status === 'OutForPickup') {
    el.innerHTML = `
      <p class="text-muted small mb-2">
        <i class="bi bi-truck me-1"></i>Items are on the way to your charity.
      </p>
      <button class="btn-action primary w-100" onclick="markReceived('${donation._id}')">
        <i class="bi bi-check-circle-fill"></i> Mark as Received
      </button>`;

  } else if (status === 'Received') {
    el.innerHTML = `
      <div class="completed-alert">
        <i class="bi bi-check-circle-fill me-2"></i>
        Donation received successfully. Thank you! 💚
      </div>`;
    document.getElementById('actionsCard').style.background = 'rgba(25,135,84,0.06)';

  } else if (status === 'Rejected') {
    el.innerHTML = `
      <p class="text-danger small mb-0">
        <i class="bi bi-x-circle me-1"></i>
        You rejected this donation.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.65';

  } else if (status === 'Cancelled') {
    el.innerHTML = `
      <p class="text-danger small mb-0">
        <i class="bi bi-slash-circle me-1"></i>
        This donation was cancelled by the donor.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.65';
  }
}

// ════════════════════════════════════════
//  NOTIFY DONOR
// ════════════════════════════════════════
function addNotificationForDonor(donor, title, text, icon = 'bi-bell') {
  if (!donor) return;
  const donorKey = `notifications_${donor.email || donor._id}`;
  const notifs   = JSON.parse(localStorage.getItem(donorKey)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(donorKey, JSON.stringify(notifs));
}

// ════════════════════════════════════════
//  ACCEPT
// ════════════════════════════════════════
async function acceptDonation(id) {
  const user = getCurrentUser();
  const btn  = event.target.closest('button');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Accepting...';

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${id}/accept`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ charityId: user._id })
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed to accept', 'error'); }
    else {
      showToast('Donation accepted! ✅', 'success');
      // نوتيفيكيشن للجمعية نفسها
      addNotification('Donation Accepted ✅', 'You accepted a donation.', 'bi-hand-thumbs-up');
      // نوتيفيكيشن للدونر
      const charityName = user.charityName || 'The charity';
      const donor       = currentDonationData?.donor;
      addNotificationForDonor(
        donor,
        '🎉 Donation Accepted!',
        `${charityName} has accepted your donation. Please go to Donation Details to schedule your pickup.`,
        'bi-hand-thumbs-up'
      );
      setTimeout(() => fetchDonation(id), 1200);
    }
  } catch { showToast('Network error', 'error'); }
  finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-hand-thumbs-up"></i> Accept Donation';
  }
}

// ════════════════════════════════════════
//  REJECT
// ════════════════════════════════════════
function openRejectModal(id) {
  currentDonationId = id;
  rejectModal.show();
}

async function confirmReject() {
  const user   = getCurrentUser();
  const reason = document.getElementById('rejectReason').value.trim();
  const btn    = document.getElementById('confirmRejectBtn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Rejecting...';

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${currentDonationId}/reject`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ charityId: user._id, reason })
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed to reject', 'error'); }
    else {
      showToast('Donation rejected.', 'info');
      addNotification('Donation Rejected', 'You rejected a donation.', 'bi-x-circle');
      rejectModal.hide();
      setTimeout(() => fetchDonation(currentDonationId), 1200);
    }
  } catch { showToast('Network error', 'error'); }
  finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-x-circle me-1"></i>Reject Donation';
  }
}

// ════════════════════════════════════════
//  OUT FOR PICKUP
// ════════════════════════════════════════
async function markOutForPickup(id) {
  const btn = event.target.closest('button');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Updating...';

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${id}/out-for-pickup`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed to update', 'error'); }
    else {
      showToast('Marked as Out for Pickup! 🚚', 'success');
      addNotification('Out for Pickup 🚚', 'Donation is now out for pickup.', 'bi-truck');
      setTimeout(() => fetchDonation(id), 1200);
    }
  } catch { showToast('Network error', 'error'); }
  finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-truck"></i> Mark as Out for Pickup';
  }
}

// ════════════════════════════════════════
//  RECEIVED
// ════════════════════════════════════════
async function markReceived(id) {
  const btn = event.target.closest('button');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Updating...';

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${id}/received`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed to update', 'error'); }
    else {
      showToast('Donation received! 💚', 'success');
      addNotification('Donation Completed 💚', 'You have received the donation successfully.', 'bi-check-circle-fill');
      setTimeout(() => fetchDonation(id), 1200);
    }
  } catch { showToast('Network error', 'error'); }
  finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-check-circle-fill"></i> Mark as Received';
  }
}

function showError() {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('errorState').classList.remove('d-none');
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function addNotification(title, text, icon = 'bi-bell') {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
  const btn = document.getElementById('notifBtn');
  if (btn) { btn.classList.add('bell-ring'); setTimeout(() => btn.classList.remove('bell-ring'), 800); }
}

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
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const u  = getCurrentUser();
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(`cart_${u.email || u._id}`)) || [];
  el.textContent = cart.reduce((s, i) => s + i.quantity, 0);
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
        <li><a class="dropdown-item" href="My_Donations_Charity.html"><i class="bi bi-building-heart"></i><span>My Donations</span></a></li>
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
window.acceptDonation        = acceptDonation;
window.openRejectModal       = openRejectModal;
window.confirmReject         = confirmReject;
window.markOutForPickup      = markOutForPickup;
window.markReceived          = markReceived;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!user) { window.location.href = 'Signin.html'; return; }
  if (user.accountType !== 'charity') { window.location.href = 'Donation_Details.html'; return; }

  rejectModal = new bootstrap.Modal(document.getElementById('rejectModal'));

  const params = new URLSearchParams(window.location.search);
  const id     = params.get('id');
  if (!id) { showError(); return; }

  currentDonationId = id;

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  fetchDonation(id);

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