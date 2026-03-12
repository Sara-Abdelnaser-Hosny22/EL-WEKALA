/* Order_Details.js — EL-WEKALA (Buyer View) */

const API_BASE = 'http://localhost:3000';
const SHIPPING = 50;

let cancelModal    = null;
let returnModal    = null;
let currentOrderId = null;
let allProducts    = [];

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function getUserCartKey() {
  const u = JSON.parse(localStorage.getItem('user'));
  return u ? `cart_${u.email || u._id}` : null;
}
function getNotifKey() {
  const u = JSON.parse(localStorage.getItem('user'));
  return u ? `notifications_${u.email || u._id}` : null;
}
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day:'2-digit', month:'long', year:'numeric',
    hour:'2-digit', minute:'2-digit', hour12: true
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
//  NOTIFICATIONS
// ════════════════════════════════════════
function addNotification(title, text, icon = 'bi-bell') {
  const key = getNotifKey();
  if (!key) return;
  const notifications = JSON.parse(localStorage.getItem(key)) || [];
  notifications.unshift({ id: Date.now(), title, text, icon, time: new Date().toISOString(), read: false });
  if (notifications.length > 20) notifications.pop();
  localStorage.setItem(key, JSON.stringify(notifications));
  renderNotifications();
  const btn = document.getElementById('notifBtn');
  if (btn) { btn.classList.add('bell-ring'); setTimeout(() => btn.classList.remove('bell-ring'), 800); }
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return Math.floor(d/60) + 'm ago';
  if (d < 86400) return Math.floor(d/3600) + 'h ago';
  return Math.floor(d/86400) + 'd ago';
}

function renderNotifications() {
  const key     = getNotifKey();
  const countEl = document.getElementById('notifCount');
  const listEl  = document.getElementById('notifList');
  if (!listEl || !countEl) return;
  const notifs = key ? (JSON.parse(localStorage.getItem(key)) || []) : [];
  const unread = notifs.filter(n => !n.read).length;
  countEl.textContent = unread;
  countEl.classList.remove('d-none');
  if (!notifs.length) {
    listEl.innerHTML = `<li class="notif-empty text-center text-muted py-3 px-3">
      <i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`;
    return;
  }
  listEl.innerHTML = notifs.map(n => `
    <li class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon || 'bi-bell')}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.title)}</div>
        <div class="notif-text">${escapeHtml(n.text)}</div>
        <div class="notif-time">${timeAgo(n.time)}</div>
      </div>
      <button class="notif-delete-btn" title="Delete"
        onclick="event.stopPropagation(); deleteNotification(${n.id})">
        <i class="bi bi-x-lg"></i>
      </button>
    </li>`).join('');
}

function deleteNotification(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.filter(n => n.id !== id)));
  renderNotifications();
}
function markNotifRead(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? {...n, read:true} : n)));
  renderNotifications();
}
function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify([]));
  renderNotifications();
}

// ════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════
async function loadProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    if (!res.ok) return;
    const data = await res.json();
    allProducts = (data.listings || []).map(l => ({
      dbId:     l._id,
      title:    l.title,
      price:    l.price,
      category: l.category || 'Others',
      img:      l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch (e) { console.error(e); }
}
function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const escaped      = escapeHtml(text);
  const escapedQuery = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${escapedQuery})`, 'gi'), `<span class="search-highlight">$1</span>`);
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
  if (matched.length === 0) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No products found for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
  }
  list.innerHTML = matched.slice(0, 5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${highlightMatch(p.title, q)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd; font-size:0.8rem;"></i>
    </div>`).join('');
  if (matched.length > 5) {
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); applySearch()">View all ${matched.length} results →</div>`;
  }
  dropdown.style.display = 'block';
}
function closeSearchDropdown() {
  const dropdown = document.getElementById('searchDropdown');
  if (dropdown) dropdown.style.display = 'none';
}
function applySearch() {
  const input = document.getElementById('searchInput');
  if (!input) return;
  const q = input.value.trim();
  closeSearchDropdown();
  if (q) window.location.href = `Shopping.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  BUYER TRACKER — 6 STEPS
//
//  Normal flow:
//  1. Pending Order
//  2. Processing
//  3. Awaiting Shipment
//  4. Out for Delivery
//  5. Delivered
//  6. Completed
//
//  Special: Cancelled | Returned
// ════════════════════════════════════════
function getBuyerTrackerSteps(order) {
  const status         = order.status         || 'Pending';
  const pickupStatus   = order.pickupStatus   || null;
  const deliveryStatus = order.deliveryStatus || null;

  // ── CANCELLED ──────────────────────────────────────────────
  if (status === 'Cancelled') {
    return [
      { label: 'Order Placed',   sub: 'Was confirmed',     icon: 'bi-check-lg',    state: 'done'      },
      { label: 'Cancelled',      sub: 'Order cancelled',   icon: 'bi-x-circle',    state: 'cancelled' },
      { label: 'Refund Pending', sub: 'Being processed',   icon: 'bi-cash-coin',   state: ''          },
      { label: 'Closed',         sub: '—',                 icon: 'bi-lock',        state: ''          }
    ];
  }

  // ── RETURNED ───────────────────────────────────────────────
  if (status === 'Returned') {
    return [
      { label: 'Delivered',      sub: 'Was delivered',     icon: 'bi-house-check',       state: 'done'   },
      { label: 'Return Request', sub: 'Submitted ✓',       icon: 'bi-arrow-return-left', state: 'done'   },
      { label: 'Item Pickup',    sub: 'In progress...',    icon: 'bi-truck',             state: 'active' },
      { label: 'Refunded',       sub: 'Being processed',   icon: 'bi-cash-coin',         state: ''       }
    ];
  }

  // ── NORMAL FLOW — 6 Steps ──────────────────────────────────

  // Step 1: Pending Order — دايمًا done
  const step1 = {
    label: 'Pending',
    sub:   'Order Received',
    icon:  'bi-clock',
    state: 'done'
  };

  // Step 2: Processing — لما السيلر يرفع pickup info
  let step2;
  if (!pickupStatus) {
    step2 = { label: 'Processing', sub: 'Waiting for seller...', icon: 'bi-gear', state: 'active' };
  } else {
    step2 = { label: 'Processing', sub: 'Seller is ready ✓',    icon: 'bi-gear', state: 'done'   };
  }

  // Step 3: Awaiting Shipment — لما الأدمن يكوليكت
  let step3;
  if (pickupStatus === 'Collected' || deliveryStatus) {
    step3 = { label: 'Awaiting Shipment', sub: 'Item collected ✓',      icon: 'bi-box-seam', state: 'done'   };
  } else if (pickupStatus === 'Confirmed') {
    step3 = { label: 'Awaiting Shipment', sub: 'Being collected...',     icon: 'bi-box-seam', state: 'active' };
  } else {
    step3 = { label: 'Awaiting Shipment', sub: 'Awaiting confirmation',  icon: 'bi-box-seam', state: ''       };
  }

  // Step 4: Out for Delivery
  let step4;
  if (deliveryStatus === 'Delivered' || status === 'Delivered') {
    step4 = { label: 'Out for Delivery', sub: 'Was on the way ✓', icon: 'bi-truck', state: 'done'   };
  } else if (deliveryStatus === 'OutForDelivery') {
    step4 = { label: 'Out for Delivery', sub: 'On the way 🚚',    icon: 'bi-truck', state: 'active' };
  } else {
    step4 = { label: 'Out for Delivery', sub: 'Not dispatched yet', icon: 'bi-truck', state: ''     };
  }

  // Step 5: Delivered
  let step5;
  if (deliveryStatus === 'Delivered' || status === 'Delivered') {
    step5 = { label: 'Delivered', sub: 'Package received ✓', icon: 'bi-house-check', state: 'done'   };
  } else {
    step5 = { label: 'Delivered', sub: 'Awaiting delivery',  icon: 'bi-house-check', state: ''       };
  }

  // Step 6: Completed
  let step6;
  if (status === 'Delivered') {
    step6 = { label: 'Completed', sub: 'Enjoy your item! 🎉', icon: 'bi-patch-check-fill', state: 'active' };
  } else {
    step6 = { label: 'Completed', sub: 'Waiting...',          icon: 'bi-patch-check-fill', state: ''       };
  }

  return [step1, step2, step3, step4, step5, step6];
}

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { window.location.href = 'Signin.html'; return; }

  cancelModal = new bootstrap.Modal(document.getElementById('cancelModal'));
  returnModal = new bootstrap.Modal(document.getElementById('returnModal'));

  const params  = new URLSearchParams(window.location.search);
  const orderId = params.get('id');
  if (!orderId) { showError(); return; }

  currentOrderId = orderId;

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadProductsForSearch();
  fetchOrder(orderId);

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const form = document.getElementById('newsletterForm');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const emailInput = document.getElementById('newsletterEmail');
      if (emailInput?.value.trim()) {
        const msg = document.getElementById('newsletterMsg');
        if (msg) msg.textContent = 'Thank you for subscribing!';
        emailInput.value = '';
      }
    });
  }

  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) {
      closeSearchDropdown();
    }
  });
});

// ════════════════════════════════════════
//  FETCH ORDER
// ════════════════════════════════════════
async function fetchOrder(orderId) {
  try {
    const res  = await fetch(`${API_BASE}/api/orders/${orderId}`);
    const data = await res.json();
    if (!res.ok || !data.order) { showError(); return; }
    renderOrder(data.order);
  } catch (err) {
    console.error(err);
    showError();
  }
}

// ════════════════════════════════════════
//  RENDER ORDER
// ════════════════════════════════════════
function renderOrder(order) {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('orderContent').classList.remove('d-none');

  const shortId = '#' + order._id.slice(-8).toUpperCase();

  document.getElementById('detailOrderId').textContent   = shortId;
  document.getElementById('detailOrderDate').textContent = formatDate(order.createdAt);
  document.getElementById('detailTotal').textContent     = (order.total || 0).toLocaleString() + ' EGP';

  const displayStatus = getDisplayStatus(order);
  const statusBadge   = document.getElementById('detailStatusBadge');
  statusBadge.textContent = displayStatus.label;
  statusBadge.className   = `order-status-badge status-${displayStatus.key}`;

  renderTracker(order);
  renderItems(order.items || [], order.total);
  renderShipping(order._id);
  renderActions(order);
}

// ════════════════════════════════════════
//  DISPLAY STATUS
// ════════════════════════════════════════
function getDisplayStatus(order) {
  const status         = order.status         || 'Pending';
  const pickupStatus   = order.pickupStatus   || null;
  const deliveryStatus = order.deliveryStatus || null;

  if (status === 'Cancelled')                                    return { key: 'Cancelled',      label: 'Cancelled'        };
  if (status === 'Returned')                                     return { key: 'Returned',       label: 'Returned'         };
  if (deliveryStatus === 'Delivered' || status === 'Delivered')  return { key: 'Delivered',      label: 'Delivered'        };
  if (deliveryStatus === 'OutForDelivery')                       return { key: 'OutForDelivery', label: 'Out for Delivery' };
  if (pickupStatus === 'Collected')                              return { key: 'Processing',     label: 'Awaiting Shipment'};
  if (pickupStatus === 'Confirmed')                              return { key: 'Processing',     label: 'Processing'       };
  if (pickupStatus === 'Pending')                                return { key: 'Processing',     label: 'Processing'       };

  return { key: 'Pending', label: 'Pending' };
}

// ════════════════════════════════════════
//  TRACKER
// ════════════════════════════════════════
function renderTracker(order) {
  const steps = getBuyerTrackerSteps(order);
  const wrap  = document.getElementById('orderTracker');
  let html = '';
  steps.forEach((step, i) => {
    html += `
      <div class="tracker-step ${step.state}">
        <div class="tracker-dot"><i class="bi ${step.icon}"></i></div>
        <div class="tracker-label">${escapeHtml(step.label)}</div>
        <div class="tracker-sub">${escapeHtml(step.sub)}</div>
      </div>`;
    if (i < steps.length - 1) {
      html += `<div class="tracker-line ${step.state === 'done' ? 'done' : ''}"></div>`;
    }
  });
  wrap.innerHTML = html;
}

// ════════════════════════════════════════
//  ITEMS + COST SUMMARY
// ════════════════════════════════════════
function renderItems(items, total) {
  const el = document.getElementById('orderItemsList');
  if (!items.length) {
    el.innerHTML = '<p class="text-muted small">No items found.</p>';
    return;
  }
  el.innerHTML = items.map(it => `
    <div class="order-item-row">
      <img src="${it.imageUrl ? API_BASE + '/' + it.imageUrl : 'Assets/Images/product1.jpeg'}"
           class="order-item-img" alt="${escapeHtml(it.title || '')}">
      <div class="order-item-details">
        <div class="order-item-title">${escapeHtml(it.title || 'Product')}</div>
        <div class="order-item-meta">
          Size: <strong>${escapeHtml(it.size || '—')}</strong>
          &nbsp;·&nbsp; Qty: <strong>${it.quantity || 1}</strong>
          &nbsp;·&nbsp; ${(it.price || 0).toLocaleString()} EGP each
        </div>
      </div>
      <div class="order-item-price">${((it.price || 0) * (it.quantity || 1)).toLocaleString()} EGP</div>
    </div>`).join('');

  const subtotal = (total || 0) - SHIPPING;
  document.getElementById('detailSubtotal').textContent     = subtotal.toLocaleString() + ' EGP';
  document.getElementById('detailTotalSummary').textContent = (total || 0).toLocaleString() + ' EGP';
}

// ════════════════════════════════════════
//  SHIPPING
// ════════════════════════════════════════
function renderShipping(orderId) {
  const card = document.getElementById('shippingCard');
  const el   = document.getElementById('shippingInfo');
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('shipping_' + orderId)); } catch(e) {}
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem('lastShipping')); } catch(e) {}
  }
  if (saved && saved.name) {
    el.innerHTML = `
      <div><strong>${escapeHtml(saved.name)}</strong></div>
      <div><i class="bi bi-telephone me-1 text-muted"></i>${escapeHtml(saved.phone)}</div>
      <div><i class="bi bi-geo-alt me-1 text-muted"></i>${escapeHtml(saved.street)}</div>
      <div class="ms-3">${escapeHtml(saved.city)}, ${escapeHtml(saved.gov)}</div>
      ${saved.postal ? `<div class="ms-3 text-muted">Postal: ${escapeHtml(saved.postal)}</div>` : ''}
      ${saved.notes  ? `<div class="mt-2 text-muted"><i class="bi bi-chat-dots me-1"></i>${escapeHtml(saved.notes)}</div>` : ''}
    `;
  } else {
    card.style.display = 'none';
  }
}

// ════════════════════════════════════════
//  ACTIONS
// ════════════════════════════════════════
function renderActions(order) {
  const el     = document.getElementById('orderActions');
  const status = order.status || 'Pending';
  let actionsHTML = '';

  if (status === 'Pending' && !order.pickupStatus) {
    actionsHTML = `
      <button class="btn-action danger w-100" onclick="cancelOrder('${order._id}')">
        <i class="bi bi-x-circle"></i> Cancel Order
      </button>
      <p class="text-muted mt-2 mb-0" style="font-size:0.8rem;">
        <i class="bi bi-info-circle me-1"></i>Cancellation available until seller submits pickup info
      </p>`;
  } else if ((status === 'Pending' || status === 'Completed') && order.pickupStatus) {
    actionsHTML = `
      <p class="text-muted mb-0" style="font-size:0.83rem;">
        <i class="bi bi-truck me-1"></i>Your order is being processed — cancellation no longer available.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.75';
  } else if (status === 'Delivered') {
    actionsHTML = `
      <button class="btn-action warning w-100" onclick="returnOrder('${order._id}')">
        <i class="bi bi-arrow-return-left"></i> Request Return
      </button>`;
  } else {
    actionsHTML = `
      <p class="text-muted mb-0" style="font-size:0.83rem;">
        <i class="bi bi-info-circle me-1"></i>No further actions available.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.65';
  }

  el.innerHTML = actionsHTML;
}

// ════════════════════════════════════════
//  CANCEL
// ════════════════════════════════════════
function cancelOrder(orderId) {
  currentOrderId = orderId;
  cancelModal.show();
}
async function confirmCancel() {
  const btn = document.getElementById('confirmCancelBtn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Cancelling...';
  try {
    const res  = await fetch(`${API_BASE}/api/orders/${currentOrderId}/cancel`, { method: 'PUT' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Failed to cancel order', 'error');
    } else {
      showToast('Order cancelled successfully', 'success');
      // ✅ إشعار للـ Buyer
      addNotification(
        '❌ Order Cancelled',
        `Your order #${currentOrderId.slice(-6).toUpperCase()} has been cancelled successfully.`,
        'bi-x-circle-fill'
      );
      cancelModal.hide();
      setTimeout(() => fetchOrder(currentOrderId), 1400);
    }
  } catch (err) {
    showToast('Network error. Please try again.', 'error');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-x-circle"></i> Yes, Cancel';
  }
}

// ════════════════════════════════════════
//  RETURN
// ════════════════════════════════════════
function returnOrder(orderId) {
  currentOrderId = orderId;
  returnModal.show();
}
async function confirmReturn() {
  const btn = document.getElementById('confirmReturnBtn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting...';
  try {
    const res  = await fetch(`${API_BASE}/api/orders/${currentOrderId}/return`, { method: 'PUT' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Failed to return order', 'error');
    } else {
      showToast('Return request submitted successfully', 'success');
      // ✅ إشعار للـ Buyer
      addNotification(
        '📦 Return Requested',
        `Your return request for order #${currentOrderId.slice(-6).toUpperCase()} has been submitted.`,
        'bi-arrow-return-left'
      );
      returnModal.hide();
      setTimeout(() => fetchOrder(currentOrderId), 1400);
    }
  } catch (err) {
    showToast('Network error. Please try again.', 'error');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-arrow-return-left"></i> Yes, Return';
  }
}

function showError() {
  document.getElementById('loadingState').classList.add('d-none');
  document.getElementById('errorState').classList.remove('d-none');
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const u  = JSON.parse(localStorage.getItem('user'));
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(getUserCartKey()) || '[]');
  el.textContent = cart.reduce((s, i) => s + i.quantity, 0);
}

// ════════════════════════════════════════
//  AUTH
// ════════════════════════════════════════
function renderAuthArea() {
  const area = document.getElementById('authArea');
  if (!area) return;
  const raw = localStorage.getItem('user');
  if (!raw) { area.innerHTML = '<a href="Signin.html" class="btn btn-join">Join Us</a>'; return; }
  const user = JSON.parse(raw);
  const name = user.username || user.charityName || user.email;
  area.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Orders.html"><i class="bi bi-bag"></i><span>My Orders</span></a></li>
        <li><a class="dropdown-item" href="My_Listings.html"><i class="bi bi-box-seam"></i><span>My Listings</span></a></li>
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Account.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}
function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.cancelOrder           = cancelOrder;
window.confirmCancel         = confirmCancel;
window.returnOrder           = returnOrder;
window.confirmReturn         = confirmReturn;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.liveSearch            = liveSearch;
window.applySearch           = applySearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.renderNotifications   = renderNotifications;
window.updateCartCount       = updateCartCount;