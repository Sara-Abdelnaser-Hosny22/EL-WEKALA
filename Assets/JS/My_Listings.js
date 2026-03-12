/* ═══════════════════════════════════════
   MY LISTINGS PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let allListings    = [];
let allProducts    = [];
let currentFilter  = 'all';
let deleteTargetId = null;
let deleteModal    = null;

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(message, type = 'success') {
  const icons = { success: 'check-circle-fill', error: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type] || icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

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
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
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
  const key = getNotifKey();
  if (!key) return;
  const notifications = JSON.parse(localStorage.getItem(key)) || [];
  notifications.unshift({
    id: Date.now(),
    title,
    text,
    icon,
    time: new Date().toISOString(),
    read: false
  });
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
    notifList.innerHTML = `
      <li class="notif-empty text-center text-muted py-3 px-3">
        <i class="bi bi-bell-slash fs-4 d-block mb-1"></i>
        No notifications yet
      </li>`;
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

function markAsRead(id) {
  const key = getNotifKey();
  if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? { ...n, read: true } : n)));
  renderNotifications();
}

function clearAllNotifications() {
  const key = getNotifKey();
  if (!key) return;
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
  if (q) window.location.href = `Home.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  LOAD LISTINGS
// ════════════════════════════════════════
async function loadListings() {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  showState('loading');

  try {
    const res  = await fetch(`${API_BASE}/api/account/${user._id}/listings`);
    const data = await res.json();
    allListings = data.listings || [];
    renderListings();
  } catch (err) {
    console.error('Load listings error:', err);
    showToast('Failed to load listings', 'error');
    showState('empty');
  }
}

// ════════════════════════════════════════
//  RENDER LISTINGS
// ════════════════════════════════════════
function renderListings() {
  let filtered = allListings;
  if (currentFilter !== 'all') {
    filtered = allListings.filter(l => l.status === currentFilter);
  }

  if (filtered.length === 0) { showState('empty'); return; }

  showState('table');

  const tbody = document.getElementById('listingsTableBody');
  tbody.innerHTML = filtered.map(listing => {
    const productId  = `#${listing._id.slice(-8).toUpperCase()}`;
    const totalStock = (listing.sizes || []).reduce((sum, s) => sum + (s.stock || 0), 0);

    const imgHtml = listing.imageUrl
      ? `<img src="${API_BASE}/${escapeHtml(listing.imageUrl)}" class="item-thumb" alt="${escapeHtml(listing.title)}">`
      : `<div class="item-thumb-placeholder"><i class="bi bi-image"></i></div>`;

    const dimensionsHtml = (listing.sizes || []).map(s => `
      <div class="dimension-item">
        <i class="bi bi-rulers"></i>
        <span><strong>${s.size}:</strong> ${s.length ? s.length + ' cm' : '—'} × ${s.width ? s.width + ' cm' : '—'}</span>
      </div>`).join('');

    const statusClass = listing.status === 'active' ? 'active' : 'sold';
    const statusText  = listing.status === 'active' ? 'Active' : 'Sold';
    const isSold      = listing.status === 'sold';

    const soldStyle = 'opacity:0.4; cursor:not-allowed;';

    // ✅ View:
    //    - Active  → Item_Details.html
    //    - Sold    → Items_Request.html (عشان يشوف بيانات الطلب ويسجل بيانات التسليم)
    const viewButton = isSold
      ? `<button class="btn-view-order btn-view-sold" onclick="viewSoldItem('${listing._id}')">
           <i class="bi bi-eye-fill"></i> View
         </button>`
      : `<button class="btn-view-order" onclick="viewProduct('${listing._id}')">
           <i class="bi bi-eye-fill"></i> View
         </button>`;

    const editButton = isSold
      ? `<button class="btn-action edit" disabled style="${soldStyle}" title="Cannot edit sold products">
           <i class="bi bi-pencil-fill"></i> Edit
         </button>`
      : `<button class="btn-action edit" onclick="editProduct('${listing._id}')">
           <i class="bi bi-pencil-fill"></i> Edit
         </button>`;

    const deleteButton = isSold
      ? `<button class="btn-action delete" disabled style="${soldStyle}" title="Cannot delete sold products">
           <i class="bi bi-trash3-fill"></i> Delete
         </button>`
      : `<button class="btn-action delete" onclick="openDeleteModal('${listing._id}', '${escapeHtml(listing.title)}')">
           <i class="bi bi-trash3-fill"></i> Delete
         </button>`;

    return `
      <tr>
        <td><span class="order-id-cell">${productId}</span></td>
        <td><span class="order-date-cell">${formatDate(listing.createdAt)}</span></td>
        <td>
          <div class="order-items-preview">
            ${imgHtml}
            <span class="items-count">${totalStock} items</span>
          </div>
        </td>
        <td>
          <div class="dimensions-cell">
            ${dimensionsHtml || '<span class="text-muted">—</span>'}
          </div>
        </td>
        <td><span class="order-total-cell">${Number(listing.price).toLocaleString()} EGP</span></td>
        <td><span class="status-badge status-${statusClass}">${statusText}</span></td>
        <td>
          <div class="action-buttons">
            ${viewButton}
            ${editButton}
            ${deleteButton}
          </div>
        </td>
      </tr>`;
  }).join('');
}

// ════════════════════════════════════════
//  FILTER BY STATUS
// ════════════════════════════════════════
function filterByStatus(status) {
  currentFilter = status;
  document.querySelectorAll('.tab-btn').forEach(tab => tab.classList.remove('active'));
  event.target.classList.add('active');
  renderListings();
}

// ════════════════════════════════════════
//  SHOW STATE
// ════════════════════════════════════════
function showState(state) {
  document.getElementById('loadingState').classList.toggle('d-none', state !== 'loading');
  document.getElementById('emptyState').classList.toggle('d-none', state !== 'empty');
  document.getElementById('tableContainer').classList.toggle('d-none', state !== 'table');
}

// ════════════════════════════════════════
//  VIEW / EDIT PRODUCT
// ════════════════════════════════════════
// Active product → Item Details
function viewProduct(id) {
  window.location.href = `Item_Details.html?id=${id}`;
}

// ✅ Sold product → Sold Item Pickup page
function viewSoldItem(id) {
  window.location.href = `Items_Request.html?id=${id}`;
}

function editProduct(id) {
  window.location.href = `Edit_Item.html?id=${id}`;
}

// ════════════════════════════════════════
//  DELETE
// ════════════════════════════════════════
let deleteTargetTitle = null;

function openDeleteModal(id, title) {
  deleteTargetId    = id;
  deleteTargetTitle = title || 'Product';
  deleteModal.show();
}

async function confirmDelete() {
  if (!deleteTargetId) return;

  const user = getUser();
  if (!user) { showToast('Please login first', 'error'); return; }

  const btn = document.getElementById('confirmDeleteBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Deleting...';

  try {
    const res  = await fetch(`${API_BASE}/api/listings/${deleteTargetId}?userId=${user._id}`, { method: 'DELETE' });
    const data = await res.json();

    if (!res.ok) {
      showToast(data.message || 'Delete failed', 'error');
    } else {
      showToast('Product deleted successfully! 🗑️', 'success');
      addNotification(
        'Product Deleted 🗑️',
        `"${deleteTargetTitle}" has been deleted successfully from your listings.`,
        'bi-trash3-fill'
      );
      deleteModal.hide();
      deleteTargetId    = null;
      deleteTargetTitle = null;
      await loadListings();
    }
  } catch (err) {
    console.error('Delete error:', err);
    showToast('Network error. Please try again.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-trash3"></i> Delete';
  }
}

// ════════════════════════════════════════
//  AUTH AREA
// ════════════════════════════════════════
function renderAuthArea() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;

  const user = getUser();
  if (!user) {
    authArea.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`;
    return;
  }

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

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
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
//  NEWSLETTER
// ════════════════════════════════════════
function setupNewsletterForm() {
  const form = document.getElementById('newsletterForm');
  if (!form) return;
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

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.filterByStatus        = filterByStatus;
window.viewProduct           = viewProduct;
window.viewSoldItem          = viewSoldItem;
window.editProduct           = editProduct;
window.openDeleteModal       = openDeleteModal;
window.confirmDelete         = confirmDelete;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.addNotification       = addNotification;
window.logout                = logout;
window.applySearch           = applySearch;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.deleteNotification    = deleteNotification;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  const deleteModalEl = document.getElementById('deleteModal');
  if (deleteModalEl) deleteModal = new bootstrap.Modal(deleteModalEl);

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  setupNewsletterForm();
  loadListings();
  loadProductsForSearch();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', function (e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) {
      closeSearchDropdown();
    }
  });
});