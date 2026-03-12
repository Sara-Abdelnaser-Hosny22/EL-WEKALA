/* ═══════════════════════════════════════
   NEW DONATION FORM — JS  |  EL-WEKALA
═══════════════════════════════════════ */

const API_BASE  = 'http://localhost:3000';
const SIZES_ALL = ['S','M','L','XL','2XL','3XL','4XL','5XL'];

let itemCount   = 0;
let charityId   = null;
let charityName = '';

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
//  SEARCH
// ════════════════════════════════════════
let allProducts = [];

async function loadProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    if (!res.ok) return;
    const data = await res.json();
    allProducts = (data.listings || []).map(l => ({
      dbId: l._id, title: l.title, price: l.price,
      category: l.category || 'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch (e) { console.error(e); }
}

function highlightMatch(text, query) {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const q = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${q})`, 'gi'), `<span class="search-highlight">$1</span>`);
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
  if (!matched.length) {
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
      <i class="bi bi-chevron-right" style="color:#adb5bd;font-size:0.8rem;"></i>
    </div>`).join('');
  if (matched.length > 5)
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); applySearch()">View all ${matched.length} results →</div>`;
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

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(msg, type='success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const t = document.createElement('div');
  t.className = `toast-message ${type}`;
  t.innerHTML = `<i class="bi bi-${icons[type]}"></i><span>${escapeHtml(msg)}</span>`;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// ════════════════════════════════════════
//  FIELD BORDER ERROR
// ════════════════════════════════════════
function markFieldError(el) {
  if (!el) return;
  el.classList.add('field-error-border');
}

function clearFieldToast(el) {
  if (!el) return;
  el.classList.remove('field-error-border');
  el.parentElement?.querySelector('.field-toast')?.remove();
}

function clearAllFieldToastsInCard(card) {
  card.querySelectorAll('.field-error-border').forEach(el => el.classList.remove('field-error-border'));
  card.querySelectorAll('.field-toast').forEach(el => el.remove());
}

// ════════════════════════════════════════
//  ADD ITEM
// ════════════════════════════════════════
function addItem() {
  itemCount++;
  const idx  = itemCount;
  const wrap = document.createElement('div');
  wrap.className = 'donate-item-card';
  wrap.id = `item-${idx}`;

  wrap.innerHTML = `
    <div class="donate-item-header">
      <span class="donate-item-title"><i class="bi bi-box-seam me-2"></i>Item ${idx}</span>
      ${idx > 1 ? `<button type="button" class="btn-remove-item" onclick="removeItem(${idx})">
        <i class="bi bi-trash"></i> Remove
      </button>` : ''}
    </div>

    <div class="form-row-two-cols">
      <div class="form-group">
        <label class="form-label">
          <i class="bi bi-tag-fill me-1 text-brand"></i>Item Name <span class="required-star">*</span>
        </label>
        <input type="text" class="form-control" id="itemName-${idx}"
               placeholder="e.g. Winter Jacket"
               oninput="clearFieldToast(this)">
      </div>
      <div class="form-group">
        <label class="form-label">
          <i class="bi bi-grid-3x3-gap-fill me-1 text-brand"></i>Category <span class="required-star">*</span>
        </label>
        <select class="form-select" id="itemCategory-${idx}"
                onchange="clearFieldToast(this)">
          <option value="" disabled selected>Select Category</option>
          <option value="Men">Men</option>
          <option value="Women">Women</option>
          <option value="Kids">Kids</option>
        </select>
      </div>
    </div>

    <div class="sizes-section mt-3">
      <label class="form-label" id="sizesLabel-${idx}">
        <i class="bi bi-rulers me-1 text-brand"></i>Sizes, Quantities &amp; Dimensions <span class="required-star">*</span>
      </label>
      <div class="donate-sizes-list" id="sizesGrid-${idx}">
        ${SIZES_ALL.map(s => `
          <div class="donate-size-row" id="sizeRow-${idx}-${s}">
            <label class="donate-size-checkbox-label">
              <input type="checkbox" class="donate-size-cb" value="${s}"
                     onchange="toggleDonateSize(${idx}, '${s}', this)">
              <span class="size-tag">${s}</span>
            </label>
            <div class="donate-size-inputs d-none" id="sizeInputs-${idx}-${s}">
              <div class="size-input-group">
                <label class="size-input-label">Qty <span class="required-star">*</span></label>
                <input type="number" class="form-control form-control-sm size-input"
                       id="qty-${idx}-${s}" placeholder="0" min="1" style="width:70px;"
                       oninput="clearFieldToast(this)">
              </div>
              <div class="size-input-group">
                <label class="size-input-label">Length (cm)</label>
                <input type="number" class="form-control form-control-sm size-input"
                       id="length-${idx}-${s}" placeholder="0" min="0" style="width:80px;"
                       oninput="clearFieldToast(this)">
              </div>
              <div class="size-input-group">
                <label class="size-input-label">Width (cm)</label>
                <input type="number" class="form-control form-control-sm size-input"
                       id="width-${idx}-${s}" placeholder="0" min="0" style="width:80px;"
                       oninput="clearFieldToast(this)">
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="form-group mt-3">
      <label class="form-label">
        <i class="bi bi-image-fill me-1 text-brand"></i>Item Photo <span class="required-star">*</span>
      </label>
      <input class="form-control" type="file" id="itemPhoto-${idx}" accept="image/*"
             onchange="previewItemPhoto(${idx}, this); clearFieldToast(this)">
    </div>
    <div class="photo-preview-container">
      <img id="itemPhotoPreview-${idx}" src="#" class="photo-preview d-none" alt="Preview">
    </div>
  `;

  document.getElementById('itemsContainer').appendChild(wrap);
  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function removeItem(idx) {
  document.getElementById(`item-${idx}`)?.remove();
}

function toggleDonateSize(itemIdx, size, cb) {
  const inputs = document.getElementById(`sizeInputs-${itemIdx}-${size}`);
  if (!inputs) return;
  if (cb.checked) {
    inputs.classList.remove('d-none');
    clearFieldToast(document.getElementById(`sizesLabel-${itemIdx}`));
  } else {
    inputs.classList.add('d-none');
    inputs.querySelectorAll('input').forEach(i => { i.value = ''; clearFieldToast(i); });
  }
}

function previewItemPhoto(idx, input) {
  const file    = input.files[0];
  const preview = document.getElementById(`itemPhotoPreview-${idx}`);
  if (!file || !preview) return;
  const reader = new FileReader();
  reader.onload = e => { preview.src = e.target.result; preview.classList.remove('d-none'); };
  reader.readAsDataURL(file);
}

// ════════════════════════════════════════
//  SUBMIT DONATION
// ════════════════════════════════════════
function setupDonateForm() {
  const form = document.getElementById('donateForm');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();

    const user = getCurrentUser();
    if (!user) { showToast('Please sign in to continue.', 'error'); window.location.href='Signin.html'; return; }
    if (!charityId) { showToast('Charity not found. Please try again.', 'error'); window.location.href='Donations.html'; return; }

    const itemCards = document.querySelectorAll('.donate-item-card');
    if (!itemCards.length) { showToast('Please add at least one item to donate.', 'error'); return; }

    const items    = [];
    const formData = new FormData();
    let hasError    = false;
    let firstErrEl  = null;
    let firstErrMsg = null;

    function addError(el, msg) {
      markFieldError(el);
      hasError = true;
      if (!firstErrEl) { firstErrEl = el; firstErrMsg = msg; }
    }

    itemCards.forEach((card, i) => {
      const itemNum  = i + 1;
      const idx      = card.id.replace('item-', '');
      const nameEl   = document.getElementById(`itemName-${idx}`);
      const catEl    = document.getElementById(`itemCategory-${idx}`);
      const photoEl  = document.getElementById(`itemPhoto-${idx}`);
      const name     = nameEl?.value.trim();
      const category = catEl?.value;
      const photo    = photoEl?.files[0];

      if (!name)
        addError(nameEl, `Please enter the name for item ${itemNum}.`);

      if (!category)
        addError(catEl, `Please select a category for item ${itemNum}.`);

      if (!photo)
        addError(photoEl, `Please upload a photo for item ${itemNum}.`);

      const sizes = [];
      const checkedSizes = card.querySelectorAll('.donate-size-cb:checked');

      if (!checkedSizes.length) {
        const lbl = document.getElementById(`sizesLabel-${idx}`);
        if (lbl) markFieldError(lbl);
        hasError = true;
        if (!firstErrEl) {
          firstErrEl  = lbl;
          firstErrMsg = `Please select at least one size for item ${itemNum}.`;
        }
      }

      checkedSizes.forEach(cb => {
        const s     = cb.value;
        const qtyEl = document.getElementById(`qty-${idx}-${s}`);
        const qty   = parseInt(qtyEl?.value);

        if (!qtyEl.value || qty < 1)
          addError(qtyEl, `Please enter the quantity for size ${s} (item ${itemNum}).`);

        if (!hasError || sizes.length === 0) {
          if (qtyEl.value && qty >= 1) {
            const length = parseFloat(document.getElementById(`length-${idx}-${s}`)?.value) || 0;
            const width  = parseFloat(document.getElementById(`width-${idx}-${s}`)?.value)  || 0;
            sizes.push({ size: s, stock: qty, length, width });
          }
        }
      });

      if (!hasError) {
        items.push({ title: name, category, sizes });
        formData.append('itemImages', photo);
      }
    });

    if (hasError) {
      if (firstErrMsg) showToast(firstErrMsg, 'error');
      firstErrEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    formData.append('donorId',   user._id);
    formData.append('charityId', charityId);
    formData.append('items',     JSON.stringify(items));

    const btn = document.getElementById('submitDonateBtn');
    btn.disabled  = true;
    btn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Submitting...';

    try {
      const res  = await fetch(`${API_BASE}/api/donations`, { method:'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Submission failed.');

      addNotification('Donation Submitted! 💚',
        `Your donation of ${items.length} item(s) to ${charityName} is awaiting approval.`, 'bi-heart-fill');
      await notifyCharity(charityId, user, items.length, data.donation?._id);

      showToast('Donation submitted successfully! 🎉', 'success');
      setTimeout(() => window.location.href='My_Donations.html', 2000);

    } catch (err) {
      console.error(err);
      showToast(err.message || 'Something went wrong. Please try again.', 'error');
      btn.disabled  = false;
      btn.innerHTML = '<i class="bi bi-heart-fill me-2"></i>Submit Donation';
    }
  });
}

// ════════════════════════════════════════
//  NOTIFY CHARITY
// ════════════════════════════════════════
async function notifyCharity(charityId, donor, itemCount, donationId) {
  try {
    const res  = await fetch(`${API_BASE}/api/users/${charityId}`);
    if (!res.ok) return;
    const data = await res.json();
    const key  = `notifications_${data.user?.email || charityId}`;
    const donorName = donor.username || donor.charityName || donor.email;
    const notifs = JSON.parse(localStorage.getItem(key)) || [];
    notifs.unshift({
      id: Date.now(), title: 'New Donation Request! 💚',
      text: `${donorName} wants to donate ${itemCount} item(s) to your charity.`,
      icon: 'bi-heart-fill',
      link: donationId ? `Donation_Details.html?id=${donationId}` : '',
      time: new Date().toISOString(), read: false
    });
    if (notifs.length > 20) notifs.pop();
    localStorage.setItem(key, JSON.stringify(notifs));
  } catch (err) { console.error('notifyCharity error:', err); }
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function addNotification(title, text, icon='bi-bell') {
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
  const key    = getNotifKey();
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
//  CART + AUTH
// ════════════════════════════════════════
function updateCartCount() {
  const u  = getCurrentUser();
  const el = document.getElementById('cartCount');
  if (!el || !u) return;
  const cart = JSON.parse(localStorage.getItem(`cart_${u.email||u._id}`)) || [];
  el.textContent = cart.reduce((s,i) => s+i.quantity, 0);
}

function renderAuthArea() {
  const area = document.getElementById('authArea'); if (!area) return;
  const user = getCurrentUser();
  if (!user) { area.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const name = user.name || user.username || user.charityName || user.email || 'User';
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
//  GLOBALS
// ════════════════════════════════════════
window.addItem               = addItem;
window.removeItem            = removeItem;
window.toggleDonateSize      = toggleDonateSize;
window.previewItemPhoto      = previewItemPhoto;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.clearFieldToast       = clearFieldToast;
window.liveSearch            = liveSearch;
window.applySearch           = applySearch;
window.closeSearchDropdown   = closeSearchDropdown;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!user) {
    showToast('Please sign in to donate.', 'error');
    setTimeout(() => window.location.href='Signin.html', 1500);
    return;
  }

  const params = new URLSearchParams(window.location.search);
  charityId   = params.get('charityId');
  charityName = params.get('charityName') || '—';
  if (!charityId) { window.location.href='Donations.html'; return; }

  const nameDisplay = document.getElementById('charityNameDisplay');
  if (nameDisplay) nameDisplay.textContent = charityName;

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  setupDonateForm();
  loadProductsForSearch();
  addItem();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', e => {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box'))
      closeSearchDropdown();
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