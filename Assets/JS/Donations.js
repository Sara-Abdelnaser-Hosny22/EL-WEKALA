/* ═══════════════════════════════════════
   DONATE LANDING PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE  = 'http://localhost:3000';
let allCharities = [];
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

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(msg, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const t = document.createElement('div');
  t.className = `toast-message ${type}`;
  t.innerHTML = `<i class="bi bi-${icons[type]}"></i><span>${escapeHtml(msg)}</span>`;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ════════════════════════════════════════
//  LOAD CHARITIES + STATS
// ════════════════════════════════════════
async function loadCharities() {
  try {
    const charitiesRes = await fetch(`${API_BASE}/api/charities`);
    const charitiesData = await charitiesRes.json();
    allCharities = charitiesData.charities || [];

    document.getElementById('charitiesLoading').classList.add('d-none');

    if (!allCharities.length) {
      document.getElementById('charitiesEmpty').classList.remove('d-none');
      return;
    }

    document.getElementById('charitiesGrid').classList.remove('d-none');
    renderCharities(allCharities);

  } catch (err) {
    console.error('loadCharities error:', err);
    document.getElementById('charitiesLoading').classList.add('d-none');
    document.getElementById('charitiesEmpty').classList.remove('d-none');
  }
}

// ════════════════════════════════════════
//  RENDER CHARITIES
// ════════════════════════════════════════
function renderCharities(list) {
  const grid = document.getElementById('charitiesGrid');

  if (!list.length) {
    grid.innerHTML = `<div class="text-center text-muted py-4 w-100">No charities match your search.</div>`;
    return;
  }

  grid.innerHTML = list.map(c => `
    <div class="charity-card">
      <div class="charity-card-header">
        <div class="charity-avatar">
          <i class="bi bi-people-fill"></i>
        </div>
        <div class="charity-verified-badge" title="Verified Charity">
          <i class="bi bi-patch-check-fill"></i>
        </div>
      </div>
      <div class="charity-card-body">
        <h5 class="charity-name">${escapeHtml(c.charityName)}</h5>
        <div class="charity-details">
          ${c.email   ? `<div class="charity-detail-row"><i class="bi bi-envelope"></i><span>${escapeHtml(c.email)}</span></div>` : ''}
          ${c.phone   ? `<div class="charity-detail-row"><i class="bi bi-telephone"></i><span>${escapeHtml(c.phone)}</span></div>` : ''}
          ${c.address ? `<div class="charity-detail-row"><i class="bi bi-geo-alt"></i><span>${escapeHtml(c.address)}</span></div>` : ''}
          ${c.website ? `<div class="charity-detail-row"><i class="bi bi-globe"></i><a href="${escapeHtml(c.website)}" target="_blank" class="charity-link">Visit Website</a></div>` : ''}
        </div>
      </div>
      <div class="charity-card-footer">
        <button class="btn-donate-charity" onclick="startDonation('${c._id}', '${escapeHtml(c.charityName)}')">
          <i class="bi bi-heart me-2"></i>Donate Now
        </button>
      </div>
    </div>
  `).join('');
}

// ════════════════════════════════════════
//  FILTER CHARITIES
// ════════════════════════════════════════
function filterCharities(query) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? allCharities.filter(c =>
        c.charityName.toLowerCase().includes(q) ||
        (c.address && c.address.toLowerCase().includes(q))
      )
    : allCharities;

  const empty = document.getElementById('charitiesEmpty');
  const grid  = document.getElementById('charitiesGrid');

  if (!filtered.length) {
    grid.classList.add('d-none');
    empty.classList.remove('d-none');
  } else {
    empty.classList.add('d-none');
    grid.classList.remove('d-none');
    renderCharities(filtered);
  }
}

// ════════════════════════════════════════
//  START DONATION
// ════════════════════════════════════════
function startDonation(charityId, charityName) {
  const user = getCurrentUser();
  if (!user) {
    showToast('Please sign in to donate', 'error');
    setTimeout(() => window.location.href = 'Signin.html', 1500);
    return;
  }
  window.location.href = `Add_New_Donation.html?charityId=${charityId}&charityName=${encodeURIComponent(charityName)}`;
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
    <li class="notif-item ${n.read?'':'unread'}" onclick="markNotifRead(${n.id})">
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
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id===id?{...n,read:true}:n)));
  renderNotifications();
}
function deleteNotification(id) {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key))||[]).filter(n=>n.id!==id)));
  renderNotifications();
}
function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, '[]'); renderNotifications();
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const u = getCurrentUser();
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(`cart_${u.email||u._id}`)) || [];
  el.textContent = cart.reduce((s,i) => s+i.quantity, 0);
}

// ════════════════════════════════════════
//  AUTH AREA — نفس بالظبط Home.js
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
function logout() { localStorage.removeItem('user'); window.location.href='Signin.html'; }

// ════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════
async function loadProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    const data = await res.json();
    allProducts = (data.listings||[]).map(l => ({
      dbId: l._id, title: l.title, price: l.price,
      category: l.category||'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch(e) {}
}

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const escapedQuery = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${escapedQuery})`, 'gi'), `<span class="search-highlight">$1</span>`);
}

function liveSearch(query) {
  const dropdown = document.getElementById('searchDropdown');
  const list     = document.getElementById('searchDropdownList');
  if (!dropdown || !list) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display='none'; return; }
  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  if (!matched.length) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No results for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display='block'; return;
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
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); window.location.href='Shopping.html?search=${encodeURIComponent(q)}'">View all ${matched.length} results →</div>`;
  dropdown.style.display='block';
}
function closeSearchDropdown() { const d=document.getElementById('searchDropdown'); if(d) d.style.display='none'; }
function applySearch() {
  const q = document.getElementById('searchInput')?.value.trim();
  closeSearchDropdown();
  if (q) window.location.href=`Shopping.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  GLOBALS
// ════════════════════════════════════════
window.logout                = logout;
window.filterCharities       = filterCharities;
window.startDonation         = startDonation;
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
  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadCharities();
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
      if (msg) { msg.textContent='✅ Subscribed!'; msg.style.color='green'; }
    });
  }
});