/* ═══════════════════════════════════════
   CART PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let cart = [];
let selectedItems = new Set();
let allProducts   = [];

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;');
}

function getUserCartKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `cart_${user.email || user._id}` : null;
}

function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

// ════════════════════════════════════════
//  LOAD PRODUCTS FOR SEARCH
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

// ════════════════════════════════════════
//  LIVE SEARCH
// ════════════════════════════════════════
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

function goToSearch() {
  closeSearchDropdown();
  window.location.href = 'Shopping.html';
}

// ════════════════════════════════════════
//  LOAD CART
// ════════════════════════════════════════
function loadCart() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { showEmptyCart(); updateCartCount(); return; }

  const cartKey = getUserCartKey();
  cart = JSON.parse(localStorage.getItem(cartKey)) || [];
  selectedItems.clear();

  if (cart.length === 0) {
    showEmptyCart();
  } else {
    displayCartItems();
    updateBottomBar();
  }
  updateCartCount();
}

// ════════════════════════════════════════
//  EMPTY CART
// ════════════════════════════════════════
function showEmptyCart() {
  document.getElementById('emptyCartMessage').style.display = 'block';
  document.getElementById('cartItemsContainer').innerHTML  = '';
  document.getElementById('cartBottomBar').style.display   = 'none';
}

// ════════════════════════════════════════
//  DISPLAY CART ITEMS
// ════════════════════════════════════════
function displayCartItems() {
  document.getElementById('emptyCartMessage').style.display = 'none';
  document.getElementById('cartBottomBar').style.display    = 'flex';

  const container = document.getElementById('cartItemsContainer');
  container.innerHTML = '';

  cart.forEach((item, index) => {
    const isSelected = selectedItems.has(index);
    const maxStock = item.maxStock || item.quantity;

    const card = document.createElement('div');
    card.className = `cart-item-card${isSelected ? ' selected' : ''}`;
    card.id = `cart-item-${index}`;

    card.innerHTML = `
      <div class="item-checkbox-wrap">
        <input type="checkbox" class="item-checkbox"
               ${isSelected ? 'checked' : ''}
               onchange="toggleItemSelection(${index}, this)">
      </div>

      <img src="${item.image ? API_BASE + '/' + item.image : 'Assets/Images/product1.jpeg'}"
           alt="${escapeHtml(item.title)}"
           class="cart-item-image">

      <div class="cart-item-details">
        <div class="cart-item-title">${escapeHtml(item.title)}</div>
        <span class="cart-item-size">Size: ${escapeHtml(item.size)}</span>
        <div class="cart-item-price">${item.price} EGP</div>
      </div>

      <div class="cart-item-actions">
        <div class="quantity-controls">
          <button class="qty-btn-cart" onclick="decreaseQuantity(${index})"
                  ${item.quantity <= 1 ? 'disabled' : ''}>
            <i class="bi bi-dash"></i>
          </button>
          <span class="qty-display">${item.quantity}</span>
          <button class="qty-btn-cart" onclick="increaseQuantity(${index})"
                  ${item.quantity >= maxStock ? 'disabled' : ''}>
            <i class="bi bi-plus"></i>
          </button>
        </div>
        <div class="item-total">${(item.price * item.quantity).toLocaleString()} EGP</div>
        <button class="btn-remove" onclick="removeItem(${index})">
          <i class="bi bi-trash"></i> Remove
        </button>
      </div>
    `;

    container.appendChild(card);
  });
}

// ════════════════════════════════════════
//  CHECKBOX SELECTION
// ════════════════════════════════════════
function toggleItemSelection(index, cb) {
  if (cb.checked) selectedItems.add(index);
  else            selectedItems.delete(index);
  const card = document.getElementById(`cart-item-${index}`);
  if (card) card.classList.toggle('selected', cb.checked);
  updateSelectAllCheckbox();
  updateBottomBar();
}

function toggleSelectAll(cb) {
  selectedItems.clear();
  if (cb.checked) cart.forEach((_, i) => selectedItems.add(i));
  document.querySelectorAll('.item-checkbox').forEach((el, i) => {
    el.checked = cb.checked;
    const card = document.getElementById(`cart-item-${i}`);
    if (card) card.classList.toggle('selected', cb.checked);
  });
  updateBottomBar();
}

function updateSelectAllCheckbox() {
  const selectAll = document.getElementById('selectAllCheckbox');
  if (!selectAll) return;
  if (selectedItems.size === 0) {
    selectAll.indeterminate = false;
    selectAll.checked = false;
  } else if (selectedItems.size === cart.length) {
    selectAll.indeterminate = false;
    selectAll.checked = true;
  } else {
    selectAll.indeterminate = true;
  }
}

function updateBottomBar() {
  const countEl    = document.getElementById('selectedCount');
  const totalEl    = document.getElementById('selectedTotal');
  const proceedBtn = document.getElementById('proceedBtn');
  const count = selectedItems.size;
  const total = [...selectedItems].reduce((sum, i) => sum + (cart[i].price * cart[i].quantity), 0);
  if (countEl)    countEl.textContent = `${count} item${count !== 1 ? 's' : ''} selected`;
  if (totalEl)    totalEl.textContent = `${total.toLocaleString()} EGP`;
  if (proceedBtn) proceedBtn.disabled = count === 0;
}

// ════════════════════════════════════════
//  QUANTITY
// ════════════════════════════════════════
async function increaseQuantity(index) {
  const item     = cart[index];
  const maxStock = item.maxStock || item.quantity;

  if (item.quantity >= maxStock) {
    showToast(`Max available is ${maxStock}`, 'info');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/listings/${item.productId}/stock`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ size: item.size, quantity: 1, action: 'decrease' })
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.message || 'Stock update failed', 'error');
      return;
    }
  } catch (err) {
    console.error('Stock update error:', err);
    showToast('Connection error, please try again', 'error');
    return;
  }

  cart[index].quantity++;
  saveCart();
  displayCartItems();
  updateBottomBar();
  updateCartCount();
  showToast('Quantity updated', 'info');
}

async function decreaseQuantity(index) {
  if (cart[index].quantity <= 1) {
    showToast('Minimum quantity is 1', 'info');
    return;
  }

  const item = cart[index];

  try {
    const res = await fetch(`${API_BASE}/api/listings/${item.productId}/stock`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ size: item.size, quantity: 1, action: 'increase' })
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.message || 'Stock update failed', 'error');
      return;
    }
  } catch (err) {
    console.error('Stock update error:', err);
    showToast('Connection error, please try again', 'error');
    return;
  }

  cart[index].quantity--;
  saveCart();
  displayCartItems();
  updateBottomBar();
  updateCartCount();
  showToast('Quantity updated', 'info');
}

// ════════════════════════════════════════
//  REMOVE ITEM
// ════════════════════════════════════════
async function removeItem(index) {
  const item = cart[index];

  try {
    await fetch(`${API_BASE}/api/listings/${item.productId}/stock`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ size: item.size, quantity: item.quantity, action: 'increase' })
    });
  } catch (err) {
    console.error('Failed to restore stock:', err);
  }

  cart.splice(index, 1);
  selectedItems.clear();
  saveCart();

  if (cart.length === 0) {
    showEmptyCart();
  } else {
    displayCartItems();
    updateBottomBar();
  }

  updateCartCount();
  showToast(`${item.title} removed from cart`, 'error');
  addNotification(
    'Item Removed 🗑️',
    `${item.title} (Size: ${item.size}) has been removed from your cart.`,
    'bi-trash'
  );
}

// ════════════════════════════════════════
//  PROCEED TO CHECKOUT
// ════════════════════════════════════════
function proceedToCheckout() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) {
    alert('Please sign in to proceed to checkout');
    window.location.href = 'Signin.html';
    return;
  }
  if (selectedItems.size === 0) {
    showToast('Please select at least one item', 'error');
    return;
  }
  const itemsToCheckout = [...selectedItems].map(i => cart[i]);
  localStorage.setItem('checkoutItems', JSON.stringify(itemsToCheckout));
  window.location.href = 'Checkout_Review.html';
}

// ════════════════════════════════════════
//  SAVE CART
// ════════════════════════════════════════
function saveCart() {
  const cartKey = getUserCartKey();
  if (cartKey) localStorage.setItem(cartKey, JSON.stringify(cart));
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const user = JSON.parse(localStorage.getItem('user'));
  const el   = document.getElementById('cartCount');
  if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const saved = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  el.textContent = saved.reduce((s, i) => s + i.quantity, 0);
}

// ════════════════════════════════════════
//  NOTIFICATIONS
// ════════════════════════════════════════
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}

function renderNotifications() {
  const key      = getNotifKey();
  const countEl  = document.getElementById('notifCount');
  const listEl   = document.getElementById('notifList');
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

function addNotification(title, text, icon = 'bi-bell', link = '') {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, link, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
  triggerBellRing();
}

function triggerBellRing() {
  const btn = document.getElementById('notifBtn');
  if (!btn) return;
  btn.classList.add('bell-ring');
  setTimeout(() => btn.classList.remove('bell-ring'), 800);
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
//  AUTH AREA
// ════════════════════════════════════════
function renderAuthArea() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;
  const raw = localStorage.getItem('user');
  if (!raw) {
    authArea.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`;
    return;
  }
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

function logout() {
  localStorage.removeItem('user');
  window.location.href = 'Signin.html';
}

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  loadCart();
  renderAuthArea();
  renderNotifications();
  loadProductsForSearch();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const msg = document.getElementById('newsletterMsg');
      if (msg) { msg.textContent = '✅ Subscribed successfully!'; msg.style.color = 'green'; }
    });
  }

  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) {
      closeSearchDropdown();
    }
  });
});

// ════════════════════════════════════════
//  GLOBALS
// ════════════════════════════════════════
window.increaseQuantity      = increaseQuantity;
window.decreaseQuantity      = decreaseQuantity;
window.removeItem            = removeItem;
window.toggleItemSelection   = toggleItemSelection;
window.toggleSelectAll       = toggleSelectAll;
window.proceedToCheckout     = proceedToCheckout;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.addNotification       = addNotification;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.goToSearch            = goToSearch;