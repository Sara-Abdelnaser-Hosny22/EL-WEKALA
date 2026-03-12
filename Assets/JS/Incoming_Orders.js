/* ═══════════════════════════════════════
   INCOMING ORDERS PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let allSoldItems  = [];
let activeFilter  = 'all';

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s)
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
    day: '2-digit', month: 'short', year: 'numeric'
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

function showState(state) {
  document.getElementById('loadingState').classList.toggle('d-none', state !== 'loading');
  document.getElementById('emptyState').classList.toggle('d-none',   state !== 'empty');
  document.getElementById('tableContainer').classList.toggle('d-none', state !== 'table');
}

// ════════════════════════════════════════
//  LOAD SOLD ITEMS
// ════════════════════════════════════════
async function loadSoldItems() {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  showState('loading');

  try {
    const listingsRes  = await fetch(`${API_BASE}/api/account/${user._id}/listings`);
    const listingsData = await listingsRes.json();
    const myListings   = listingsData.listings || [];

    if (myListings.length === 0) { showState('empty'); return; }

    const ordersRes    = await fetch(`${API_BASE}/api/orders/seller/${user._id}`);
    const ordersData   = await ordersRes.json();
    const sellerOrders = ordersData.orders || [];

    if (sellerOrders.length === 0) { showState('empty'); return; }

    allSoldItems = [];
    for (const order of sellerOrders) {
      for (const item of order.items) {
        const listing = myListings.find(l => String(l._id) === String(item.listing));
        if (listing) {
          allSoldItems.push({ listing, order });
        }
      }
    }

    if (allSoldItems.length === 0) { showState('empty'); return; }

    renderTable();
    renderFilterCounts();
    showState('table');

  } catch (err) {
    console.error('Load error:', err);
    showToast('Failed to load incoming orders', 'error');
    showState('empty');
  }
}

// ════════════════════════════════════════
//  FILTER
// ════════════════════════════════════════
function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });
  renderTable();
}

// ════════════════════════════════════════
//  RENDER TABLE
// ════════════════════════════════════════
function renderTable() {
  const tbody = document.getElementById('itemsTableBody');

  const filtered = allSoldItems.filter(({ order }) => {
    const isCompleted = order?.pickupStatus === 'Collected';
    if (activeFilter === 'pending')   return !isCompleted;
    if (activeFilter === 'completed') return isCompleted;
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center py-4 text-muted">
          <i class="bi bi-inbox fs-3 d-block mb-2"></i>
          No ${activeFilter === 'all' ? '' : activeFilter} orders found.
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(({ listing, order }) => {

    const imgHtml = listing.imageUrl
      ? `<img src="${API_BASE}/${escapeHtml(listing.imageUrl)}" class="item-thumb" alt="${escapeHtml(listing.title)}">`
      : `<div class="item-thumb-placeholder"><i class="bi bi-image"></i></div>`;

    let sizesHtml = '<span class="text-muted small">—</span>';
    if (order && order.items) {
      const soldSizes = order.items.filter(i => String(i.listing) === String(listing._id));
      if (soldSizes.length > 0) {
        sizesHtml = soldSizes.map(i => `
          <div class="size-qty-badge">
            <span class="size-lbl">${escapeHtml(i.size || '—')}</span>
            <span class="qty-lbl">× ${i.quantity || 1}</span>
          </div>`).join('');
      }
    }

    const statusHtml = getPickupStatusBadge(order);
    const orderDate  = order ? formatDate(order.createdAt) : formatDate(listing.updatedAt);
    const viewUrl    = `Incoming_Order_Details.html?listingId=${listing._id}&orderId=${order._id}`;

    return `
      <tr>
        <td>
          <div class="product-cell">
            ${imgHtml}
            <div class="product-cell-info">
              <span class="product-cell-name">${escapeHtml(listing.title)}</span>
            </div>
          </div>
        </td>
        <td><span class="price-cell">${Number(listing.price).toLocaleString()} EGP</span></td>
        <td><div class="sizes-cell">${sizesHtml}</div></td>
        <td><span class="date-cell">${orderDate}</span></td>
        <td>${statusHtml}</td>
        <td>
          <button class="btn-pickup-info" onclick="window.location.href='${viewUrl}'">
            <i class="bi bi-eye"></i> View
          </button>
        </td>
      </tr>`;
  }).join('');
}

// ════════════════════════════════════════
//  FILTER COUNTS
// ════════════════════════════════════════
function renderFilterCounts() {
  const total     = allSoldItems.length;
  const completed = allSoldItems.filter(({ order }) => order?.pickupStatus === 'Collected').length;
  const pending   = total - completed;

  const counts = { all: total, pending, completed };
  document.querySelectorAll('.filter-btn').forEach(btn => {
    const span = btn.querySelector('.filter-count');
    if (span) span.textContent = counts[btn.dataset.filter] ?? '';
  });
}

// ════════════════════════════════════════
//  PICKUP STATUS BADGE
// ════════════════════════════════════════
function getPickupStatusBadge(order) {
  if (order?.pickupStatus === 'Collected')
    return `<span class="pickup-badge completed">✅ Completed</span>`;
  return `<span class="pickup-badge pending">⏳ Pending</span>`;
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function getNotifKey() {
  const user = getUser();
  return user ? `notifications_${user.email || user._id}` : null;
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
    <li class="notif-item ${n.read ? '' : 'unread'}" onclick="markAsRead(${n.id})">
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

function markAsRead(id) {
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
//  AUTH AREA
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
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.deleteNotification    = deleteNotification;
window.logout                = logout;
window.setFilter             = setFilter;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadSoldItems();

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