/* ═══════════════════════════════════════
   INCOMING ORDER DETAILS — JS
   EL-WEKALA  (Seller View)
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let pickupModal      = null;
let currentOrderId   = null;
let currentListingId = null;

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
function getUser() {
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
}
function showToast(message, type = 'success') {
  const icons = { success: 'check-circle-fill', error: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type] || icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function getNotifKey() {
  const u = getUser();
  return u ? `notifications_${u.email || u._id}` : null;
}
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}
function addNotification(title, text, icon = 'bi-bell') {
  const key = getNotifKey(); if (!key) return;
  const notifications = JSON.parse(localStorage.getItem(key)) || [];
  notifications.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifications.length > 20) notifications.pop();
  localStorage.setItem(key, JSON.stringify(notifications));
  renderNotifications();
}
function renderNotifications() {
  const key        = getNotifKey();
  const notifList  = document.getElementById('notifList');
  const notifCount = document.getElementById('notifCount');
  if (!notifList || !notifCount) return;
  const notifs = key ? (JSON.parse(localStorage.getItem(key)) || []) : [];
  const unread  = notifs.filter(n => !n.read).length;
  notifCount.textContent = unread;
  notifCount.classList.remove('d-none');
  if (!notifs.length) {
    notifList.innerHTML = `<li class="notif-empty"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`;
    return;
  }
  notifList.innerHTML = notifs.map(n => `
    <li class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon || 'bi-bell')}"></i></div>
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
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? { ...n, read: true } : n)));
  renderNotifications();
}
function deleteNotification(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.filter(n => n.id !== id)));
  renderNotifications();
}
function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify([]));
  renderNotifications();
}

// ════════════════════════════════════════
//  AUTH
// ════════════════════════════════════════
function renderAuthArea() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;
  const user = getUser();
  if (!user) { authArea.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const name = user.username || user.charityName || user.email || 'User';
  authArea.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Orders.html"><i class="bi bi-bag"></i><span>My Orders</span></a></li>
        <li><a class="dropdown-item" href="My_Listings.html"><i class="bi bi-box-seam"></i><span>My Listings</span></a></li>
        <li><a class="dropdown-item" href="Incoming_Orders.html"><i class="bi bi-bag-check-fill"></i><span>Incoming Orders</span></a></li>
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Account.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}
function logout() {
  localStorage.removeItem('user');
  window.location.href = 'Signin.html';
}
function updateCartCount() {
  const user = getUser();
  const el   = document.getElementById('cartCount');
  if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const key  = `cart_${user.email || user._id}`;
  const cart = JSON.parse(localStorage.getItem(key)) || [];
  el.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}

// ════════════════════════════════════════
//  LOAD PAGE DATA
// ════════════════════════════════════════
async function loadPageData() {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  const params     = new URLSearchParams(window.location.search);
  currentListingId = params.get('listingId');
  currentOrderId   = params.get('orderId') || null;

  if (!currentListingId) { showError(); return; }

  try {
    const listingRes  = await fetch(`${API_BASE}/api/listings/${currentListingId}`);
    const listingData = await listingRes.json();
    if (!listingRes.ok || !listingData.listing) { showError(); return; }

    let order = null;
    if (currentOrderId && currentOrderId !== 'null' && currentOrderId !== '') {
      const orderRes  = await fetch(`${API_BASE}/api/orders/${currentOrderId}`);
      const orderData = await orderRes.json();
      if (orderRes.ok && orderData.order) order = orderData.order;
    }

    if (!order) {
      const sellerRes  = await fetch(`${API_BASE}/api/orders/seller/${user._id}`);
      const sellerData = await sellerRes.json();
      const found = (sellerData.orders || []).find(o =>
        o.items.some(i => String(i.listing) === String(currentListingId))
      );
      if (found) {
        order          = found;
        currentOrderId = found._id;
      }
    }

    renderPage(listingData.listing, order);
  } catch (err) {
    console.error('Load error:', err);
    showError();
  }
}

// ════════════════════════════════════════
//  RENDER PAGE
// ════════════════════════════════════════
function renderPage(listing, order) {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('pageContent').classList.remove('d-none');

  const shortId = order ? '#' + order._id.slice(-8).toUpperCase() : '—';
  document.getElementById('detailOrderId').textContent   = shortId;
  document.getElementById('detailOrderDate').textContent = order ? formatDate(order.createdAt) : '—';
  document.getElementById('detailTotal').textContent     = Number(listing.price).toLocaleString() + ' EGP';

  const pickupStatus = order?.pickupStatus || null;
  document.getElementById('detailPickupBadge').innerHTML = getPickupStatusBadge(pickupStatus);

  renderTracker(order);
  renderItems(listing, order);
  renderActionsCard(order);
  renderPickupCard(order);
}

// ════════════════════════════════════════
//  SELLER TRACKER — 5 STEPS
// ════════════════════════════════════════
function getSellerTrackerSteps(pickupStatus) {
  const steps = {
    null: [
      { label: 'New Order',          sub: 'Order received ✓',     icon: 'bi-bag-check',        state: 'done'   },
      { label: 'Upload Pickup Info', sub: 'Action needed ⚠️',     icon: 'bi-upload',           state: 'active' },
      { label: 'Ready for Pickup',   sub: 'Awaiting submission',   icon: 'bi-box-seam',         state: ''       },
      { label: 'Received',           sub: 'Awaiting confirmation', icon: 'bi-truck',            state: ''       },
      { label: 'Completed',          sub: 'Waiting...',            icon: 'bi-patch-check-fill', state: ''       }
    ],
    Pending: [
      { label: 'New Order',          sub: 'Order received ✓',     icon: 'bi-bag-check',        state: 'done'   },
      { label: 'Upload Pickup Info', sub: 'Submitted ✓',          icon: 'bi-upload',           state: 'done'   },
      { label: 'Ready for Pickup',   sub: 'Under review...',      icon: 'bi-box-seam',         state: 'active' },
      { label: 'Received',           sub: 'Awaiting confirmation', icon: 'bi-truck',            state: ''       },
      { label: 'Completed',          sub: 'Waiting...',            icon: 'bi-patch-check-fill', state: ''       }
    ],
    Confirmed: [
      { label: 'New Order',          sub: 'Order received ✓',     icon: 'bi-bag-check',        state: 'done'   },
      { label: 'Upload Pickup Info', sub: 'Submitted ✓',          icon: 'bi-upload',           state: 'done'   },
      { label: 'Ready for Pickup',   sub: 'Approved ✓',           icon: 'bi-box-seam',         state: 'done'   },
      { label: 'Received',           sub: 'On the way to you 🚗', icon: 'bi-truck',            state: 'active' },
      { label: 'Completed',          sub: 'Waiting...',            icon: 'bi-patch-check-fill', state: ''       }
    ],
    Collected: [
      { label: 'New Order',          sub: 'Order received ✓',     icon: 'bi-bag-check',        state: 'done'   },
      { label: 'Upload Pickup Info', sub: 'Submitted ✓',          icon: 'bi-upload',           state: 'done'   },
      { label: 'Ready for Pickup',   sub: 'Approved ✓',           icon: 'bi-box-seam',         state: 'done'   },
      { label: 'Received',           sub: 'Collected by admin ✓', icon: 'bi-truck',            state: 'done'   },
      { label: 'Completed',          sub: 'All done ✓',           icon: 'bi-patch-check-fill', state: 'active' }
    ]
  };
  return steps[pickupStatus] || steps['null'];
}

function renderTracker(order) {
  const pickupStatus = order?.pickupStatus || null;
  const steps = getSellerTrackerSteps(pickupStatus);
  const wrap  = document.getElementById('orderTracker');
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
//  PICKUP STATUS BADGE (header)
// ════════════════════════════════════════
function getPickupStatusBadge(status) {
  const map = {
    null:      `<span class="pickup-badge not-submitted">📋 Not Submitted Yet</span>`,
    Pending:   `<span class="pickup-badge pending">⏳ Pending Review</span>`,
    Confirmed: `<span class="pickup-badge confirmed">✅ Confirmed</span>`,
    Collected: `<span class="pickup-badge collected">📦 Collected</span>`
  };
  return map[status] || map['null'];
}

// ════════════════════════════════════════
//  RENDER ITEMS — سعر المنتج فقط
// ════════════════════════════════════════
function renderItems(listing, order) {
  const el     = document.getElementById('orderItemsList');
  const imgSrc = listing.imageUrl
    ? `${API_BASE}/${listing.imageUrl}`
    : 'Assets/Images/product1.jpeg';

  let sizesInfo = '';
  if (order && order.items) {
    const soldItems = order.items.filter(i => String(i.listing) === String(listing._id));
    if (soldItems.length > 0) {
      sizesInfo = soldItems.map(i => `
        <span class="size-qty-badge">
          <span class="size-lbl">${escapeHtml(i.size || '—')}</span>
          <span class="qty-lbl">× ${i.quantity || 1}</span>
        </span>`).join('');
    }
  }

  el.innerHTML = `
    <div class="order-item-row">
      <img src="${escapeHtml(imgSrc)}" class="order-item-img" alt="${escapeHtml(listing.title)}">
      <div class="order-item-details">
        <div class="order-item-title">${escapeHtml(listing.title)}</div>
        <div class="order-item-meta">Category: <strong>${escapeHtml(listing.category || '—')}</strong></div>
        ${sizesInfo ? `<div class="sizes-cell mt-2">${sizesInfo}</div>` : ''}
      </div>
      <div class="order-item-price">${Number(listing.price).toLocaleString()} EGP</div>
    </div>`;

  document.getElementById('detailTotalSummary').textContent =
    Number(listing.price).toLocaleString() + ' EGP';
}

// ════════════════════════════════════════
//  RENDER ACTIONS CARD
// ════════════════════════════════════════
function renderActionsCard(order) {
  const card         = document.getElementById('actionsCard');
  const pickupStatus = order?.pickupStatus || null;

  if (!pickupStatus) {
    card.innerHTML = `
      <button class="btn-add-pickup w-100" onclick="openPickupModal()">
        <i class="bi bi-plus-circle"></i> Add Pickup Info
      </button>`;
    return;
  }

  const messages = {
    Pending:   { icon: 'bi-hourglass-split', color: '#856404', bg: 'rgba(255,193,7,0.1)',  border: 'rgba(255,193,7,0.3)',  text: 'Pickup info submitted. Waiting for admin confirmation.' },
    Confirmed: { icon: 'bi-check-circle',    color: '#146c43', bg: 'rgba(25,135,84,0.08)', border: 'rgba(25,135,84,0.25)', text: 'Pickup confirmed! Our team will collect the item soon.' },
    Collected: { icon: 'bi-patch-check',     color: '#03303D', bg: 'rgba(98,191,208,0.1)', border: 'rgba(98,191,208,0.3)', text: 'Item collected by admin. Order is being processed.' }
  };
  const m = messages[pickupStatus] || messages.Pending;

  card.innerHTML = `
    <div class="action-status-msg" style="background:${m.bg}; border:1px solid ${m.border}; color:${m.color};">
      <i class="bi ${m.icon}"></i>
      <span>${m.text}</span>
    </div>`;
}

// ════════════════════════════════════════
//  RENDER PICKUP CARD
// ════════════════════════════════════════
async function renderPickupCard(order) {
  const card = document.getElementById('pickupCard');

  if (!order) {
    card.innerHTML = `
      <div class="text-muted small text-center py-2">
        <i class="bi bi-info-circle me-1"></i>No order linked yet.
      </div>`;
    return;
  }

  currentOrderId = order._id;

  try {
    const res = await fetch(`${API_BASE}/api/orders/${order._id}/pickup-info`);
    if (res.ok) {
      const data = await res.json();
      if (data.pickupInfo && data.pickupInfo.name && data.pickupInfo.phone) {
        renderPickupData(data.pickupInfo, data.pickupStatus);
        return;
      }
    }
  } catch (e) { /* مش موجود */ }

  card.innerHTML = `
    <div class="text-muted small text-center py-3">
      <i class="bi bi-truck fs-3 d-block mb-2" style="color:var(--brand);opacity:0.4"></i>
      No pickup info added yet.
    </div>`;
}

// ════════════════════════════════════════
//  RENDER PICKUP DATA
// ════════════════════════════════════════
function renderPickupData(info, status) {
  const card = document.getElementById('pickupCard');
  const statusColors = {
    Pending:   { bg: 'rgba(255,193,7,0.15)',  color: '#856404', label: '⏳ Pending Admin Review' },
    Confirmed: { bg: 'rgba(25,135,84,0.12)',  color: '#146c43', label: '✅ Confirmed — Pickup Scheduled' },
    Collected: { bg: 'rgba(98,191,208,0.15)', color: '#03303D', label: '📦 Item Collected by Admin' }
  };
  const s = statusColors[status] || statusColors.Pending;

  card.innerHTML = `
    <div class="submitted-grid">
      <div class="submitted-item">
        <i class="bi bi-person-fill"></i>
        <div><small>Name</small><strong>${escapeHtml(info.name || '—')}</strong></div>
      </div>
      <div class="submitted-item">
        <i class="bi bi-telephone-fill"></i>
        <div><small>Phone</small><strong>${escapeHtml(info.phone || '—')}</strong></div>
      </div>
      <div class="submitted-item full">
        <i class="bi bi-geo-alt-fill"></i>
        <div><small>Address</small><strong>${escapeHtml([info.street, info.city, info.gov].filter(Boolean).join(', '))}</strong></div>
      </div>
      ${info.scheduledDate ? `
      <div class="submitted-item full">
        <i class="bi bi-calendar-event-fill"></i>
        <div><small>Preferred Date</small><strong>${escapeHtml(info.scheduledDate)}</strong></div>
      </div>` : ''}
      ${info.notes ? `
      <div class="submitted-item full">
        <i class="bi bi-chat-left-text-fill"></i>
        <div><small>Notes</small><strong>${escapeHtml(info.notes)}</strong></div>
      </div>` : ''}
    </div>
    <div class="pickup-status-pill mt-3" style="background:${s.bg}; color:${s.color}">${s.label}</div>`;
}

// ════════════════════════════════════════
//  OPEN / SUBMIT PICKUP MODAL
// ════════════════════════════════════════
function openPickupModal() {
  ['pickupName','pickupPhone','pickupStreet','pickupCity','pickupGov','pickupDate','pickupNotes']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });

  if (!pickupModal) {
    const pickupModalEl = document.getElementById('pickupModal');
    if (pickupModalEl) pickupModal = new bootstrap.Modal(pickupModalEl);
  }
  if (pickupModal) pickupModal.show();
}

async function submitPickupInfo() {
  const user = getUser();
  if (!user) { showToast('Please login first', 'error'); return; }

  const name          = document.getElementById('pickupName').value.trim();
  const phone         = document.getElementById('pickupPhone').value.trim();
  const street        = document.getElementById('pickupStreet').value.trim();
  const city          = document.getElementById('pickupCity').value.trim();
  const gov           = document.getElementById('pickupGov').value.trim();
  const notes         = document.getElementById('pickupNotes').value.trim();
  const scheduledDate = document.getElementById('pickupDate').value;

  if (!name || !phone || !street || !city || !gov)
    return showToast('Please fill all required fields', 'error');
  if (!currentOrderId)
    return showToast('Could not find related order', 'error');

  const btn = document.getElementById('confirmPickupBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting...';

  try {
    const res = await fetch(`${API_BASE}/api/orders/${currentOrderId}/pickup-info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user._id, name, phone, street, city, gov, notes, scheduledDate })
    });
    const data = await res.json();

    if (!res.ok) {
      showToast(data.message || 'Failed to submit', 'error');
    } else {
      showToast('Pickup info submitted! 📦', 'success');
      addNotification('📦 Pickup Info Submitted', 'Your pickup details have been sent. Our team will confirm soon.', 'bi-box-seam');
      pickupModal.hide();

      const orderRes  = await fetch(`${API_BASE}/api/orders/${currentOrderId}`);
      const orderData = await orderRes.json();
      if (orderRes.ok && orderData.order) {
        renderTracker(orderData.order);
        renderActionsCard(orderData.order);
        document.getElementById('detailPickupBadge').innerHTML = getPickupStatusBadge(orderData.order.pickupStatus);
      }

      const pickupRes  = await fetch(`${API_BASE}/api/orders/${currentOrderId}/pickup-info`);
      const pickupData = await pickupRes.json();
      if (pickupRes.ok && pickupData.pickupInfo?.name) {
        renderPickupData(pickupData.pickupInfo, pickupData.pickupStatus);
      }
    }
  } catch (err) {
    console.error(err);
    showToast('Network error. Please try again.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-send-fill"></i> Submit';
  }
}

// ════════════════════════════════════════
//  ERROR STATE

// ════════════════════════════════════════
function showError() {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('errorState').classList.remove('d-none');
}

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.openPickupModal       = openPickupModal;
window.submitPickupInfo      = submitPickupInfo;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.logout                = logout;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  const pickupModalEl = document.getElementById('pickupModal');
  if (pickupModalEl) pickupModal = new bootstrap.Modal(pickupModalEl);

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadPageData();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const emailInput = document.getElementById('newsletterEmail');
      if (emailInput?.value.trim()) {
        const msg = document.getElementById('newsletterMsg');
        if (msg) msg.textContent = 'Thank you for subscribing!';
        emailInput.value = '';
      }
    });
  }
});