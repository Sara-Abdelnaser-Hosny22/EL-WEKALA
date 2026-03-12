/* ═══════════════════════════════════════
   DONATION DETAILS PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let currentDonationId = null;
let pickupModal       = null;
let cancelModal       = null;
let allProducts       = [];

// ════════════════════════════════════════
//  TRACKER CONFIG
// ════════════════════════════════════════
const TRACKER_STEPS = {
  Pending: [
    { label: 'Pending',          sub: 'Awaiting approval', icon: 'bi-hourglass-split',   state: 'active' },
    { label: 'Accepted',         sub: 'Pending...',        icon: 'bi-hand-thumbs-up',    state: '' },
    { label: 'Pickup Scheduled', sub: 'Pending...',        icon: 'bi-calendar2-heart',   state: '' },
    { label: 'Out for Pickup',   sub: 'Pending...',        icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',        icon: 'bi-check-circle-fill', state: '' }
  ],
  Accepted: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Charity approved',  icon: 'bi-hand-thumbs-up',    state: 'active' },
    { label: 'Pickup Scheduled', sub: 'Action needed',     icon: 'bi-calendar2-heart',   state: '' },
    { label: 'Out for Pickup',   sub: 'Pending...',        icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',        icon: 'bi-check-circle-fill', state: '' }
  ],
  PickupScheduled: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',              icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Confirmed',         icon: 'bi-calendar2-heart',   state: 'active' },
    { label: 'Out for Pickup',   sub: 'Pending...',        icon: 'bi-truck',             state: '' },
    { label: 'Completed',        sub: 'Pending...',        icon: 'bi-check-circle-fill', state: '' }
  ],
  OutForPickup: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',              icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Done',              icon: 'bi-calendar2-heart',   state: 'done'   },
    { label: 'Out for Pickup',   sub: 'On the way',        icon: 'bi-truck',             state: 'active' },
    { label: 'Completed',        sub: 'Pending...',        icon: 'bi-check-circle-fill', state: '' }
  ],
  Received: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'   },
    { label: 'Accepted',         sub: 'Done',              icon: 'bi-hand-thumbs-up',    state: 'done'   },
    { label: 'Pickup Scheduled', sub: 'Done',              icon: 'bi-calendar2-heart',   state: 'done'   },
    { label: 'Out for Pickup',   sub: 'Done',              icon: 'bi-truck',             state: 'done'   },
    { label: 'Completed ✓',      sub: 'All done!',         icon: 'bi-check-circle-fill', state: 'active' }
  ],
  Rejected: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'      },
    { label: 'Rejected',         sub: 'By charity',        icon: 'bi-x-circle',          state: 'cancelled' },
    { label: 'Closed',           sub: '—',                 icon: 'bi-lock',              state: '' }
  ],
  Cancelled: [
    { label: 'Pending',          sub: 'Done',              icon: 'bi-hourglass-split',   state: 'done'      },
    { label: 'Cancelled',        sub: 'By donor',          icon: 'bi-slash-circle',      state: 'cancelled' },
    { label: 'Closed',           sub: '—',                 icon: 'bi-lock',              state: '' }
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

// ✅ مفتاح حفظ بيانات الـ pickup
function getPickupKey() {
  const u = getCurrentUser();
  return u ? `pickupInfo_${u.email || u._id}` : null;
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

  const shortId = '#' + donation._id.slice(-8).toUpperCase();
  const status  = donation.status;

  document.getElementById('detailDonationId').textContent   = shortId;
  document.getElementById('detailDonationDate').textContent = formatDate(donation.createdAt);
  document.getElementById('detailCharityName').textContent  = donation.charity?.charityName || '—';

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
  renderCharityInfo(donation.charity);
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
//  CHARITY INFO
// ════════════════════════════════════════
function renderCharityInfo(charity) {
  const el = document.getElementById('charityInfo');
  if (!charity) { el.innerHTML = '<p class="text-muted small">Not available</p>'; return; }
  el.innerHTML = `
    <div><strong>${escapeHtml(charity.charityName || '—')}</strong></div>
    ${charity.email   ? `<div><i class="bi bi-envelope me-1 text-muted"></i>${escapeHtml(charity.email)}</div>` : ''}
    ${charity.phone   ? `<div><i class="bi bi-telephone me-1 text-muted"></i>${escapeHtml(charity.phone)}</div>` : ''}
    ${charity.address ? `<div><i class="bi bi-geo-alt me-1 text-muted"></i>${escapeHtml(charity.address)}</div>` : ''}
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
//  ACTIONS
// ════════════════════════════════════════
function renderActions(donation) {
  const el     = document.getElementById('donationActions');
  const status = donation.status;

  if (status === 'Pending') {
    el.innerHTML = `
      <p class="text-muted small mb-2"><i class="bi bi-hourglass-split me-1"></i>Waiting for charity approval...</p>
      <button class="btn-action danger w-100" onclick="cancelDonation('${donation._id}')">
        <i class="bi bi-slash-circle"></i> Cancel Donation
      </button>`;
  } else if (status === 'Accepted') {
    el.innerHTML = `
      <div class="accepted-alert mb-3">
        <i class="bi bi-patch-check-fill me-2"></i>
        The charity has accepted your donation!
      </div>
      <button class="btn-action primary w-100" onclick="schedulePickup('${donation._id}')">
        <i class="bi bi-calendar2-heart"></i> Schedule Pickup
      </button>
      <button class="btn-action danger w-100 mt-2" onclick="cancelDonation('${donation._id}')">
        <i class="bi bi-slash-circle"></i> Cancel Donation
      </button>`;
  } else if (status === 'PickupScheduled') {
    el.innerHTML = `
      <p class="text-muted small mb-0">
        <i class="bi bi-truck me-1"></i>
        Our team will contact you soon to arrange the pickup.
      </p>`;
  } else if (status === 'OutForPickup') {
    el.innerHTML = `
      <p class="text-muted small mb-0">
        <i class="bi bi-truck me-1"></i>
        Our team is on the way to pick up your donation!
      </p>`;
  } else if (status === 'Received') {
    el.innerHTML = `
      <div class="completed-alert">
        <i class="bi bi-check-circle-fill me-2"></i>
        Your donation has been completed successfully. Thank you! 💚
      </div>`;
    document.getElementById('actionsCard').style.background = 'rgba(25,135,84,0.06)';
  } else if (status === 'Rejected') {
    el.innerHTML = `
      <p class="text-danger small mb-0">
        <i class="bi bi-x-circle me-1"></i>
        This donation was rejected by the charity.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.65';
  } else if (status === 'Cancelled') {
    el.innerHTML = `
      <p class="text-danger small mb-0">
        <i class="bi bi-slash-circle me-1"></i>
        You cancelled this donation.
      </p>`;
    document.getElementById('actionsCard').style.opacity = '0.65';
  }
}

// ════════════════════════════════════════
//  CANCEL DONATION
// ════════════════════════════════════════
function cancelDonation(id) {
  currentDonationId = id;
  cancelModal.show();
}

async function confirmCancelDonation() {
  const btn = document.getElementById('confirmCancelDonationBtn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Cancelling...';

  const user = getCurrentUser();

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${currentDonationId}/cancel`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ donorId: user._id })
    });
    const data = await res.json();

    if (!res.ok) { showToast(data.message || 'Failed to cancel', 'error'); }
    else {
      showToast('Donation cancelled', 'success');
      addNotification('Donation Cancelled 🚫', 'Your donation has been cancelled.', 'bi-slash-circle');
      cancelModal.hide();
      setTimeout(() => fetchDonation(currentDonationId), 1200);
    }
  } catch (err) {
    showToast('Network error', 'error');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-slash-circle"></i> Yes, Cancel';
  }
}

// ════════════════════════════════════════
//  SCHEDULE PICKUP
// ════════════════════════════════════════
function schedulePickup(id) {
  currentDonationId = id;
  const dateInput = document.getElementById('pickupDate');
  if (dateInput) dateInput.min = new Date().toISOString().split('T')[0];

  // ✅ تحميل البيانات المحفوظة من أول مرة
  const key = getPickupKey();
  if (key) {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved) {
      const setVal = (elId, val) => {
        const el = document.getElementById(elId);
        if (el && val) el.value = val;
      };
      setVal('pickupName',   saved.name);
      setVal('pickupPhone',  saved.phone);
      setVal('pickupStreet', saved.street);
      setVal('pickupCity',   saved.city);
      setVal('pickupGov',    saved.gov);
      setVal('pickupPostal', saved.postal);
      setVal('pickupDate',   saved.scheduledDate);
      setVal('pickupNotes',  saved.notes);
    }
  }

  pickupModal.show();
}

async function confirmPickup() {
  const user   = getCurrentUser();
  const name   = document.getElementById('pickupName').value.trim();
  const phone  = document.getElementById('pickupPhone').value.trim();
  const street = document.getElementById('pickupStreet').value.trim();
  const city   = document.getElementById('pickupCity').value.trim();
  const gov    = document.getElementById('pickupGov').value;
  const postal = document.getElementById('pickupPostal').value.trim();
  const date   = document.getElementById('pickupDate').value;
  const notes  = document.getElementById('pickupNotes').value.trim();

  if (!name || !phone || !street || !city || !gov) {
    showToast('Please fill all required fields', 'error');
    return;
  }

  const btn = document.getElementById('confirmPickupBtn');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

  try {
    const res  = await fetch(`${API_BASE}/api/donations/${currentDonationId}/pickup`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ donorId: user._id, name, phone, street, city, gov, postal, scheduledDate: date, notes })
    });
    const data = await res.json();

    if (!res.ok) { showToast(data.message || 'Failed to save pickup info', 'error'); }
    else {
      // ✅ حفظ البيانات في localStorage للمرات الجاية
      const key = getPickupKey();
      if (key) localStorage.setItem(key, JSON.stringify({ name, phone, street, city, gov, postal, scheduledDate: date, notes }));

      showToast('Pickup scheduled successfully! 📦', 'success');
      addNotification('Pickup Scheduled! 📦', 'Your pickup details have been saved. Our team will contact you soon.', 'bi-calendar2-heart');
      pickupModal.hide();
      setTimeout(() => fetchDonation(currentDonationId), 1200);
    }
  } catch (err) {
    showToast('Network error', 'error');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '<i class="bi bi-calendar2-heart me-2"></i>Schedule Pickup';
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
        <li><a class="dropdown-item" href="My_Donations.html"><i class="bi bi-heart-fill"></i><span>My Donations</span></a></li>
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
  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q));
  if (!matched.length) { list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No results</div>`; dropdown.style.display = 'block'; return; }
  list.innerHTML = matched.slice(0,5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${escapeHtml(p.title)}</div>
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
window.logout                    = logout;
window.cancelDonation            = cancelDonation;
window.confirmCancelDonation     = confirmCancelDonation;
window.schedulePickup            = schedulePickup;
window.confirmPickup             = confirmPickup;
window.liveSearch                = liveSearch;
window.closeSearchDropdown       = closeSearchDropdown;
window.applySearch               = applySearch;
window.clearAllNotifications     = clearAllNotifications;
window.markNotifRead             = markNotifRead;
window.deleteNotification        = deleteNotification;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!user) { window.location.href = 'Signin.html'; return; }

  pickupModal = new bootstrap.Modal(document.getElementById('pickupModal'));
  cancelModal = new bootstrap.Modal(document.getElementById('cancelDonationModal'));

  const params = new URLSearchParams(window.location.search);
  const id     = params.get('id');
  if (!id) { showError(); return; }

  currentDonationId = id;

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadProductsForSearch();
  fetchDonation(id);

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