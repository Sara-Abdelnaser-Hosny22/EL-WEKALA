/* Checkout Step 2 — Shipping Info */

const API_BASE = 'http://localhost:3000';

let allProducts = [];

function escapeHtml(s) {
  return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function getUserCartKey() {
  const u = JSON.parse(localStorage.getItem('user'));
  return u ? `cart_${u.email || u._id}` : null;
}

function getShippingKey() {
  const u = JSON.parse(localStorage.getItem('user'));
  return u ? `shippingInfo_${u.email || u._id}` : 'shippingInfo';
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
      price:    Number(l.price) || 0,
      category: l.category || 'Others',
      img:      l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch (err) {
    console.error('Search load error:', err);
  }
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
    p.category.toLowerCase().includes(q)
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
        <div class="search-result-price">${p.price.toLocaleString()} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd; font-size:0.8rem;"></i>
    </div>
  `).join('');

  if (matched.length > 5) {
    list.innerHTML += `
      <div class="search-view-all"
           onclick="closeSearchDropdown(); window.location.href='Shopping.html'">
        View all ${matched.length} results →
      </div>`;
  }

  dropdown.style.display = 'block';
}

function closeSearchDropdown() {
  const d = document.getElementById('searchDropdown');
  if (d) d.style.display = 'none';
}

function applySearch() {
  const input = document.getElementById('searchInput');
  if (!input) return;
  const q = input.value.trim();
  closeSearchDropdown();
  if (q) window.location.href = `Home.html?search=${encodeURIComponent(q)}`;
}

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { window.location.href = 'Signin.html'; return; }

  const raw = localStorage.getItem('checkoutItems');
  if (!raw) { window.location.href = 'Cart.html'; return; }

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadProductsForSearch();

  const saved = JSON.parse(localStorage.getItem(getShippingKey()) || 'null');
  if (saved) {
    setValue('ship-name',   saved.name);
    setValue('ship-phone',  saved.phone);
    setValue('ship-gov',    saved.gov);
    setValue('ship-city',   saved.city);
    setValue('ship-street', saved.street);
    setValue('ship-postal', saved.postal);
    setValue('ship-notes',  saved.notes);
  }

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) {
      closeSearchDropdown();
    }
  });
});

function setValue(id, val) {
  const el = document.getElementById(id);
  if (el && val) el.value = val;
}

function validateAndNext() {
  const fields = [
    { id: 'ship-name',   label: 'Full Name' },
    { id: 'ship-phone',  label: 'Phone Number' },
    { id: 'ship-gov',    label: 'Governorate' },
    { id: 'ship-city',   label: 'City' },
    { id: 'ship-street', label: 'Street Address' },
  ];

  let valid = true;
  fields.forEach(f => {
    const el = document.getElementById(f.id);
    if (!el) return;
    el.classList.remove('is-invalid');
    if (!el.value.trim()) { el.classList.add('is-invalid'); valid = false; }
  });

  const phone = document.getElementById('ship-phone');
  if (phone && phone.value.trim() && !/^01[0-9]{9}$/.test(phone.value.trim())) {
    phone.classList.add('is-invalid');
    showToast('Please enter a valid Egyptian phone number (01xxxxxxxxx)', 'error');
    return;
  }

  if (!valid) { showToast('Please fill in all required fields', 'error'); return; }

  const data = {
    name:   document.getElementById('ship-name').value.trim(),
    phone:  document.getElementById('ship-phone').value.trim(),
    gov:    document.getElementById('ship-gov').value,
    city:   document.getElementById('ship-city').value.trim(),
    street: document.getElementById('ship-street').value.trim(),
    postal: document.getElementById('ship-postal').value.trim(),
    notes:  document.getElementById('ship-notes').value.trim(),
  };

  localStorage.setItem(getShippingKey(), JSON.stringify(data));
  localStorage.setItem('checkoutShipping', JSON.stringify(data));

  window.location.href = 'Checkout_Payment.html';
}

function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function updateCartCount() {
  const u  = JSON.parse(localStorage.getItem('user'));
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  el.textContent = cart.reduce((s,i) => s + i.quantity, 0);
}

function renderAuthArea() {
  const area = document.getElementById('authArea');
  if (!area) return;
  const raw = localStorage.getItem('user');
  if (!raw) { area.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const user = JSON.parse(raw);
  const name = user.username || user.charityName || user.email;
  authArea.innerHTML = `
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


function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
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
    listEl.innerHTML = `<li class="notif-empty">
      <i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`;
    return;
  }

 listEl.innerHTML = notifs.map(n => `
  <li class="notif-item ${n.read ? '' : 'unread'}" onclick="markAsRead(${n.id})">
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
  localStorage.setItem(key, '[]');
  renderNotifications();
}



// ── Globals ──
window.validateAndNext       = validateAndNext;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.applySearch           = applySearch;
window.renderNotifications   = renderNotifications;
window.deleteNotification = deleteNotification;