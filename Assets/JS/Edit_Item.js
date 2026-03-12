/*═══════════════════════════════════════
   EDIT PRODUCT PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';
const SIZES = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

let listingData = null;
let allProducts = [];

// ════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════
function showToast(message, type = 'success') {
  const icons = { success: 'check-circle-fill', error: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type] || icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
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

function clearAllFieldToasts() {
  document.querySelectorAll('.field-error-border').forEach(el => el.classList.remove('field-error-border'));
  document.querySelectorAll('.field-toast').forEach(el => el.remove());
}

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function getCurrentUser() {
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { localStorage.removeItem('user'); return null; }
}

function getProductIdFromURL() {
  return new URLSearchParams(window.location.search).get('id');
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function getNotifKey() {
  const user = getCurrentUser();
  return user ? `notifications_${user.email || user._id}` : null;
}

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

function markAsRead(id) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(key, JSON.stringify(notifs.map(n => n.id === id ? { ...n, read: true } : n)));
  renderNotifications();
}

function clearAllNotifications() {
  const key = getNotifKey(); if (!key) return;
  localStorage.setItem(key, JSON.stringify([]));
  renderNotifications();
}

function renderNotifications() {
  const key        = getNotifKey();
  const notifList  = document.getElementById('notifList');
  const notifCount = document.getElementById('notifCount');
  if (!notifList || !notifCount) return;
  const notifs = key ? (JSON.parse(localStorage.getItem(key)) || []) : [];
  const unread = notifs.filter(n => !n.read).length;
  notifCount.textContent = unread;
  notifCount.classList.remove('d-none');
  if (!notifs.length) {
    notifList.innerHTML = `<li class="notif-empty text-center text-muted py-3 px-3"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`;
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

// ════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════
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
      <i class="bi bi-chevron-right" style="color:#adb5bd; font-size:0.8rem;"></i>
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
//  AUTH AREA
// ════════════════════════════════════════
function renderAuthArea() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;
  const user = getCurrentUser();
  if (!user) {
    authArea.innerHTML = `<a href="Signin.html" class="btn btn-join text-decoration-none">Join Us</a>`;
    return;
  }
  const displayName = user.name || user.username || user.charityName || user.email || 'User';
  authArea.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(displayName)}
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
  const user = getCurrentUser();
  const el   = document.getElementById('cartCount');
  if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const key  = `cart_${user.email || user._id}`;
  const cart = JSON.parse(localStorage.getItem(key)) || [];
  el.textContent = cart.reduce((s, i) => s + i.quantity, 0);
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
//  LOAD PRODUCT DATA
// ════════════════════════════════════════
async function loadProductData() {
  const productId = getProductIdFromURL();
  if (!productId) {
    showToast('No product ID specified.', 'error');
    setTimeout(() => window.location.href = 'My_Listings.html', 1500);
    return;
  }
  try {
    const user = getCurrentUser();
    if (!user) { window.location.href = 'Signin.html'; return; }
    const res  = await fetch(`${API_BASE}/api/account/${user._id}/listings`);
    const data = await res.json();
    listingData = (data.listings || []).find(l => l._id === productId);
    if (!listingData) {
      showToast('Product not found.', 'error');
      setTimeout(() => window.location.href = 'My_Listings.html', 1500);
      return;
    }
    populateForm();
  } catch (err) {
    console.error('Load product error:', err);
    showToast('Failed to load product data. Please try again.', 'error');
    setTimeout(() => window.location.href = 'My_Listings.html', 1500);
  }
}

// ════════════════════════════════════════
//  POPULATE FORM
// ════════════════════════════════════════
function populateForm() {
  if (!listingData) return;
  if (listingData.status === 'sold') {
    showToast('This product is sold and cannot be edited.', 'error');
    setTimeout(() => window.location.href = 'My_Listings.html', 1500);
    return;
  }

  const nameEl     = document.getElementById('productName');
  const priceEl    = document.getElementById('productPrice');
  const categoryEl = document.getElementById('productCategory');

  document.getElementById('productId').value = listingData._id;
  if (nameEl)     { nameEl.value     = listingData.title    || ''; nameEl.oninput     = function() { clearFieldToast(this); }; }
  if (priceEl)    { priceEl.value    = listingData.price    || ''; priceEl.oninput    = function() { clearFieldToast(this); }; }
  if (categoryEl) { categoryEl.value = listingData.category || ''; categoryEl.onchange = function() { clearFieldToast(this); }; }

  if (listingData.imageUrl) {
    const preview = document.getElementById('photoPreview');
    preview.src = `${API_BASE}/${listingData.imageUrl}`;
    preview.classList.remove('d-none');
  }

  buildSizesUI(listingData.sizes || []);
}

// ════════════════════════════════════════
//  BUILD SIZES UI
// ════════════════════════════════════════
function buildSizesUI(existingSizes) {
  const container = document.getElementById('sizesContainer');
  container.innerHTML = SIZES.map(size => {
    const existing = existingSizes.find(s => s.size === size);
    const checked  = existing ? 'checked' : '';
    const stock    = existing ? existing.stock  : '';
    const length   = existing ? existing.length : '';
    const width    = existing ? existing.width  : '';
    return `
      <div class="product-size-row" id="sizeRow-${size}">
        <label class="product-size-checkbox-label">
          <input type="checkbox" class="product-size-cb" value="${size}" ${checked}
                 onchange="toggleProductSize('${size}', this)">
          <span class="size-tag">${size}</span>
        </label>
        <div class="product-size-inputs ${existing ? '' : 'd-none'}" id="sizeInputs-${size}">
          <div class="size-input-group">
            <label class="size-input-label">Stock Qty <span class="required-star">*</span></label>
            <input type="number" class="form-control form-control-sm size-input"
                   id="stock${size}" value="${stock}" placeholder="0" min="1" style="width:80px;"
                   oninput="clearFieldToast(this)">
          </div>
          <div class="size-input-group">
            <label class="size-input-label">Length (cm)</label>
            <input type="number" class="form-control form-control-sm size-input"
                   id="length${size}" value="${length}" placeholder="0" min="0" step="0.1" style="width:80px;"
                   oninput="clearFieldToast(this)">
          </div>
          <div class="size-input-group">
            <label class="size-input-label">Width (cm)</label>
            <input type="number" class="form-control form-control-sm size-input"
                   id="width${size}" value="${width}" placeholder="0" min="0" step="0.1" style="width:80px;"
                   oninput="clearFieldToast(this)">
          </div>
        </div>
      </div>`;
  }).join('');
}

// ════════════════════════════════════════
//  SIZES TOGGLE
// ════════════════════════════════════════
function toggleProductSize(size, cb) {
  const inputs = document.getElementById(`sizeInputs-${size}`);
  if (!inputs) return;
  if (cb.checked) {
    inputs.classList.remove('d-none');
    setTimeout(() => { inputs.querySelector('input')?.focus(); }, 50);
  } else {
    inputs.classList.add('d-none');
    inputs.querySelectorAll('input').forEach(i => { i.value = ''; clearFieldToast(i); });
  }
}

// ════════════════════════════════════════
//  PHOTO PREVIEW
// ════════════════════════════════════════
function setupPhotoPreview() {
  const input   = document.getElementById('productPhoto');
  const preview = document.getElementById('photoPreview');
  if (!input || !preview) return;
  input.addEventListener('change', function () {
    clearFieldToast(this);
    const file = this.files[0];
    if (!file) { preview.src = '#'; preview.classList.add('d-none'); return; }
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, etc.)', 'error');
      this.value = ''; preview.src = '#'; preview.classList.add('d-none'); return;
    }
    const reader  = new FileReader();
    reader.onload = e => { preview.src = e.target.result; preview.classList.remove('d-none'); };
    reader.onerror = () => { preview.src = '#'; preview.classList.add('d-none'); };
    reader.readAsDataURL(file);
  });
}

// ════════════════════════════════════════
//  SUBMIT FORM
// ════════════════════════════════════════
async function handleSubmit(e) {
  e.preventDefault();
  clearAllFieldToasts();

  const user = getCurrentUser();
  if (!user) { showToast('Please sign in to continue.', 'error'); window.location.href = 'Signin.html'; return; }

  const productId  = document.getElementById('productId').value;
  const nameEl     = document.getElementById('productName');
  const priceEl    = document.getElementById('productPrice');
  const categoryEl = document.getElementById('productCategory');
  const photoEl    = document.getElementById('productPhoto');

  const name      = nameEl.value.trim();
  const price     = parseFloat(priceEl.value);
  const category  = categoryEl.value;
  const photoFile = photoEl.files[0];

  let hasError    = false;
  let firstErrEl  = null;
  let firstErrMsg = null;

  function addError(el, msg) {
    markFieldError(el);
    hasError = true;
    if (!firstErrEl) { firstErrEl = el; firstErrMsg = msg; }
  }

  // ── Basic fields ──
  if (!name)
    addError(nameEl, 'Please enter the item name.');

  if (!priceEl.value || isNaN(price) || price <= 0)
    addError(priceEl, price <= 0 ? 'Please enter a price greater than 0.' : 'Please enter the item price.');

  if (!category)
    addError(categoryEl, 'Please select a category for the item.');

  // ── Sizes ──
  const checked = document.querySelectorAll('.product-size-cb:checked');
  if (!checked.length) {
    hasError = true;
    if (!firstErrMsg) firstErrMsg = 'Please select at least one size for the item.';
  }

  const sizes = [];
  checked.forEach(cb => {
    const s        = cb.value;
    const stockEl  = document.getElementById(`stock${s}`);
    const lengthEl = document.getElementById(`length${s}`);
    const widthEl  = document.getElementById(`width${s}`);
    const stock    = parseInt(stockEl?.value);
    const length   = parseFloat(lengthEl?.value);
    const width    = parseFloat(widthEl?.value);

    if (!stockEl.value || isNaN(stock) || stock < 1)
      addError(stockEl,  `Please enter the stock quantity for size ${s}.`);

    if (!lengthEl.value || isNaN(length) || length < 0)
      addError(lengthEl, `Please enter the length for size ${s}.`);

    if (!widthEl.value || isNaN(width) || width < 0)
      addError(widthEl,  `Please enter the width for size ${s}.`);

    if (stockEl.value && stock >= 1 && lengthEl.value && widthEl.value)
      sizes.push({ size: s, stock: parseInt(stock), length: parseFloat(length), width: parseFloat(width) });
  });

  if (hasError) {
    if (firstErrMsg) showToast(firstErrMsg, 'error');
    firstErrEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const formData = new FormData();
  formData.append('userId',          user._id);
  formData.append('productName',     name);
  formData.append('productPrice',    price);
  formData.append('productCategory', category);
  formData.append('sizes',           JSON.stringify(sizes));
  if (photoFile) formData.append('productPhoto', photoFile);

  const submitBtn   = document.querySelector('.btn-proceed');
  const originalTxt = submitBtn.innerHTML;
  submitBtn.disabled  = true;
  submitBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Saving...';

  try {
    const res  = await fetch(`${API_BASE}/api/listings/${productId}`, { method: 'PUT', body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Update failed.');

    showToast(`"${name}" has been updated successfully! ✅`, 'success');
    addNotification(
      'Product Updated Successfully! ✅',
      `"${name}" has been updated and is now live on your listings.`,
      'bi-pencil-square'
    );
    setTimeout(() => window.location.href = 'My_Listings.html', 2000);

  } catch (err) {
    console.error('Update error:', err);
    showToast(err.message || 'Something went wrong. Please try again.', 'error');
    submitBtn.disabled  = false;
    submitBtn.innerHTML = originalTxt;
  }
}

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.applySearch           = applySearch;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.deleteNotification    = deleteNotification;
window.toggleProductSize     = toggleProductSize;
window.clearFieldToast       = clearFieldToast;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!user) {
    showToast('Please sign in to edit products.', 'error');
    setTimeout(() => window.location.href = 'Signin.html', 1500);
    return;
  }
  renderAuthArea();
  updateCartCount();
  renderNotifications();
  setupPhotoPreview();
  setupNewsletterForm();
  loadProductData();
  loadProductsForSearch();

  const form = document.getElementById('editProductForm');
  if (form) form.addEventListener('submit', handleSubmit);

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  document.addEventListener('click', function (e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box'))
      closeSearchDropdown();
  });
});