AOS.init({ duration: 1000, once: false });

const API_BASE = 'http://localhost:3000';

let currentProduct   = null;
let selectedSize     = null;
let selectedQuantity = 1;
let sizesData        = {};
let allProducts      = [];

function getProductIdFromUrl() {
  return new URLSearchParams(window.location.search).get('id');
}

function getUserCartKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `cart_${user.email || user._id}` : 'cart';
}

async function loadProductDetails() {
  const productId = getProductIdFromUrl();
  if (!productId) { alert('Product not found'); window.location.href = 'Home.html'; return; }
  try {
    const res = await fetch(`${API_BASE}/api/listings/${productId}`);
    if (!res.ok) throw new Error('Product not found');
    const data = await res.json();
    const product = data.listing;
    if (!product) { alert('Product not found'); window.location.href = 'Home.html'; return; }
    currentProduct = product;
    sizesData = {};
    if (product.sizes && Array.isArray(product.sizes)) {
      product.sizes.forEach(sizeObj => {
        sizesData[sizeObj.size] = { stock: sizeObj.stock || 0, length: sizeObj.length || 0, width: sizeObj.width || 0 };
      });
    }
    loadAllProductsForSearch();
    displayProduct(product);
    loadSellerInfo(product.owner);
    checkAllOutOfStock();
  } catch (err) {
    console.error(err);
    alert('Error loading product details');
  }
}

async function loadAllProductsForSearch() {
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    if (!res.ok) return;
    const data = await res.json();
    allProducts = (data.listings || []).map(l => ({
      dbId: l._id, title: l.title, price: Number(l.price) || 0,
      category: l.category || 'Others',
      img: l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg'
    }));
  } catch (err) { console.error(err); }
}

function displayProduct(product) {
  const imgEl = document.getElementById('productImage');
  imgEl.src = product.imageUrl ? `${API_BASE}/${product.imageUrl}` : 'Assets/Images/product1.jpeg';
  imgEl.alt = product.title;
  document.getElementById('productTitle').textContent    = product.title;
  document.getElementById('productPrice').textContent    = product.price;
  document.getElementById('productCategory').textContent = product.category || 'General';

  const sizesContainer = document.getElementById('sizesContainer');
  sizesContainer.innerHTML = '';
  if (product.sizes && product.sizes.length > 0) {
    product.sizes.forEach(sizeObj => {
      const size  = sizeObj.size;
      const stock = sizesData[size]?.stock || 0;
      const badge = document.createElement('div');
      badge.className = 'size-badge';
      badge.setAttribute('data-size', size);
      badge.innerHTML = `<div class="size-name">${size}</div>`;
      if (stock > 0) badge.onclick = () => selectSize(size);
      else { badge.classList.add('out-of-stock'); badge.onclick = () => selectOutOfStockSize(size); }
      sizesContainer.appendChild(badge);
    });
  } else {
    sizesContainer.innerHTML = '<p class="text-muted mb-0">No sizes available</p>';
  }
  showDefaultCartButton();
}

function showDefaultCartButton() {
  const btnWrapper = document.getElementById('cartBtnWrapper'); if (!btnWrapper) return;
  btnWrapper.innerHTML = `<button class="btn btn-cart-green" onclick="addToCart()"><i class="bi bi-cart-plus me-2"></i>Add to Cart</button>`;
  const input = document.getElementById('quantityInput');
  if (input) { input.value = 1; input.disabled = true; }
  updateQtyButtons(1, 1);
}

function selectOutOfStockSize(size) {
  document.querySelectorAll('.size-badge').forEach(b => b.classList.remove('active'));
  document.querySelector(`.size-badge[data-size="${size}"]`)?.classList.add('active');
  document.getElementById('productStock').textContent  = '0';
  document.getElementById('productLength').textContent = sizesData[size]?.length || '—';
  document.getElementById('productWidth').textContent  = sizesData[size]?.width  || '—';
  showOutOfStockOverlay(); showOutOfStockButton();
  selectedSize = null; selectedQuantity = 1;
  const quantityInput = document.getElementById('quantityInput');
  if (quantityInput) { quantityInput.value = 1; quantityInput.disabled = true; }
  updateQtyButtons(1, 1);
}

function selectSize(size) {
  const sizeInfo = sizesData[size];
  if (!sizeInfo || sizeInfo.stock <= 0) { selectOutOfStockSize(size); return; }
  hideOutOfStockOverlay(); showAddToCartButton();
  selectedSize = size; selectedQuantity = 1;
  document.querySelectorAll('.size-badge').forEach(b => b.classList.remove('active'));
  document.querySelector(`.size-badge[data-size="${size}"]`)?.classList.add('active');
  document.getElementById('productLength').textContent = sizeInfo.length || '—';
  document.getElementById('productWidth').textContent  = sizeInfo.width  || '—';
  document.getElementById('productStock').textContent  = sizeInfo.stock;
  const quantityInput = document.getElementById('quantityInput');
  quantityInput.value = 1; quantityInput.min = 1; quantityInput.max = sizeInfo.stock; quantityInput.disabled = false;
  selectedQuantity = 1; updateQtyButtons(1, sizeInfo.stock);
  showToast(`Selected size ${size}`, 'success');
}

function showOutOfStockOverlay() {
  const container = document.querySelector('.product-image-container');
  if (!container || container.querySelector('.out-of-stock-overlay')) return;
  const overlay = document.createElement('div');
  overlay.className = 'out-of-stock-overlay';
  overlay.innerHTML = `<div class="out-of-stock-banner">OUT OF STOCK</div>`;
  container.appendChild(overlay);
}

function hideOutOfStockOverlay() {
  document.querySelector('.product-image-container .out-of-stock-overlay')?.remove();
}

function showOutOfStockButton() {
  const btnWrapper = document.getElementById('cartBtnWrapper'); if (!btnWrapper) return;
  btnWrapper.innerHTML = `<button class="btn-out-of-stock" disabled><i class="bi bi-x-circle me-2"></i>Out of Stock</button>`;
}

function showAddToCartButton() {
  const btnWrapper = document.getElementById('cartBtnWrapper'); if (!btnWrapper) return;
  btnWrapper.innerHTML = `<button class="btn btn-cart-green" onclick="addToCart()"><i class="bi bi-cart-plus me-2"></i>Add to Cart</button>`;
}

function checkAllOutOfStock() {
  const allOutOfStock = Object.values(sizesData).every(s => s.stock === 0);
  if (allOutOfStock) {
    showOutOfStockOverlay(); showOutOfStockButton();
    document.getElementById('productStock').textContent = '0';
    const quantityInput = document.getElementById('quantityInput');
    if (quantityInput) { quantityInput.value = 1; quantityInput.disabled = true; }
    updateQtyButtons(1, 1);
  }
}

function updateQtyButtons(qty, max) {
  const decreaseBtn = document.getElementById('decreaseBtn');
  const increaseBtn = document.getElementById('increaseBtn');
  if (decreaseBtn) decreaseBtn.disabled = qty <= 1;
  if (increaseBtn) increaseBtn.disabled = qty >= max;
}

function increaseQty() {
  if (!selectedSize) { showToast('Please select a size first', 'error'); return; }
  const input = document.getElementById('quantityInput');
  const max = parseInt(input.max), current = parseInt(input.value);
  if (current >= max) { showToast(`Max available is ${max}`, 'info'); return; }
  input.value = current + 1; selectedQuantity = current + 1; updateQtyButtons(current + 1, max);
}

function decreaseQty() {
  if (!selectedSize) { showToast('Please select a size first', 'error'); return; }
  const input = document.getElementById('quantityInput');
  const max = parseInt(input.max), current = parseInt(input.value);
  if (current > 1) { input.value = current - 1; selectedQuantity = current - 1; updateQtyButtons(current - 1, max); }
}

async function addToCart() {
  if (!currentProduct) return;
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('Please sign in first'); window.location.href = 'Signin.html'; return; }
  if (!selectedSize) { showToast('Please select a size first', 'error'); return; }
  const sizeInfo = sizesData[selectedSize];
  if (!sizeInfo || sizeInfo.stock <= 0) { showToast('This size is out of stock', 'error'); return; }
  if (selectedQuantity > sizeInfo.stock) {
    showToast(`Only ${sizeInfo.stock} pieces available`, 'error');
    selectedQuantity = sizeInfo.stock;
    const input = document.getElementById('quantityInput');
    if (input) input.value = selectedQuantity;
    updateQtyButtons(selectedQuantity, sizeInfo.stock); return;
  }

  const cartKey = getUserCartKey();
  let cart = JSON.parse(localStorage.getItem(cartKey)) || [];
  const existingIndex = cart.findIndex(item => item.productId === currentProduct._id && item.size === selectedSize);

  try {
    const stockRes = await fetch(`${API_BASE}/api/listings/${currentProduct._id}/stock`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ size: selectedSize, quantity: selectedQuantity, action: 'decrease' })
    });
    if (!stockRes.ok) { const err = await stockRes.json(); showToast(err.message || 'Stock update failed', 'error'); return; }

    const stockBeforeAdd = sizeInfo.stock;
    const addedSize      = selectedSize;
    if (existingIndex > -1) {
      cart[existingIndex].quantity += selectedQuantity;
      cart[existingIndex].maxStock  = cart[existingIndex].quantity + (stockBeforeAdd - selectedQuantity);
    } else {
      cart.push({ productId: currentProduct._id, title: currentProduct.title, price: currentProduct.price, size: selectedSize, quantity: selectedQuantity, image: currentProduct.imageUrl, maxStock: stockBeforeAdd });
    }
    localStorage.setItem(cartKey, JSON.stringify(cart));

    sizesData[addedSize].stock -= selectedQuantity;
    const newStock = sizesData[addedSize].stock;
    document.getElementById('productStock').textContent = newStock;
    document.getElementById('quantityInput').max = newStock;

    if (newStock === 0) {
      const badge = document.querySelector(`.size-badge[data-size="${addedSize}"]`);
      if (badge) { badge.classList.add('out-of-stock'); badge.onclick = () => selectOutOfStockSize(addedSize); }
      selectedSize = null; selectedQuantity = 1;
      const input = document.getElementById('quantityInput');
      if (input) { input.value = 1; input.max = 1; input.disabled = true; }
      showOutOfStockOverlay(); showOutOfStockButton(); checkAllOutOfStock(); updateQtyButtons(1, 1);
    } else {
      document.getElementById('quantityInput').value = 1;
      selectedQuantity = 1; updateQtyButtons(1, newStock);
    }
    showToast('Added to cart! 🛒', 'success');
    updateCartCount();
    addNotification('Added to Cart 🛒', `${currentProduct.title} (Size: ${addedSize} × ${selectedQuantity}) has been added to your cart.`, 'bi-cart-check');
  } catch (err) { console.error(err); showToast('Connection error, please try again', 'error'); }
}

function updateCartCount() {
  const cart  = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  const total = cart.reduce((sum, item) => sum + item.quantity, 0);
  const el = document.getElementById('cartCount');
  if (el) el.textContent = total;
}

async function loadSellerInfo(ownerId) {
  try {
    const res = await fetch(`${API_BASE}/api/users/${ownerId}`);
    if (res.ok) {
      const data = await res.json();
      const u    = data.user;
      document.getElementById('sellerName').textContent  = u.username || u.charityName || 'Unknown Seller';
      document.getElementById('sellerEmail').textContent = u.email || 'Not provided';
      document.getElementById('sellerPhone').textContent = u.phone || 'Not provided';
    } else {
      document.getElementById('sellerName').textContent  = 'Unknown Seller';
      document.getElementById('sellerEmail').textContent = 'Not available';
      document.getElementById('sellerPhone').textContent = 'Not available';
    }
  } catch (err) {
    document.getElementById('sellerName').textContent  = 'Unknown Seller';
    document.getElementById('sellerEmail').textContent = 'Not available';
    document.getElementById('sellerPhone').textContent = 'Not available';
  }
}

function contactSeller() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('Please sign in first'); window.location.href = 'Signin.html'; return; }
  if (!currentProduct || !currentProduct.owner) { showToast('Seller information not available', 'error'); return; }
  if (String(user._id) === String(currentProduct.owner)) { showToast('This is your own product', 'info'); return; }
  openMessageModal(document.getElementById('sellerName').textContent);
}

function openMessageModal(sellerName) {
  document.getElementById('messageModal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'messageModal';
  modal.className = 'size-modal-overlay';
  modal.innerHTML = `
    <div class="size-modal" style="max-width:500px;">
      <button class="modal-close" onclick="document.getElementById('messageModal').remove()">&times;</button>
      <h5 style="font-weight:700; color:#03303D; margin-bottom:6px;">
        <i class="bi bi-chat-dots me-2"></i>Message Seller
      </h5>
      <p style="color:#6c757d; font-size:0.88rem; margin-bottom:18px;">
        Send a message to <strong>${escapeHtml(sellerName)}</strong> about
        <strong>${escapeHtml(currentProduct?.title || 'this product')}</strong>
      </p>
      <textarea id="msgContent" class="msg-textarea" placeholder="Write your message here..."></textarea>
      <div class="msg-actions">
        <button class="btn-secondary" onclick="document.getElementById('messageModal').remove()">Cancel</button>
        <button class="btn-cart-green" onclick="sendMessageToSeller()" id="sendMsgBtn">
          <i class="bi bi-send me-2"></i>Send Message
        </button>
      </div>
    </div>`;
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  setTimeout(() => document.getElementById('msgContent')?.focus(), 100);
}

async function sendMessageToSeller() {
  const user    = JSON.parse(localStorage.getItem('user'));
  const content = document.getElementById('msgContent')?.value.trim();
  if (!content) { showToast('Please write a message', 'error'); return; }

  const sendBtn = document.getElementById('sendMsgBtn');
  if (sendBtn) { sendBtn.disabled = true; sendBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Sending...'; }

  try {
    const formData = new FormData();
    formData.append('senderId',     user._id);
    formData.append('receiverId',   currentProduct.owner);
    formData.append('productId',    currentProduct._id);
    formData.append('productTitle', currentProduct.title);
    formData.append('content',      content);

    const res = await fetch(`${API_BASE}/api/messages`, { method: 'POST', body: formData });

    if (!res.ok) {
      const err = await res.json();
      showToast(err.message || 'Failed to send message', 'error');
      if (sendBtn) { sendBtn.disabled = false; sendBtn.innerHTML = '<i class="bi bi-send me-2"></i>Send Message'; }
      return;
    }

    document.getElementById('messageModal')?.remove();
    showToast('Message sent! ✉️', 'success');

    // ✅ تعديل: إشعار المرسل بدون link
    addNotification(
      'Message Sent ✉️',
      `Your message about "${currentProduct.title}" was sent to the seller.`,
      'bi-envelope-check'
    );

    // ✅ تعديل: إشعار البائع بدون link
    const senderName = user.username || user.charityName || user.email;
    addNotificationForUser(
      currentProduct.owner,
      'New Message 💬',
      `${senderName} sent you a message about "${currentProduct.title}".`,
      'bi-chat-dots'
    );

  } catch (err) {
    console.error(err);
    showToast('Connection error, please try again', 'error');
    if (sendBtn) { sendBtn.disabled = false; sendBtn.innerHTML = '<i class="bi bi-send me-2"></i>Send Message'; }
  }
}

// ✅ تعديل: شيلنا الـ link من إشعار البائع نهائياً
async function addNotificationForUser(userId, title, text, icon) {
  try {
    const res = await fetch(`${API_BASE}/api/users/${userId}`);
    if (!res.ok) return;
    const data = await res.json();
    const sellerEmail = data.user?.email || userId;
    const key = `notifications_${sellerEmail}`;
    const notifications = JSON.parse(localStorage.getItem(key)) || [];
    notifications.unshift({
      id:   Date.now(),
      title,
      text,
      icon,
      time: new Date().toISOString(),
      read: false
    });
    if (notifications.length > 20) notifications.pop();
    localStorage.setItem(key, JSON.stringify(notifications));
  } catch (err) {
    console.error('Could not add seller notification:', err);
  }
}

// ====== TOAST ======
function showToast(message, type = 'success') {
  const icons = { success:'check-circle-fill', error:'exclamation-triangle-fill', info:'info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-message ${type}`;
  toast.innerHTML = `<i class="bi bi-${icons[type]||icons.success}"></i><span>${message}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function escapeHtml(s) {
  return String(s || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

// ====== NOTIFICATIONS ======
function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

function addNotification(title, text, icon = 'bi-bell') {
  const key = getNotifKey(); if (!key) return;
  const notifications = JSON.parse(localStorage.getItem(key)) || [];
  notifications.unshift({
    id:   Date.now(),
    title,
    text,
    icon,
    time: new Date().toISOString(),
    read: false
  });
  if (notifications.length > 20) notifications.pop();
  localStorage.setItem(key, JSON.stringify(notifications));
  renderNotifications(); triggerBellRing();
}

function triggerBellRing() {
  const btn = document.getElementById('notifBtn'); if (!btn) return;
  btn.classList.add('bell-ring'); setTimeout(() => btn.classList.remove('bell-ring'), 800);
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60) return 'Just now'; if (d < 3600) return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`; return `${Math.floor(d/86400)}d ago`;
}

// ✅ تعديل: شيلنا الـ link من الـ onclick نهائياً
function renderNotifications() {
  const key = getNotifKey();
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
    <li class="notif-item ${n.read ? '' : 'unread'}"
        onclick="event.preventDefault(); event.stopPropagation(); markAsRead(${n.id}); return false;">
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
  const key = getNotifKey();
  if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  localStorage.setItem(
    key,
    JSON.stringify(notifs.map(n => n.id === id ? { ...n, read: true } : n))
  );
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
  localStorage.setItem(key, JSON.stringify([]));
  renderNotifications();
}

// ====== SEARCH ======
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
  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  if (matched.length === 0) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No products found for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
  }
  list.innerHTML = matched.slice(0, 5).map(p => `
    <div class="search-result-item" onclick="closeSearchDropdown(); window.location.href='Product_Details.html?id=${p.dbId}'">
      <img class="search-result-img" src="${p.img}" alt="${escapeHtml(p.title)}">
      <div class="search-result-info">
        <div class="search-result-title">${highlightMatch(p.title, q)}</div>
        <div class="search-result-category">${escapeHtml(p.category)}</div>
        <div class="search-result-price">${p.price.toLocaleString()} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd;font-size:0.8rem;"></i>
    </div>`).join('');
  if (matched.length > 5)
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); window.location.href='Shopping.html'">View all ${matched.length} results →</div>`;
  dropdown.style.display = 'block';
}

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if (d) d.style.display = 'none'; }
function goToSearch() { closeSearchDropdown(); window.location.href = 'Shopping.html'; }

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
        <li><a class="dropdown-item" href="My_Messages.html"><i class="bi bi-chat-dots"></i><span>My Messages</span></a></li>
        <li><a class="dropdown-item" href="Account.html?tab=settings"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

document.addEventListener('DOMContentLoaded', () => {
  loadProductDetails(); renderAuthArea(); updateCartCount(); renderNotifications();
  const yearEl = document.getElementById('year'); if (yearEl) yearEl.textContent = new Date().getFullYear();
  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });
});

// ====== GLOBALS ======
window.selectSize            = selectSize;
window.addToCart             = addToCart;
window.contactSeller         = contactSeller;
window.sendMessageToSeller   = sendMessageToSeller;
window.logout                = logout;
window.increaseQty           = increaseQty;
window.decreaseQty           = decreaseQty;
window.clearAllNotifications = clearAllNotifications;
window.markAsRead            = markAsRead;
window.deleteNotification    = deleteNotification;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.goToSearch            = goToSearch;