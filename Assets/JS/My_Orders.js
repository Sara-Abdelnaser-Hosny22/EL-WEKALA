/* My_Orders.js — EL-WEKALA */

const API_BASE  = 'http://localhost:3000';
let allOrders   = [];
let allProducts = [];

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
  return new Date(iso).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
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
  setTimeout(() => toast.remove(), 3000);
}

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { window.location.href = 'Signin.html'; return; }

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  fetchOrders(user._id);
  loadProductsForSearch();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const form = document.getElementById('newsletterForm');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const emailInput = document.getElementById('newsletterEmail');
      if (emailInput && emailInput.value.trim()) {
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
//  FETCH ORDERS
// ════════════════════════════════════════
async function fetchOrders(userId) {
  try {
    const res  = await fetch(`${API_BASE}/api/account/${userId}/orders`);
    const data = await res.json();
    allOrders  = data.orders || [];

    document.getElementById('loadingState').classList.add('d-none');

    if (!allOrders.length) {
      document.getElementById('emptyState').classList.remove('d-none');
    } else {
      document.getElementById('ordersTableWrap').classList.remove('d-none');
      renderTable(allOrders);
    }
  } catch (err) {
    console.error(err);
    document.getElementById('loadingState').classList.add('d-none');
    document.getElementById('emptyState').classList.remove('d-none');
  }
}

// ════════════════════════════════════════
//  RENDER TABLE
// ════════════════════════════════════════
function renderTable(orders) {
  const tbody = document.getElementById('ordersTableBody');
  if (!orders.length) {
    document.getElementById('ordersTableWrap').classList.add('d-none');
    document.getElementById('emptyState').classList.remove('d-none');
    return;
  }
  document.getElementById('ordersTableWrap').classList.remove('d-none');
  document.getElementById('emptyState').classList.add('d-none');

  tbody.innerHTML = orders.map(order => {
    const shortId = order._id ? '#' + order._id.slice(-8).toUpperCase() : '—';
    const date    = formatDate(order.createdAt);
    const total   = (order.total || 0).toFixed(2);
    const items   = order.items || [];

    const displayLabel = getDisplayLabel(order);

    const thumbs = items.slice(0,3).map(it =>
      `<img src="${it.imageUrl ? API_BASE+'/'+it.imageUrl : 'Assets/Images/product1.jpeg'}"
            class="item-thumb" alt="${escapeHtml(it.title||'')}">`
    ).join('');
    const extra = items.length > 3
      ? `<span class="items-count">+${items.length-3} more</span>` : '';

    return `
      <tr>
        <td><span class="order-id-cell">${escapeHtml(shortId)}</span></td>
        <td><span class="order-date-cell">${escapeHtml(date)}</span></td>
        <td>
          <div class="order-items-preview">
            ${thumbs}${extra}
            <span class="items-count">${items.length} item${items.length!==1?'s':''}</span>
          </div>
        </td>
        <td><span class="order-total-cell">${escapeHtml(total)} EGP</span></td>
        <td><span class="status-badge status-${escapeHtml(displayLabel.key)}">${escapeHtml(displayLabel.label)}</span></td>
        <td>
          <a href="Order_Details.html?id=${escapeHtml(order._id)}" class="btn-view-order">
            <i class="bi bi-eye"></i> View
          </a>
        </td>
      </tr>`;
  }).join('');
}

// ════════════════════════════════════════
//  DISPLAY LABEL — متطابق مع Order_Details.js
// ════════════════════════════════════════
function getDisplayLabel(order) {
  const status         = order.status         || 'Pending';
  const pickupStatus   = order.pickupStatus   || null;
  const deliveryStatus = order.deliveryStatus || null;

  if (status === 'Cancelled')                                   return { key: 'Cancelled',      label: 'Cancelled'         };
  if (status === 'Returned')                                    return { key: 'Returned',        label: 'Returned'          };
  if (deliveryStatus === 'Delivered' || status === 'Delivered') return { key: 'Delivered',       label: 'Delivered'         };
  if (deliveryStatus === 'OutForDelivery')                      return { key: 'OutForDelivery',  label: 'Out for Delivery'  };
  if (pickupStatus === 'Collected')                             return { key: 'Processing',      label: 'Awaiting Shipment' };
  if (pickupStatus === 'Confirmed')                             return { key: 'Processing',      label: 'Processing'        };
  if (pickupStatus === 'Pending')                               return { key: 'Processing',      label: 'Processing'        };

  return { key: 'Pending', label: 'Pending' };
}

// ════════════════════════════════════════
//  FILTER TABS
// ════════════════════════════════════════
function filterOrders(status, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  const filtered = status === 'all'
    ? allOrders
    : allOrders.filter(o => {
        const label = getDisplayLabel(o);
        if (status === 'Pending')   return label.key === 'Pending'   || label.key === 'Processing' || label.key === 'OutForDelivery';
        if (status === 'Completed') return label.key === 'Delivered';
        if (status === 'Cancelled') return label.key === 'Cancelled';
        if (status === 'Returned')  return label.key === 'Returned';
        return o.status === status;
      });

  renderTable(filtered);
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const u  = JSON.parse(localStorage.getItem('user'));
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  el.textContent = cart.reduce((s,i) => s + i.quantity, 0);
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function timeAgo(iso) {
  const d = Math.floor((Date.now()-new Date(iso))/1000);
  if (d<60) return 'Just now';
  if (d<3600) return Math.floor(d/60)+'m ago';
  if (d<86400) return Math.floor(d/3600)+'h ago';
  return Math.floor(d/86400)+'d ago';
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

function markNotifRead(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? {...n, read:true} : n)));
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
  localStorage.setItem(key, '[]');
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
  return escaped.replace(new RegExp(`(${escapedQuery})`, 'gi'),
    `<span class="search-highlight">$1</span>`);
}

function liveSearch(query) {
  const dropdown = document.getElementById('searchDropdown');
  const list     = document.getElementById('searchDropdownList');
  if (!dropdown || !list) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display = 'none'; return; }

  const matched = allProducts.filter(p =>
    p.title.toLowerCase().includes(q) ||
    (p.category && p.category.toLowerCase().includes(q))
  );

  if (matched.length === 0) {
    list.innerHTML = `
      <div class="search-no-result">
        <i class="bi bi-search"></i>
        No products found for "<strong>${escapeHtml(query)}</strong>"
      </div>`;
    dropdown.style.display = 'block';
    return;
  }

  list.innerHTML = matched.slice(0, 5).map(p => `
    <div class="search-result-item"
         onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${highlightMatch(p.title, q)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd; font-size:0.8rem;"></i>
    </div>
  `).join('');

  if (matched.length > 5) {
    list.innerHTML += `
      <div class="search-view-all" onclick="closeSearchDropdown(); applySearch()">
        View all ${matched.length} results →
      </div>`;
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
//  AUTH
// ════════════════════════════════════════
function renderAuthArea() {
  const area = document.getElementById('authArea');
  if (!area) return;
  const raw = localStorage.getItem('user');
  if (!raw) { area.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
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
window.filterOrders          = filterOrders;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.liveSearch            = liveSearch;
window.applySearch           = applySearch;
window.closeSearchDropdown   = closeSearchDropdown;