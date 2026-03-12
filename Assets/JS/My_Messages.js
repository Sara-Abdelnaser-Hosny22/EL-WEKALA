// ====================================================
// My_Messages.js — EL-WEKALA
// ====================================================

const API_BASE    = 'http://localhost:3000';
let currentUser   = null;
let activeConvId  = null;
let conversations = [];
let allProducts   = [];

document.addEventListener('DOMContentLoaded', () => {
  currentUser = JSON.parse(localStorage.getItem('user'));
  if (!currentUser) { window.location.href = 'Signin.html'; return; }

  renderAuthArea();
  updateCartCount();
  renderNotifications();
  loadConversations();
  loadProductsForSearch();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const form = document.getElementById('newsletterForm');
  if (form) {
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

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box'))
      closeSearchDropdown();
  });

  const urlParams = new URLSearchParams(window.location.search);
  const convId = urlParams.get('conv');
  if (convId) activeConvId = convId;
});

// ════════════════════════════════════════
//  AUTO RESIZE TEXTAREA
// ════════════════════════════════════════
function autoResizeTextarea(el) {
  el.style.height = 'auto';
  const maxH = 100;
  el.style.height = Math.min(el.scrollHeight, maxH) + 'px';
  el.style.overflowY = el.scrollHeight > maxH ? 'auto' : 'hidden';
}

// ════════════════════════════════════════
//  CONVERSATIONS
// ════════════════════════════════════════
async function loadConversations() {
  try {
    const res  = await fetch(`${API_BASE}/api/messages/user/${currentUser._id}`);
    const data = await res.json();
    conversations = data.conversations || [];
    const countEl = document.getElementById('convCount');
    if (countEl) countEl.textContent = conversations.length;
    renderConvList();
    if (activeConvId) openConversation(activeConvId);
  } catch (err) {
    console.error(err);
    document.getElementById('convList').innerHTML = `
      <div class="empty-state">
        <i class="bi bi-wifi-off"></i>
        <h6>Connection failed</h6>
        <p>Could not load messages</p>
      </div>`;
  }
}

function renderConvList() {
  const list = document.getElementById('convList');
  if (!conversations.length) {
    list.innerHTML = `
      <div class="empty-state">
        <i class="bi bi-chat-slash"></i>
        <h6>No messages yet</h6>
        <p>Start a conversation from any product page</p>
      </div>`;
    return;
  }
  list.innerHTML = conversations.map(conv => {
    const initial  = (conv.otherUser?.name || '?')[0].toUpperCase();
    const lastMsg  = conv.lastMessage;
    const snippet  = lastMsg?.imageUrl && !lastMsg?.content
      ? '📷 Image'
      : (lastMsg?.content?.length > 38 ? lastMsg.content.slice(0, 38) + '…' : lastMsg?.content || '');
    const isActive  = conv._id === activeConvId;
    const hasUnread = conv.unreadCount > 0;
    return `
      <div class="conv-item ${isActive ? 'active' : ''} ${hasUnread ? 'unread' : ''}"
           onclick="openConversation('${conv._id}')" id="conv-item-${conv._id}">
        <div class="conv-avatar">${escapeHtml(initial)}</div>
        <div class="conv-info">
          <div class="conv-name">${escapeHtml(conv.otherUser?.name || 'Unknown')}</div>
          <div class="conv-product"><i class="bi bi-tag me-1"></i>${escapeHtml(conv.productTitle || '')}</div>
          <div class="conv-last">${escapeHtml(snippet)}</div>
        </div>
        <div class="conv-meta">
          <span class="conv-time">${timeAgo(conv.updatedAt)}</span>
          ${hasUnread ? `<span class="unread-badge">${conv.unreadCount}</span>` : ''}
        </div>
      </div>`;
  }).join('');
}

async function openConversation(convId) {
  activeConvId = convId;
  document.querySelectorAll('.conv-item').forEach(el => el.classList.remove('active'));
  document.getElementById(`conv-item-${convId}`)?.classList.add('active');

  await fetch(`${API_BASE}/api/messages/${convId}/read`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: currentUser._id })
  }).catch(() => {});

  const conv = conversations.find(c => c._id === convId);
  if (conv) { conv.unreadCount = 0; renderConvList(); }
  document.getElementById(`conv-item-${convId}`)?.classList.add('active');

  try {
    const res  = await fetch(`${API_BASE}/api/messages/${convId}`);
    const data = await res.json();
    renderChatArea(data.conversation, conv);
  } catch (err) { console.error(err); }
}

function renderChatArea(conversation, convMeta) {
  const chatArea   = document.getElementById('chatArea');
  const otherName  = convMeta?.otherUser?.name || 'Seller';
  const isSender   = String(conversation.senderId) === String(currentUser._id);
  const receiverId = isSender ? conversation.receiverId : conversation.senderId;

  chatArea.innerHTML = `
    <div class="chat-header">
      <div class="chat-header-avatar">${escapeHtml((otherName[0] || '?').toUpperCase())}</div>
      <div class="chat-header-info">
        <h6>${escapeHtml(otherName)}</h6>
        <small><i class="bi bi-tag me-1"></i>${escapeHtml(conversation.productTitle || '')}</small>
      </div>
      <a href="Product_Details.html?id=${conversation.productId}" class="btn-view-product" target="_blank">
        <i class="bi bi-eye"></i><span>View Product</span>
      </a>
    </div>

    <div class="chat-messages" id="chatMessages"></div>

    <div class="chat-input-area">
      <div id="imgPreviewArea" style="display:none; padding:6px 0;">
        <div style="display:flex; align-items:center; gap:8px;">
          <img id="imgPreviewThumb" src="" style="height:50px; border-radius:6px; border:1px solid #e0e0e0;">
          <button onclick="clearAttachedImage()" style="background:none;border:none;color:#dc3545;cursor:pointer;font-size:1rem;">
            <i class="bi bi-x-circle-fill"></i>
          </button>
        </div>
      </div>
      <div style="display:flex; gap:8px; align-items:flex-end; width:100%;">
        <label for="chatImgInput" class="attach-btn" title="Attach image">
          <i class="bi bi-image"></i>
        </label>
        <input type="file" id="chatImgInput" accept="image/*" style="display:none;"
               onchange="previewAttachedImage(this)">
        <textarea id="replyInput"
          placeholder="Type a message"
          rows="1"
          style="overflow-y:hidden;"
          oninput="autoResizeTextarea(this)"
          onkeydown="handleReplyKey(event, '${conversation._id}', '${conversation.productId}', \`${escapeHtml(conversation.productTitle || '')}\`, '${receiverId}')"></textarea>
        <button class="send-btn" id="sendBtn"
          onclick="sendReply('${conversation._id}', '${conversation.productId}', \`${escapeHtml(conversation.productTitle || '')}\`, '${receiverId}')">
          <i class="bi bi-send-fill"></i>
        </button>
      </div>
    </div>`;

  renderMessages(conversation.messages, otherName);
  scrollToBottom();
}

function previewAttachedImage(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('imgPreviewThumb').src = e.target.result;
    document.getElementById('imgPreviewArea').style.display = 'block';
  };
  reader.readAsDataURL(file);
}

function clearAttachedImage() {
  document.getElementById('chatImgInput').value = '';
  document.getElementById('imgPreviewThumb').src = '';
  document.getElementById('imgPreviewArea').style.display = 'none';
}

function renderMessages(messages, otherName) {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  if (!messages || !messages.length) {
    container.innerHTML = `<div class="empty-state"><i class="bi bi-chat"></i><p>No messages yet — say hi!</p></div>`;
    return;
  }

  const myInitial    = (currentUser.username || currentUser.charityName || 'Me')[0].toUpperCase();
  const otherInitial = (otherName || '?')[0].toUpperCase();
  let lastDate = '', html = '';

  messages.forEach(msg => {
    const isMine = String(msg.from) === String(currentUser._id);
    const date   = new Date(msg.createdAt).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
    if (date !== lastDate) { html += `<div class="date-divider">${date}</div>`; lastDate = date; }
    const time    = new Date(msg.createdAt).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
    const initial = isMine ? myInitial : otherInitial;

    const imgOnly = msg.imageUrl && !msg.content;
    let bubbleContent = '';
    if (msg.content) bubbleContent += `<div>${escapeHtml(msg.content)}</div>`;
    if (msg.imageUrl) {
      bubbleContent += `
        <img src="${API_BASE}/${escapeHtml(msg.imageUrl)}"
             onclick="openImageLightbox('${API_BASE}/${escapeHtml(msg.imageUrl)}')"
             style="max-width:100%; max-height:200px; border-radius:8px; cursor:pointer;
                    display:block; margin-top:${msg.content ? '8px' : '0'};">`;
    }

    html += `
      <div class="msg-row ${isMine ? 'mine' : ''}">
        <div class="msg-avatar-sm">${initial}</div>
        <div class="bubble-wrap">
          <div class="bubble ${isMine ? 'mine' : 'theirs'} ${imgOnly ? 'img-only' : ''}">${bubbleContent}</div>
          <div class="bubble-time">${time}</div>
        </div>
      </div>`;
  });

  container.innerHTML = html;
}

function openImageLightbox(src) {
  document.getElementById('imgLightbox')?.remove();
  const lb = document.createElement('div');
  lb.id = 'imgLightbox';
  lb.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.88);
    z-index:99999;display:flex;align-items:center;justify-content:center;cursor:zoom-out;`;
  lb.innerHTML = `<img src="${src}" style="max-width:90%;max-height:90vh;border-radius:10px;box-shadow:0 8px 40px rgba(0,0,0,0.5);">`;
  lb.onclick = () => lb.remove();
  document.body.appendChild(lb);
}

async function sendReply(convId, productId, productTitle, receiverId) {
  const input   = document.getElementById('replyInput');
  const imgFile = document.getElementById('chatImgInput')?.files[0];
  const content = input?.value.trim();
  if (!content && !imgFile) return;

  const sendBtn = document.getElementById('sendBtn');
  if (sendBtn) sendBtn.disabled = true;

  try {
    const formData = new FormData();
    formData.append('senderId',     currentUser._id);
    formData.append('receiverId',   receiverId);
    formData.append('productId',    productId);
    formData.append('productTitle', productTitle);
    if (content) formData.append('content', content);
    if (imgFile)  formData.append('msgImage', imgFile);

    const res = await fetch(`${API_BASE}/api/messages`, { method: 'POST', body: formData });
    if (!res.ok) { const err = await res.json(); showToast(err.message || 'Failed to send', 'error'); return; }

    if (input) {
      input.value = '';
      input.style.height = '42px';
      input.style.overflowY = 'hidden';
    }
    clearAttachedImage();
    addNotificationForOtherUser(receiverId, productTitle);

    const reloadRes  = await fetch(`${API_BASE}/api/messages/${convId}`);
    const reloadData = await reloadRes.json();
    const conv = conversations.find(c => c._id === convId);
    renderMessages(reloadData.conversation.messages, conv?.otherUser?.name || 'Seller');
    scrollToBottom();

    if (conv) {
      conv.lastMessage = { content: content || '', imageUrl: imgFile ? 'img' : null };
      conv.updatedAt   = new Date().toISOString();
      renderConvList();
      document.getElementById(`conv-item-${convId}`)?.classList.add('active');
    }
  } catch (err) {
    console.error(err);
    showToast('Connection error, please try again', 'error');
  } finally {
    if (sendBtn) sendBtn.disabled = false;
    input?.focus();
  }
}

// ✅ تعديل: شيلنا الـ link من الإشعار نهائياً
async function addNotificationForOtherUser(userId, productTitle) {
  try {
    const res = await fetch(`${API_BASE}/api/users/${userId}`);
    if (!res.ok) return;
    const data        = await res.json();
    const targetEmail = data.user?.email || userId;
    const key         = `notifications_${targetEmail}`;
    const myName      = currentUser.username || currentUser.charityName || 'Someone';
    const notifications = JSON.parse(localStorage.getItem(key)) || [];
    notifications.unshift({
      id:    Date.now(),
      title: 'New Message 💬',
      text:  `${myName} sent you a message about "${productTitle}".`,
      icon:  'bi-chat-dots',
      time:  new Date().toISOString(),
      read:  false
    });
    if (notifications.length > 20) notifications.pop();
    localStorage.setItem(key, JSON.stringify(notifications));
  } catch (err) { console.error('Could not notify other user:', err); }
}

function handleReplyKey(e, convId, productId, productTitle, receiverId) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendReply(convId, productId, productTitle, receiverId);
  }
}

function scrollToBottom() {
  const msgs = document.getElementById('chatMessages');
  if (msgs) setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 50);
}

// ════════════════════════════════════════
//  CART COUNT
// ════════════════════════════════════════
function updateCartCount() {
  const user = JSON.parse(localStorage.getItem('user'));
  const key  = user ? `cart_${user.email || user._id}` : 'cart';
  const cart = JSON.parse(localStorage.getItem(key)) || [];
  const el   = document.getElementById('cartCount');
  if (el) el.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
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
//  NOTIFICATIONS
// ════════════════════════════════════════
function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}

// ✅ تعديل: شيلنا الـ link من الـ onclick نهائياً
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
        onclick="markNotifRead(${n.id})">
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

  if (!matched.length) {
    list.innerHTML = `<div class="search-no-result"><i class="bi bi-search"></i>No products found for "<strong>${escapeHtml(query)}</strong>"</div>`;
    dropdown.style.display = 'block'; return;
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
  if (q) window.location.href = `Shopping.html?search=${encodeURIComponent(q)}`;
}

// ════════════════════════════════════════
//  AUTH
// ════════════════════════════════════════
function renderAuthArea() {
  const area = document.getElementById('authArea'); if (!area) return;
  const raw  = localStorage.getItem('user');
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

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.openConversation      = openConversation;
window.sendReply             = sendReply;
window.handleReplyKey        = handleReplyKey;
window.previewAttachedImage  = previewAttachedImage;
window.clearAttachedImage    = clearAttachedImage;
window.openImageLightbox     = openImageLightbox;
window.logout                = logout;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.applySearch           = applySearch;
window.autoResizeTextarea    = autoResizeTextarea;