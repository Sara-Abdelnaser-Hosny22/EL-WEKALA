// ===== API Configuration =====
const API_BASE = 'http://localhost:3000';

// ===== Helper Functions =====
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function escapeHtml(s){
  return String(s)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;');
}

// ===== Get User Cart Key =====
function getUserCartKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) return 'cart';
  return `cart_${user.email || user._id}`;
}

// ===== Update Cart Count =====
function updateCartCount(){
  const user = JSON.parse(localStorage.getItem('user'));
  
  if (!user) {
    const el = document.getElementById('cartCount');
    if (el) el.textContent = '0';
    return;
  }
  
  const cartKey = getUserCartKey();
  const cart = JSON.parse(localStorage.getItem(cartKey)) || [];
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  
  const el = document.getElementById('cartCount');
  if (el) el.textContent = totalItems;
}

// ===== Auth / Current User =====
function loadCurrentUser() {
  const raw = localStorage.getItem('user');
  if (!raw) {
    window.location.href = 'Signin.html';
    return null;
  }

  try {
    const user = JSON.parse(raw);
    if (!user || !user._id) {
      throw new Error('Invalid user object');
    }
    return user;
  } catch (e) {
    console.error('Error parsing user from localStorage:', e);
    localStorage.removeItem('user');
    window.location.href = 'Signin.html';
    return null;
  }
}

function getDisplayNameFromUser(user) {
  return user.name || user.username || user.charityName || 'User';
}

function getEmailFromUser(user) {
  return user.email || user.charityEmail || '';
}

function populateUserUI(user) {
  const displayName = getDisplayNameFromUser(user);
  const displayEmail = getEmailFromUser(user);
  const accountType = user.accountType
    ? user.accountType.charAt(0).toUpperCase() + user.accountType.slice(1)
    : '—';

  // Sidebar
  const sideName = document.getElementById('sidebarUserName');
  const sideEmail = document.getElementById('sidebarUserEmail');
  const avatarInitial = document.getElementById('avatarInitial');

  if (sideName) sideName.textContent = displayName;
  if (sideEmail) sideEmail.textContent = displayEmail;
  if (avatarInitial) avatarInitial.textContent =
    (displayName || 'U').charAt(0).toUpperCase();

  // Profile Section
  const profileName = document.getElementById('profileName');
  const profileEmail = document.getElementById('profileEmail');
  const profileType = document.getElementById('profileType');
  const profileCreatedAt = document.getElementById('profileCreatedAt');

  if (profileName) profileName.textContent = displayName;
  if (profileEmail) profileEmail.textContent = displayEmail;
  if (profileType) profileType.textContent = accountType;
  if (profileCreatedAt)
    profileCreatedAt.textContent = formatDate(user.createdAt || user.updatedAt);
}

// ===== Render Auth Area (Profile Dropdown) =====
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
        <i class="bi bi-person-circle"></i> ${name}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li>
          <a class="dropdown-item" href="Account.html?tab=profile">
            <i class="bi bi-person"></i>
            <span>My Profile</span>
          </a>
        </li>
        <li>
          <a class="dropdown-item" href="Account.html?tab=orders">
            <i class="bi bi-bag"></i>
            <span>My Orders</span>
          </a>
        </li>
        <li>
          <a class="dropdown-item" href="Account.html?tab=listings">
            <i class="bi bi-box-seam"></i>
            <span>My Listings</span>
          </a>
        </li>
        <li>
          <a class="dropdown-item" href="Account.html?tab=messages">
            <i class="bi bi-chat-dots"></i>
            <span>My Messages</span>
          </a>
        </li>
        <li>
          <a class="dropdown-item" href="Account.html?tab=help">
            <i class="bi bi-question-circle"></i>
            <span>Help Center</span>
          </a>
        </li>
        <li>
          <a class="dropdown-item" href="Account.html?tab=settings">
            <i class="bi bi-gear"></i>
            <span>Settings</span>
          </a>
        </li>
        
        <li><hr class="dropdown-divider"></li>
        
        <li>
          <button class="dropdown-item signout-item" onclick="logout()">
            <i class="bi bi-box-arrow-right"></i>
            <span>Sign Out</span>
          </button>
        </li>
      </ul>
    </div>
  `;
}

// ===== Fetch APIs =====
async function fetchUserOrders(userId) {
  try {
    const res = await fetch(`${API_BASE}/api/account/${userId}/orders`);
    if (!res.ok) throw new Error('Orders request failed');
    const data = await res.json();
    return data.orders || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

async function fetchUserListings(userId) {
  try {
    const res = await fetch(`${API_BASE}/api/account/${userId}/listings`);
    if (!res.ok) throw new Error('Listings request failed');
    const data = await res.json();
    return data.listings || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

async function fetchUserMessages(userId) {
  try {
    const res = await fetch(`${API_BASE}/api/account/${userId}/messages`);
    if (!res.ok) throw new Error('Messages request failed');
    const data = await res.json();
    return data.messages || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

// ===== Delete Listing =====
async function deleteListing(listingId, userId) {
  if (!confirm('Are you sure you want to delete this listing?')) return;

  try {
    const res = await fetch(`${API_BASE}/api/listings/${listingId}`, {
      method: 'DELETE'
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.message || 'Failed to delete listing');
      return;
    }

    showTemporaryMessage('Listing deleted successfully ✅');
    
    // Reload listings
    const listings = await fetchUserListings(userId);
    renderListings(listings, userId);

  } catch (err) {
    console.error(err);
    alert('Server error while deleting listing');
  }
}

// ===== Render Functions =====
function renderOrders(orders) {
  const tbody = document.getElementById('ordersTableBody');
  const emptyMsg = document.getElementById('ordersEmptyMsg');
  if (!tbody || !emptyMsg) return;

  tbody.innerHTML = '';

  if (!orders.length) {
    emptyMsg.style.display = 'block';
    return;
  }

  emptyMsg.style.display = 'none';

  orders.forEach(order => {
    const tr = document.createElement('tr');
    const statusClass =
      order.status === 'Completed'
        ? 'completed'
        : order.status === 'Pending'
        ? 'pending'
        : 'cancelled';

    const orderId = (order._id || order.id).substring(0, 8);

    tr.innerHTML = `
      <td><strong>#${orderId}</strong></td>
      <td>${formatDate(order.createdAt || order.date)}</td>
      <td><span class="badge-status ${statusClass}">${order.status}</span></td>
      <td><strong>${order.total} EGP</strong></td>
      <td class="text-end">
        <button class="btn btn-view-order btn-sm" onclick="viewOrderDetails('${order._id || order.id}')">
          <i class="bi bi-eye me-1"></i> View
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderListings(listings, userId) {
  const grid = document.getElementById('listingsGrid');
  const emptyMsg = document.getElementById('listingsEmptyMsg');
  if (!grid || !emptyMsg) return;

  grid.innerHTML = '';

  if (!listings.length) {
    emptyMsg.style.display = 'block';
    return;
  }

  emptyMsg.style.display = 'none';

  listings.forEach(item => {
    const imgSrc = item.imageUrl
      ? `${API_BASE}/${item.imageUrl}`
      : 'Assets/Images/product1.jpeg';

    const col = document.createElement('div');
    col.className = 'col-md-6';
    col.innerHTML = `
      <div class="listing-card">
        <img src="${imgSrc}" alt="${escapeHtml(item.title)}" class="listing-thumb">
        <div class="listing-body">
          <div class="listing-title">${escapeHtml(item.title)}</div>
          <div class="listing-meta">
            ${item.price} EGP · Status: <strong>${item.status || 'Active'}</strong>
          </div>
        </div>
        <div class="listing-actions">
          <button class="btn btn-outline-secondary btn-sm" onclick="editListing('${item._id}')">
            <i class="bi bi-pencil me-1"></i> Edit
          </button>
          <button class="btn btn-outline-danger btn-sm" onclick="deleteListing('${item._id}', '${userId}')">
            <i class="bi bi-trash me-1"></i> Remove
          </button>
        </div>
      </div>
    `;
    grid.appendChild(col);
  });
}

function renderMessages(messages) {
  const list = document.getElementById('messagesList');
  const emptyMsg = document.getElementById('messagesEmptyMsg');
  if (!list || !emptyMsg) return;

  list.innerHTML = '';

  if (!messages.length) {
    emptyMsg.style.display = 'block';
    return;
  }

  emptyMsg.style.display = 'none';

  messages.forEach(msg => {
    const li = document.createElement('li');
    li.className = 'list-group-item';
    li.style.cursor = 'pointer';
    li.innerHTML = `
      <div>
        <div class="msg-title">${escapeHtml(msg.fromName || 'Conversation')}</div>
        <div class="msg-meta">${escapeHtml(msg.snippet || 'No preview available')}</div>
      </div>
      <div class="msg-meta text-end">${formatDate(msg.updatedAt || msg.createdAt)}</div>
    `;
    li.addEventListener('click', () => openMessage(msg._id || msg.id));
    list.appendChild(li);
  });
}

// ===== Action Functions =====
function viewOrderDetails(orderId) {
  // TODO: Navigate to order details page or show modal
  alert(`View Order Details: ${orderId}\n\nThis feature will show full order information.`);
}

function editListing(listingId) {
  // TODO: Navigate to edit listing page
  window.location.href = `Edit_Listing.html?id=${listingId}`;
}

function openMessage(messageId) {
  // TODO: Navigate to message thread
  alert(`Open Message: ${messageId}\n\nThis feature will show the full conversation.`);
}

// ===== Sidebar Navigation =====
function initSidebarNavigation(initialSection = 'profile') {
  const menu = document.getElementById('accountMenu');
  if (!menu) return;

  const items = menu.querySelectorAll('.account-menu-item[data-section]');
  const sections = document.querySelectorAll('.account-section');

  const activateSection = (target) => {
    items.forEach(i => {
      const sec = i.getAttribute('data-section');
      i.classList.toggle('active', sec === target);
    });

    sections.forEach(sec => {
      if (sec.id === `section-${target}`) {
        sec.classList.remove('d-none');
      } else {
        sec.classList.add('d-none');
      }
    });

    // Update URL without reload
    const url = new URL(window.location);
    url.searchParams.set('tab', target);
    window.history.pushState({}, '', url);
  };

  items.forEach(item => {
    item.addEventListener('click', () => {
      const target = item.getAttribute('data-section');
      if (!target) return;
      activateSection(target);
    });
  });

  activateSection(initialSection);
}

// ===== Settings =====
function initSettings(user) {
  const btn = document.getElementById('saveSettingsBtn');
  const msg = document.getElementById('settingsMsg');
  const displayInput = document.getElementById('settingsDisplayName');

  if (!btn || !msg || !displayInput) return;

  // Set current name
  const currentName = getDisplayNameFromUser(user);
  displayInput.value = currentName;

  btn.addEventListener('click', async () => {
    const newName = displayInput.value.trim();

    if (!newName) {
      msg.textContent = 'Display name cannot be empty.';
      msg.style.color = '#dc3545';
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/account/${user._id}/display-name`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ displayName: newName })
      });

      const data = await res.json();

      if (!res.ok) {
        msg.textContent = data.message || 'Failed to update display name.';
        msg.style.color = '#dc3545';
        return;
      }

      // Update localStorage
      const storedRaw = localStorage.getItem('user');
      if (storedRaw) {
        try {
          const stored = JSON.parse(storedRaw);
          if (stored.accountType === 'charity') {
            stored.charityName = newName;
          } else {
            stored.username = newName;
          }
          localStorage.setItem('user', JSON.stringify(stored));
        } catch (e) {
          console.error('Failed updating stored user', e);
        }
      }

      // Update UI
      const updatedUser = { ...user };
      if (updatedUser.accountType === 'charity') {
        updatedUser.charityName = newName;
      } else {
        updatedUser.username = newName;
      }
      populateUserUI(updatedUser);
      renderAuthArea();

      msg.textContent = '✅ Settings updated successfully.';
      msg.style.color = '#198754';
      setTimeout(() => { msg.textContent = ''; }, 3000);

    } catch (err) {
      console.error(err);
      msg.textContent = 'There was a problem connecting to the server.';
      msg.style.color = '#dc3545';
    }
  });
}

// ===== Logout =====
function logout(){
  localStorage.removeItem('user');
  window.location.href = 'Signin.html';
}

function attachLogoutHandlers() {
  const sidebarLogout = document.getElementById('sidebarLogout');
  if (sidebarLogout) sidebarLogout.addEventListener('click', logout);
}

// ===== Search Function =====
function applySearch(){
  const input = document.getElementById('searchInput');
  if (!input) return;
  const query = input.value.trim();
  
  if (!query) {
    alert('Please enter a search term');
    return;
  }
  
  // Redirect to Products page with search query
  window.location.href = `Products.html?search=${encodeURIComponent(query)}`;
}

// ===== Temporary Message =====
function showTemporaryMessage(text){
  const div = document.createElement('div');
  div.style.cssText = `
    position:fixed;
    left:50%;
    top:20px;
    transform:translateX(-50%);
    background:#212529;
    color:#fff;
    padding:12px 24px;
    border-radius:8px;
    z-index:9999;
    font-size:.95rem;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  `;
  div.textContent = text;
  document.body.appendChild(div);
  setTimeout(()=> div.remove(), 3000);
}

// ===== Newsletter Form =====
function initNewsletter() {
  const form = document.getElementById('newsletterForm');
  const emailInput = document.getElementById('newsletterEmail');
  const msg = document.getElementById('newsletterMsg');

  if (!form || !emailInput || !msg) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();

    if (!email) {
      msg.textContent = 'Please enter a valid email.';
      msg.style.color = '#dc3545';
      return;
    }

    // Simulate newsletter subscription
    msg.textContent = '✅ Thank you for subscribing!';
    msg.style.color = '#198754';
    emailInput.value = '';

    setTimeout(() => {
      msg.textContent = '';
    }, 3000);
  });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  const user = loadCurrentUser();
  if (!user) return;

  // Set year in footer
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Populate UI
  populateUserUI(user);
  renderAuthArea();
  updateCartCount();

  // Fetch data
  const [orders, listings, messages] = await Promise.all([
    fetchUserOrders(user._id),
    fetchUserListings(user._id),
    fetchUserMessages(user._id)
  ]);

  // Render data
  renderOrders(orders);
  renderListings(listings, user._id);
  renderMessages(messages);

  // Get initial tab from URL
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  const allowed = ['profile','orders','listings','messages','help','settings'];
  const initial = allowed.includes(tab) ? tab : 'profile';

  // Initialize
  initSidebarNavigation(initial);
  initSettings(user);
  attachLogoutHandlers();
  initNewsletter();
});

// ===== Global Functions =====
window.logout = logout;
window.viewOrderDetails = viewOrderDetails;
window.editListing = editListing;
window.deleteListing = deleteListing;
window.openMessage = openMessage;
window.applySearch = applySearch;