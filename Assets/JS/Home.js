AOS.init({ duration: 1000, once: false });

const API_BASE = 'http://localhost:3000';

let products       = [];
let allProductsRaw = [];

// ====== HERO SLIDER ======
function initHeroSlider() {
  const slides = document.querySelectorAll('.slide');
  const bars   = document.querySelectorAll('.bar-segment');
  if (!slides.length || !bars.length) return;
  let current = 0;
  function updateSlider() {
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    bars.forEach((b, i)   => b.classList.toggle('active', i === current));
  }
  setInterval(() => { current = (current + 1) % slides.length; updateSlider(); }, 5000);
  bars.forEach(bar => {
    bar.addEventListener('click', () => {
      const idx = parseInt(bar.dataset.index, 10);
      if (!isNaN(idx)) { current = idx; updateSlider(); }
    });
  });
  updateSlider();
}

// ====== HELPERS ======
function escapeHtml(s) {
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function getUserCartKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `cart_${user.email || user._id}` : 'cart';
}

// ✅ تعريف واحد بس لـ getNotifKey
function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

function checkLoginAndRedirect(url) {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('⚠️ Please sign in or create an account to view item details'); window.location.href = 'Signin.html'; return; }
  window.location.href = url;
}

// ====== RENDER PRODUCTS ======
function renderProducts() {
  const row = document.getElementById('productsRow');
  if (!row) return;
  row.innerHTML = '';
  if (products.length === 0) { row.innerHTML = `<p class="text-muted">No items available yet.</p>`; return; }

  products.slice(0, 10).forEach(p => {
    const card = document.createElement('div');
    card.className = 'card product product-card shadow-sm';
    card.style.cursor = 'pointer';

    let sizeBadgesHTML = '';
    if (p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0)
      sizeBadgesHTML = p.sizes.map(s => `<div class="size-badge-home">${s.size || s}</div>`).join('');
    else if (p.size)
      sizeBadgesHTML = p.size.split(',').map(s => `<div class="size-badge-home">${s.trim()}</div>`).join('');

    card.innerHTML = `
      <img src="${p.img}" class="card-img-top" alt="${escapeHtml(p.title)}"
           onclick="checkLoginAndRedirect('Item_Details.html?id=${p.dbId}')">
      <div class="card-body d-flex flex-column">
        <h6 class="card-title" onclick="checkLoginAndRedirect('Item_Details.html?id=${p.dbId}')" style="cursor:pointer;">${escapeHtml(p.title)}</h6>
        <div class="mb-2">
          <div class="category mb-2">${escapeHtml(p.category)}</div>
          <div class="sizes-wrapper">${sizeBadgesHTML}</div>
        </div>
        <div class="mt-auto d-flex flex-column gap-2">
          <div class="d-flex justify-content-between align-items-center">
            <div class="price">${p.price} EGP</div>
            <button class="btn btn-sm btn-outline-primary"
                    onclick="event.stopPropagation(); checkLoginAndRedirect('Item_Details.html?id=${p.dbId}')">
              <i class="bi bi-eye"></i> View
            </button>
          </div>
          <button class="btn btn-sm btn-add-home w-100"
                  onclick="event.stopPropagation(); openAddPopup('${p.dbId}')">
            <i class="bi bi-cart-plus me-1"></i> Add to Cart
          </button>
        </div>
      </div>`;
    row.appendChild(card);
  });
}

// ====== ADD POPUP ======
async function openAddPopup(productId) {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('⚠️ Please sign in first'); window.location.href = 'Signin.html'; return; }

  document.getElementById('addPopupOverlay')?.remove();

  let rawProduct = null;
  try {
    const res = await fetch(`${API_BASE}/api/listings/${productId}`);
    if (res.ok) { const data = await res.json(); rawProduct = data.listing; }
  } catch (err) { console.error('Failed to fetch item:', err); }

  if (!rawProduct) { showToast('Item not found or unavailable', 'error'); return; }

  const freshSizes = (rawProduct.sizes || []).map(s => ({ ...s, originalServerStock: s.stock || 0 }));
  const idx = allProductsRaw.findIndex(l => l._id === productId);
  if (idx > -1) allProductsRaw[idx] = { ...rawProduct, sizes: freshSizes };
  else          allProductsRaw.push({ ...rawProduct, sizes: freshSizes });

  const sizesHTML = freshSizes.length > 0
    ? freshSizes.map(s => {
        const realStock = s.stock || 0;
        const isOOS     = realStock === 0;
        return `<div class="popup-size-chip ${isOOS ? 'out-of-stock-chip' : ''}"
                     data-size="${escapeHtml(s.size)}"
                     data-stock="${realStock}"
                     onclick="selectPopupSize(this)">
                  ${escapeHtml(s.size)}
                </div>`;
      }).join('')
    : `<p class="text-danger small mb-0">All sizes are out of stock</p>`;

  const overlay = document.createElement('div');
  overlay.id = 'addPopupOverlay';
  overlay.innerHTML = `
    <div class="add-popup-box">
      <div class="add-popup-header">
        <div>
          <div class="add-popup-title">${escapeHtml(rawProduct.title)}</div>
          <div class="add-popup-price">${rawProduct.price} EGP</div>
        </div>
        <button class="add-popup-close" onclick="closeAddPopup()"><i class="bi bi-x-lg"></i></button>
      </div>
      <div class="add-popup-section">
        <div class="add-popup-label">Select Size</div>
        <div class="popup-sizes-wrap">${sizesHTML}</div>
      </div>
      <div class="add-popup-section">
        <div class="add-popup-label">Quantity</div>
        <div class="popup-qty-wrap">
          <button class="popup-qty-btn" onclick="changePopupQty(-1)" disabled><i class="bi bi-dash"></i></button>
          <span id="popupQtyDisplay">1</span>
          <button class="popup-qty-btn" onclick="changePopupQty(1)" disabled><i class="bi bi-plus"></i></button>
        </div>
      </div>
      <button class="btn-popup-add w-100" onclick="confirmAddToCart('${escapeHtml(productId)}')">
        <i class="bi bi-cart-check me-2"></i>Add to Cart
      </button>
    </div>`;

  overlay.addEventListener('click', e => { if (e.target === overlay) closeAddPopup(); });
  document.body.appendChild(overlay);
  setTimeout(() => overlay.classList.add('show'), 10);

  window._popupQty       = 1;
  window._popupMaxStock  = 0;
  window._popupSize      = null;
  window._popupProductId = productId;
}

function closeAddPopup() {
  const overlay = document.getElementById('addPopupOverlay'); if (!overlay) return;
  overlay.classList.remove('show');
  setTimeout(() => overlay.remove(), 250);
}

function selectPopupSize(chip) {
  document.querySelectorAll('.popup-size-chip').forEach(c => c.classList.remove('selected'));
  chip.classList.add('selected');

  window._popupSize     = chip.dataset.size;
  window._popupMaxStock = parseInt(chip.dataset.stock) || 0;
  window._popupQty      = 1;
  document.getElementById('popupQtyDisplay').textContent = 1;

  const addBtn = document.querySelector('.btn-popup-add');
  const btns   = document.querySelectorAll('.popup-qty-btn');

  if (addBtn) {
    if (window._popupMaxStock <= 0) {
      addBtn.innerHTML = `<i class="bi bi-x-circle me-2"></i>Out of Stock`;
      addBtn.classList.add('btn-popup-oos');
      addBtn.onclick = () => showToast('This size is out of stock', 'error');
    } else {
      addBtn.innerHTML = `<i class="bi bi-cart-check me-2"></i>Add to Cart`;
      addBtn.classList.remove('btn-popup-oos');
      addBtn.onclick = () => confirmAddToCart(window._popupProductId);
    }
  }

  if (btns[0]) btns[0].disabled = window._popupMaxStock <= 0 || window._popupQty <= 1;
  if (btns[1]) btns[1].disabled = window._popupMaxStock <= 0 || window._popupMaxStock <= 1;
}

function changePopupQty(delta) {
  if (!window._popupSize) { showToast('Please select a size first', 'error'); return; }
  const max = window._popupMaxStock || 1;
  let qty = (window._popupQty || 1) + delta;
  if (qty < 1) qty = 1;
  if (qty > max) { showToast(`Max available is ${max}`, 'info'); return; }
  window._popupQty = qty;
  document.getElementById('popupQtyDisplay').textContent = qty;
  const btns = document.querySelectorAll('.popup-qty-btn');
  if (btns[0]) btns[0].disabled = qty <= 1;
  if (btns[1]) btns[1].disabled = qty >= max;
}

async function confirmAddToCart(productId) {
  if (!window._popupSize) { showToast('Please select a size first', 'error'); return; }
  if (window._popupMaxStock <= 0) { showToast('This size is out of stock', 'error'); return; }

  const size = window._popupSize;
  const qty  = window._popupQty || 1;

  const raw      = allProductsRaw.find(l => l._id === productId);
  const sizeInfo = raw?.sizes?.find(s => s.size === size);
  if (!sizeInfo || sizeInfo.stock <= 0) { showToast('This size is out of stock', 'error'); return; }

  try {
    const stockRes = await fetch(`${API_BASE}/api/listings/${productId}/stock`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ size, quantity: qty, action: 'decrease' })
    });

    if (!stockRes.ok) { const err = await stockRes.json(); showToast(err.message || 'Stock update failed', 'error'); return; }

    const cartKey  = getUserCartKey();
    let savedCart  = JSON.parse(localStorage.getItem(cartKey)) || [];
    const existIdx = savedCart.findIndex(i => i.productId === productId && i.size === size);

    if (existIdx > -1) {
      savedCart[existIdx].quantity += qty;
      savedCart[existIdx].maxStock  = savedCart[existIdx].quantity + (sizeInfo.stock - qty);
    } else {
      savedCart.push({ productId, title: raw.title, price: raw.price, size, quantity: qty, image: raw.imageUrl, maxStock: sizeInfo.stock });
    }

    localStorage.setItem(cartKey, JSON.stringify(savedCart));
    sizeInfo.stock -= qty;

    updateCartCount();
    closeAddPopup();
    showToast('Added to cart! 🛒', 'success');
    // ✅ استدعاء addNotification بعد إضافة المنتج للكارت
    addNotification('Added to Cart 🛒', `${raw.title} (Size: ${size} × ${qty}) has been added to your cart.`, 'bi-cart-check');

  } catch (err) { console.error(err); showToast('Connection error, please try again', 'error'); }
}

// ====== SHOP MORE ======
function handleShopMore() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('⚠️ Please sign in or create an account to view all items'); window.location.href = 'Signin.html'; return; }
  window.location.href = 'Shopping.html';
}

// ====== LOAD ITEMS ======
async function loadListingsFromApi() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    if (!res.ok) throw new Error('Failed to load listings');
    const data = await res.json();

    allProductsRaw = (data.listings || []).map(l => ({
      ...l,
      sizes: (l.sizes || []).map(s => ({ ...s, originalServerStock: s.stock || 0 }))
    }));

    products = allProductsRaw.map(l => ({
      dbId:     l._id, title: l.title, price: l.price, sizes: l.sizes, size: l.size || '—',
      category: l.category || 'Others',
      img:      l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));

    renderProducts();
  } catch (err) { console.error(err); }
}

// ====== CART COUNT ======
function updateCartCount() {
  const user = JSON.parse(localStorage.getItem('user'));
  const el   = document.getElementById('cartCount'); if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const saved = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  el.textContent = saved.reduce((s, i) => s + i.quantity, 0);
}

// ====== SEARCH ======
function applySearch() {
  const input = document.getElementById('searchInput'); if (!input) return;
  const q = input.value.toLowerCase();
  closeSearchDropdown();
  document.querySelectorAll('#productsRow .product-card').forEach(card => {
    const title = card.querySelector('.card-title').textContent.toLowerCase();
    card.style.display = title.includes(q) ? '' : 'none';
  });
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
  if (!q) { dropdown.style.display = 'none'; return; }

  const matched = products.filter(p => p.title.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)));

  if (matched.length === 0) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No items found for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
  }

  list.innerHTML = matched.slice(0, 5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); checkLoginAndRedirect('Item_Details.html?id=${p.dbId}')">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${highlightMatch(p.title, q)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd;font-size:0.8rem;"></i>
    </div>`).join('');

  if (matched.length > 5)
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); applySearchFromQuery('${escapeHtml(q)}')">View all ${matched.length} results →</div>`;

  dropdown.style.display = 'block';
}

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if (d) d.style.display = 'none'; }
function applySearchFromQuery(q) { const input = document.getElementById('searchInput'); if (input) input.value = q; applySearch(); }
function slideLeft()  { document.getElementById('productsRow')?.scrollBy({ left: -300, behavior: 'smooth' }); }
function slideRight() { document.getElementById('productsRow')?.scrollBy({ left:  300, behavior: 'smooth' }); }

// ====== TOAST ======
function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ====== NOTIFICATIONS ======
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

// ✅ الفنكشن الأساسية لإضافة إشعار جديد
function addNotification(title, text, icon = 'bi-bell', link = null) {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({
    id:    Date.now(),
    title,
    text,
    icon,
    link,
    time:  new Date().toISOString(),
    read:  false
  });
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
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
    <li class="notif-item ${n.read ? '' : 'unread'}"
        onclick="markNotifRead(${n.id})${n.link ? `; window.location.href='${n.link}'` : ''}">
      <div class="notif-icon"><i class="bi ${n.icon || 'bi-bell'}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${n.title}</div>
        <div class="notif-text">${n.text}</div>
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

// ====== AUTH AREA ======
function renderAuthArea() {
  const authArea = document.getElementById('authArea'); if (!authArea) return;
  const raw = localStorage.getItem('user');
  if (!raw) { authArea.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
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
        <li><a class="dropdown-item" href="My_Donations.html"><i class="bi bi-heart"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Incoming_Orders.html"><i class="bi bi-bag-check"></i><span>Incoming Orders</span></a></li>
        <li><a class="dropdown-item" href="Settings.html"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ====== INIT ======
document.addEventListener('DOMContentLoaded', () => {
  initHeroSlider();
  loadListingsFromApi();
  renderAuthArea();
  updateCartCount();
  renderNotifications();
  const yearEl = document.getElementById('year'); if (yearEl) yearEl.textContent = new Date().getFullYear();
  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });
});

// ====== GLOBALS ======
window.applySearch           = applySearch;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.applySearchFromQuery  = applySearchFromQuery;
window.slideLeft             = slideLeft;
window.slideRight            = slideRight;
window.logout                = logout;
window.handleShopMore        = handleShopMore;
window.checkLoginAndRedirect = checkLoginAndRedirect;
window.openAddPopup          = openAddPopup;
window.closeAddPopup         = closeAddPopup;
window.selectPopupSize       = selectPopupSize;
window.changePopupQty        = changePopupQty;
window.confirmAddToCart      = confirmAddToCart;
window.addNotification       = addNotification;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.renderNotifications   = renderNotifications;