/* ═══════════════════════════════════════
   MY DONATIONS PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE  = 'http://localhost:3000';
let allDonations = [];
let allProducts  = [];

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
    day:'2-digit', month:'short', year:'numeric'
  });
}

const STATUS_CONFIG = {
  Pending:         { label: 'Pending',          class: 'status-pending',   icon: 'bi-hourglass-split' },
  Accepted:        { label: 'Accepted',          class: 'status-accepted',  icon: 'bi-check-circle' },
  Rejected:        { label: 'Rejected',          class: 'status-rejected',  icon: 'bi-x-circle' },
  Cancelled:       { label: 'Cancelled',         class: 'status-cancelled', icon: 'bi-slash-circle' },
  PickupScheduled: { label: 'Pickup Scheduled',  class: 'status-scheduled', icon: 'bi-calendar-check' },
  OutForPickup:    { label: 'Out for Pickup',    class: 'status-pickup',    icon: 'bi-truck' },
  Received:        { label: 'Completed ✓',        class: 'status-completed',  icon: 'bi-check-circle-fill' }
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
    const res  = await fetch(`${API_BASE}/api/donations/user/${user._id}`);
    const data = await res.json();
    allDonations = data.donations || [];

    document.getElementById('loadingState').classList.add('d-none');

    if (!allDonations.length) {
      document.getElementById('emptyState').classList.remove('d-none');
      return;
    }

    document.getElementById('donationsTable').classList.remove('d-none');
    renderDonations(allDonations);

  } catch (err) {
    console.error('loadDonations error:', err);
    document.getElementById('loadingState').classList.add('d-none');
    showToast('Failed to load donations', 'error');
  }
}

// ════════════════════════════════════════
//  RENDER DONATIONS
// ════════════════════════════════════════
function renderDonations(donations) {
  const tbody = document.getElementById('donationsBody');

  if (!donations.length) {
    tbody.innerHTML = `
      <tr><td colspan="6" class="text-center text-muted py-4">
        No donations found for this filter.
      </td></tr>`;
    return;
  }

  tbody.innerHTML = donations.map(d => {
    const cfg         = STATUS_CONFIG[d.status] || STATUS_CONFIG['Pending'];
    const charityName = d.charity?.charityName || 'Unknown Charity';
    const itemCount   = d.items?.length || 0;
    const shortId     = '#' + d._id.slice(-8).toUpperCase();

    const firstImg = d.items?.[0]?.imageUrl
      ? `${API_BASE}/${d.items[0].imageUrl}`
      : null;

    const imgHtml = firstImg
      ? `<img src="${firstImg}" class="item-thumb" alt="" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
         <div class="item-thumb-placeholder" style="display:none;"><i class="bi bi-image"></i></div>`
      : `<div class="item-thumb-placeholder"><i class="bi bi-image"></i></div>`;

    const isDisabled = d.status === 'Received' || d.status === 'Rejected' || d.status === 'Cancelled';
    const rowClass   = isDisabled ? 'opacity-75' : '';

    return `
      <tr class="${rowClass}">
        <td><span class="donation-id">${shortId}</span></td>
        <td><span class="donation-date">${formatDate(d.createdAt)}</span></td>
        <td>
          <div class="charity-cell">
            <div class="charity-cell-icon"><i class="bi bi-people-fill"></i></div>
            <span>${escapeHtml(charityName)}</span>
          </div>
        </td>
        <td>
          <div class="items-cell">
            ${imgHtml}
            <span>${itemCount} item${itemCount !== 1 ? 's' : ''}</span>
          </div>
        </td>
        <td>
          <span class="donation-status-badge ${cfg.class}">
            <i class="bi ${cfg.icon} me-1"></i>${cfg.label}
          </span>
        </td>
        <td>
          <div class="action-btns ${isDisabled ? 'disabled-actions' : ''}">
            <button class="btn-action-icon view" title="View Details"
                    onclick="window.location.href='Donation_Details.html?id=${d._id}'"
                    ${isDisabled ? 'disabled' : ''}>
              <i class="bi bi-eye me-1"></i>View
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

// ════════════════════════════════════════
//  FILTER
// ════════════════════════════════════════
function filterDonations(status, btn) {
  document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  const filtered = status === 'all'
    ? allDonations
    : allDonations.filter(d => d.status === status);
  renderDonations(filtered);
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
  const u = getCurrentUser();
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
        <li><a class="dropdown-item" href="My_Donations.html"><i class="bi bi-heart"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Account.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════
async function loadProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    const data = await res.json();
    allProducts = (data.listings || []).map(l => ({
      dbId: l._id, title: l.title, price: l.price,
      category: l.category || 'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch(e) {}
}

function liveSearch(query) {
  const dropdown = document.getElementById('searchDropdown');
  const list     = document.getElementById('searchDropdownList');
  if (!dropdown || !list) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display = 'none'; return; }
  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  if (!matched.length) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No results</div>`;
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

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if (d) d.style.display = 'none'; }
function applySearch() {
  const q = document.getElementById('searchInput')?.value.trim();
  closeSearchDropdown();
  if (q) window.location.href = `Shopping.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  GLOBALS
// ════════════════════════════════════════
window.logout                = logout;
window.filterDonations       = filterDonations;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.applySearch           = applySearch;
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
  updateCartCount();
  renderNotifications();
  loadDonations();
  loadProductsForSearch();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', e => {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });

  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const msg = document.getElementById('newsletterMsg');
      if (msg) { msg.textContent = '✅ Subscribed!'; msg.style.color = 'green'; }
    });
  }
});