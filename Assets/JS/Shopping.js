/* ═══════════════════════════════════════
   PRODUCTS PAGE — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

let allProducts      = [];
let filteredProducts = [];
let allProductsRaw   = [];

let activeFilters = {
  categories: [],
  sizes:       [],
  priceMin:    0,
  priceMax:    Infinity,
  sort:        'none',
  search:      ''
};

let globalPriceMax = 10000;

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function getUserCartKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `cart_${user.email || user._id}` : 'cart';
}

function getNotifKey() {
  const user = JSON.parse(localStorage.getItem('user'));
  return user ? `notifications_${user.email || user._id}` : null;
}

function checkLoginAndRedirect(url) {
  const user = JSON.parse(localStorage.getItem('user'));
  if (!user) { alert('⚠️ Please sign in or create an account to view item details'); window.location.href = 'Signin.html'; return; }
  window.location.href = url;
}

// ════════════════════════════════════════
//  FILTER BAR
// ════════════════════════════════════════
function toggleFilterPanel(wrapId) {
  const allWraps = document.querySelectorAll('.filter-dropdown-wrap');
  allWraps.forEach(w => { if (w.id !== wrapId) w.classList.remove('open'); });
  document.getElementById(wrapId).classList.toggle('open');
}

document.addEventListener('click', e => {
  if (!e.target.closest('.filter-dropdown-wrap'))
    document.querySelectorAll('.filter-dropdown-wrap').forEach(w => w.classList.remove('open'));
});

function updatePillCounts() {
  const catCount = activeFilters.categories.length;
  const catPill  = document.getElementById('catPillCount');
  const catBtn   = document.querySelector('#catWrap .filter-pill');
  if (catPill) { catPill.textContent = catCount; catPill.classList.toggle('d-none', catCount === 0); }
  if (catBtn)  catBtn.classList.toggle('active', catCount > 0);

  const sizeCount = activeFilters.sizes.length;
  const sizePill  = document.getElementById('sizePillCount');
  const sizeBtn   = document.querySelector('#sizeWrap .filter-pill');
  if (sizePill) { sizePill.textContent = sizeCount; sizePill.classList.toggle('d-none', sizeCount === 0); }
  if (sizeBtn)  sizeBtn.classList.toggle('active', sizeCount > 0);

  const priceActive = activeFilters.priceMin > 0 || activeFilters.priceMax < globalPriceMax;
  const pricePill   = document.getElementById('pricePillCount');
  const priceBtn    = document.querySelector('#priceWrap .filter-pill');
  if (pricePill) pricePill.classList.toggle('d-none', !priceActive);
  if (priceBtn)  priceBtn.classList.toggle('active', priceActive);

  const sortActive = activeFilters.sort !== 'none';
  const sortPill   = document.getElementById('sortPillCount');
  const sortBtn    = document.querySelector('#sortWrap .filter-pill');
  if (sortPill) sortPill.classList.toggle('d-none', !sortActive);
  if (sortBtn)  sortBtn.classList.toggle('active', sortActive);
}

// ════════════════════════════════════════
//  LOAD PRODUCTS
// ════════════════════════════════════════
async function loadProducts() {
  showSkeleton(true);
  try {
    const res  = await fetch(`${API_BASE}/api/listings`);
    if (!res.ok) throw new Error('Failed to load');
    const data     = await res.json();
    const listings = data.listings || [];

    allProductsRaw = listings.map(l => ({
      ...l,
      sizes: (l.sizes || []).map(s => ({ ...s, originalServerStock: s.stock || 0 }))
    }));

    allProducts = allProductsRaw.map(l => ({
      dbId:      l._id,
      title:     l.title,
      price:     Number(l.price) || 0,
      sizes:     l.sizes && Array.isArray(l.sizes) ? l.sizes.map(s => s.size || s) : (l.size ? l.size.split(',').map(s => s.trim()) : []),
      category:  l.category || 'Others',
      img:       l.imageUrl ? `${API_BASE}/${l.imageUrl}` : 'Assets/Images/product1.jpeg',
      createdAt: l.createdAt || new Date().toISOString()
    }));

    if (allProducts.length) globalPriceMax = Math.max(...allProducts.map(p => p.price), 10000);

    buildSidebarFilters();
    applyAllFilters();
  } catch (err) {
    console.error(err);
    showEmpty(true);
  } finally {
    showSkeleton(false);
  }
}

// ════════════════════════════════════════
//  BUILD FILTERS
// ════════════════════════════════════════
function buildSidebarFilters() {
  const catCounts = {};
  allProducts.forEach(p => { catCounts[p.category] = (catCounts[p.category] || 0) + 1; });

  document.getElementById('categoryList').innerHTML = Object.entries(catCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, count]) => `
      <label class="cat-item">
        <input type="checkbox" value="${escapeHtml(cat)}" onchange="toggleCategory('${escapeHtml(cat)}', this)">
        <span>${escapeHtml(cat)}</span>
        <span class="cat-count">${count}</span>
      </label>`).join('');

  const fixedSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
  document.getElementById('sizeList').innerHTML = fixedSizes.map(s => `
    <div class="size-chip" data-size="${escapeHtml(s)}" onclick="toggleSize('${escapeHtml(s)}', this)">${escapeHtml(s)}</div>`).join('');

  const minEl = document.getElementById('priceMin');
  const maxEl = document.getElementById('priceMax');
  minEl.max = globalPriceMax; maxEl.max = globalPriceMax; maxEl.value = globalPriceMax;
  activeFilters.priceMax = globalPriceMax;
  updateRangeUI();
}

// ════════════════════════════════════════
//  FILTER TOGGLES
// ════════════════════════════════════════
function toggleCategory(cat, cb) {
  cb.closest('.cat-item').classList.toggle('checked', cb.checked);
  if (cb.checked) { if (!activeFilters.categories.includes(cat)) activeFilters.categories.push(cat); }
  else            { activeFilters.categories = activeFilters.categories.filter(c => c !== cat); }
  applyAllFilters();
}

function toggleSize(size, chip) {
  chip.classList.toggle('selected');
  if (chip.classList.contains('selected')) { if (!activeFilters.sizes.includes(size)) activeFilters.sizes.push(size); }
  else                                     { activeFilters.sizes = activeFilters.sizes.filter(s => s !== size); }
  applyAllFilters();
}

function onRangeChange() {
  const minEl = document.getElementById('priceMin');
  const maxEl = document.getElementById('priceMax');
  let min = Number(minEl.value), max = Number(maxEl.value);
  if (min > max - 50) { min = max - 50; minEl.value = min; }
  activeFilters.priceMin = min; activeFilters.priceMax = max;
  updateRangeUI(); applyAllFilters();
}

function updateRangeUI() {
  const minEl = document.getElementById('priceMin');
  const maxEl = document.getElementById('priceMax');
  const fill  = document.getElementById('rangeFill');
  const min = Number(minEl.value), max = Number(maxEl.value), total = Number(maxEl.max);
  fill.style.left  = (min / total) * 100 + '%';
  fill.style.width = ((max - min) / total) * 100 + '%';
  document.getElementById('priceMinLabel').textContent = min.toLocaleString() + ' EGP';
  document.getElementById('priceMaxLabel').textContent = max.toLocaleString() + ' EGP';
}

function setSort(value, label) {
  activeFilters.sort = value;
  document.querySelectorAll('.sort-option').forEach(el => el.classList.remove('active'));
  label.classList.add('active');
  applyAllFilters();
}

function applySearch() {
  const input = document.getElementById('searchInput');
  activeFilters.search = input ? input.value.trim().toLowerCase() : '';
  closeSearchDropdown(); applyAllFilters();
}

// ════════════════════════════════════════
//  LIVE SEARCH
// ════════════════════════════════════════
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

  const matched = allProducts.filter(p => p.title.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)));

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
        <div class="search-result-price">${p.price.toLocaleString()} EGP</div>
      </div>
      <i class="bi bi-chevron-right" style="color:#adb5bd;font-size:0.8rem;"></i>
    </div>`).join('');

  if (matched.length > 5)
    list.innerHTML += `<div class="search-view-all" onclick="closeSearchDropdown(); applySearchFromQuery('${escapeHtml(q)}')">View all ${matched.length} results →</div>`;

  dropdown.style.display = 'block';
}

function closeSearchDropdown() { const d = document.getElementById('searchDropdown'); if (d) d.style.display = 'none'; }

function applySearchFromQuery(q) {
  const input = document.getElementById('searchInput');
  if (input) input.value = q;
  applySearch();
}

// ════════════════════════════════════════
//  APPLY FILTERS + SORT
// ════════════════════════════════════════
function applyAllFilters() {
  let result = [...allProducts];
  if (activeFilters.search)            result = result.filter(p => p.title.toLowerCase().includes(activeFilters.search) || p.category.toLowerCase().includes(activeFilters.search));
  if (activeFilters.categories.length) result = result.filter(p => activeFilters.categories.includes(p.category));
  if (activeFilters.sizes.length)      result = result.filter(p => p.sizes.some(s => activeFilters.sizes.includes(s)));
  result = result.filter(p => p.price >= activeFilters.priceMin && p.price <= activeFilters.priceMax);
  switch (activeFilters.sort) {
    case 'price-asc':  result.sort((a,b) => a.price - b.price); break;
    case 'price-desc': result.sort((a,b) => b.price - a.price); break;
    case 'name-asc':   result.sort((a,b) => a.title.localeCompare(b.title)); break;
    default:           result.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  filteredProducts = result;
  renderProducts(); updateResultsCount(); renderActiveFilterTags(); updatePillCounts();
}

// ════════════════════════════════════════
//  RESET FILTERS
// ════════════════════════════════════════
function resetAllFilters() {
  activeFilters = { categories:[], sizes:[], priceMin:0, priceMax:globalPriceMax, sort:'none', search:'' };
  document.querySelectorAll('.cat-item input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  document.querySelectorAll('.cat-item').forEach(el => el.classList.remove('checked'));
  document.querySelectorAll('.size-chip').forEach(el => el.classList.remove('selected'));
  document.querySelectorAll('.sort-option').forEach(el => el.classList.remove('active'));
  const minEl = document.getElementById('priceMin'), maxEl = document.getElementById('priceMax');
  if (minEl && maxEl) { minEl.value = 0; maxEl.value = globalPriceMax; updateRangeUI(); }
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';
  applyAllFilters();
}

// ════════════════════════════════════════
//  RENDER PRODUCTS ✅ مع AOS
// ════════════════════════════════════════
function renderProducts() {
  const list = document.getElementById('productsList');
  if (filteredProducts.length === 0) { list.innerHTML = ''; showEmpty(true); return; }
  showEmpty(false);

  list.innerHTML = filteredProducts.map((p, index) => {
    const sizeBadges = p.sizes.map(s => `<div class="size-badge-home">${escapeHtml(s)}</div>`).join('');
    return `
      <div class="card product shadow-sm"
           data-aos="fade-up"
           data-aos-delay="${index * 80}"
           onclick="checkLoginAndRedirect('Product_Details.html?id=${escapeHtml(p.dbId)}')">
        <img src="${escapeHtml(p.img)}" class="card-img-top" alt="${escapeHtml(p.title)}" loading="lazy">
        <div class="card-body d-flex flex-column">
          <h6 class="card-title">${escapeHtml(p.title)}</h6>
          <div>
            <div class="category mb-1">${escapeHtml(p.category)}</div>
            <div class="sizes-wrapper">${sizeBadges}</div>
          </div>
          <div class="mt-auto d-flex flex-column gap-2">
            <div class="d-flex justify-content-between align-items-center">
              <div class="price">${p.price.toLocaleString()} EGP</div>
              <button class="btn btn-sm btn-outline-primary" onclick="event.stopPropagation(); checkLoginAndRedirect('Item_Details.html?id=${escapeHtml(p.dbId)}')">
                <i class="bi bi-eye"></i> View
              </button>
            </div>
            <button class="btn btn-sm btn-add-home w-100" onclick="event.stopPropagation(); openAddPopup('${escapeHtml(p.dbId)}')">
              <i class="bi bi-cart-plus me-1"></i> Add to Cart
            </button>
          </div>
        </div>
      </div>`;
  }).join('');

  // ✅ إعادة تشغيل AOS بعد render المنتجات
  if (typeof AOS !== 'undefined') AOS.refresh();
}

// ════════════════════════════════════════
//  ACTIVE FILTER TAGS
// ════════════════════════════════════════
function renderActiveFilterTags() {
  const container = document.getElementById('activeFilterTags');
  const tags = [];
  activeFilters.categories.forEach(c => tags.push({ label: c, type: 'cat', value: c }));
  activeFilters.sizes.forEach(s => tags.push({ label: `Size: ${s}`, type: 'size', value: s }));
  if (activeFilters.priceMin > 0 || activeFilters.priceMax < globalPriceMax)
    tags.push({ label: `${activeFilters.priceMin.toLocaleString()}–${activeFilters.priceMax.toLocaleString()} EGP`, type: 'price' });
  if (activeFilters.search) tags.push({ label: `"${activeFilters.search}"`, type: 'search' });
  if (tags.length === 0) { container.classList.add('d-none'); return; }
  container.classList.remove('d-none');
  container.innerHTML = tags.map(tag => `
    <span class="filter-tag" onclick="removeFilterTag('${tag.type}','${escapeHtml(tag.value || '')}')">
      ${escapeHtml(tag.label)} <i class="bi bi-x-circle-fill"></i>
    </span>`).join('') +
    `<span class="filter-tag" style="border-color:#999;color:#999;" onclick="resetAllFilters()">Clear All <i class="bi bi-x-circle-fill"></i></span>`;
}

function removeFilterTag(type, value) {
  if (type === 'cat') {
    activeFilters.categories = activeFilters.categories.filter(c => c !== value);
    document.querySelectorAll('.cat-item input[type="checkbox"]').forEach(cb => {
      if (cb.value === value) { cb.checked = false; cb.closest('.cat-item').classList.remove('checked'); }
    });
  } else if (type === 'size') {
    activeFilters.sizes = activeFilters.sizes.filter(s => s !== value);
    document.querySelectorAll('.size-chip').forEach(el => { if (el.dataset.size === value) el.classList.remove('selected'); });
  } else if (type === 'price') {
    activeFilters.priceMin = 0; activeFilters.priceMax = globalPriceMax;
    const minEl = document.getElementById('priceMin'), maxEl = document.getElementById('priceMax');
    if (minEl && maxEl) { minEl.value = 0; maxEl.value = globalPriceMax; updateRangeUI(); }
  } else if (type === 'search') {
    activeFilters.search = '';
    const inp = document.getElementById('searchInput');
    if (inp) inp.value = '';
  }
  applyAllFilters();
}

// ════════════════════════════════════════
//  UI HELPERS
// ════════════════════════════════════════
function updateResultsCount() { const el = document.getElementById('resultsCount'); if (el) el.textContent = filteredProducts.length; }

function showSkeleton(show) {
  const sk = document.getElementById('loadingSkeleton'); if (!sk) return;
  sk.innerHTML = show ? Array(6).fill(`<div class="skeleton-card"></div>`).join('') : '';
  sk.style.display = show ? 'grid' : 'none';
}

function showEmpty(show) {
  const el = document.getElementById('emptyState'), list = document.getElementById('productsList');
  if (el)   el.classList.toggle('d-none', !show);
  if (list) list.style.display = show ? 'none' : 'grid';
}

function updateCartCount() {
  const user = JSON.parse(localStorage.getItem('user'));
  const el = document.getElementById('cartCount'); if (!el) return;
  if (!user) { el.textContent = '0'; return; }
  const cart = JSON.parse(localStorage.getItem(getUserCartKey())) || [];
  el.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}

// ════════════════════════════════════════
//  ADD POPUP
// ════════════════════════════════════════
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

    updateCartCount(); closeAddPopup();
    showToast('Added to cart! 🛒', 'success');
    addNotification('Added to Cart 🛒', `${raw.title} (Size: ${size} × ${qty}) has been added to your cart.`, 'bi-cart-check');

  } catch (err) { console.error(err); showToast('Connection error, please try again', 'error'); }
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
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60)    return 'Just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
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

function addNotification(title, text, icon = 'bi-bell', link = '') {
  const key = getNotifKey(); if (!key) return;
  const notifs = JSON.parse(localStorage.getItem(key)) || [];
  notifs.unshift({ id: Date.now(), title, text, icon, link, time: new Date().toISOString(), read: false });
  if (notifs.length > 20) notifs.pop();
  localStorage.setItem(key, JSON.stringify(notifs));
  renderNotifications();
}

// ════════════════════════════════════════
//  AUTH AREA
// ════════════════════════════════════════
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

document.addEventListener('click', e => {
  const option = e.target.closest('.sort-option'); if (!option) return;
  const radio = option.querySelector('input[type="radio"]'); if (!radio) return;
  radio.checked = true; setSort(radio.value, option);
});

// ════════════════════════════════════════
//  INIT ✅ مع AOS.init
// ════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  // ✅ تشغيل AOS
  if (typeof AOS !== 'undefined') AOS.init({ duration: 1000, once: false });

  renderAuthArea(); updateCartCount(); renderNotifications(); loadProducts();
  const yearEl = document.getElementById('year'); if (yearEl) yearEl.textContent = new Date().getFullYear();
  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const msg = document.getElementById('newsletterMsg');
      if (msg) { msg.textContent = '✅ Subscribed successfully!'; msg.style.color = 'green'; }
    });
  }
  document.addEventListener('click', function(e) {
    if (!e.target.closest('#searchDropdown') && !e.target.closest('.search-box')) closeSearchDropdown();
  });
});

// ════════════════════════════════════════
//  GLOBALS
// ════════════════════════════════════════
window.applySearch           = applySearch;
window.liveSearch            = liveSearch;
window.closeSearchDropdown   = closeSearchDropdown;
window.applySearchFromQuery  = applySearchFromQuery;
window.toggleCategory        = toggleCategory;
window.toggleSize            = toggleSize;
window.onRangeChange         = onRangeChange;
window.resetAllFilters       = resetAllFilters;
window.removeFilterTag       = removeFilterTag;
window.toggleFilterPanel     = toggleFilterPanel;
window.updatePillCounts      = updatePillCounts;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead         = markNotifRead;
window.deleteNotification    = deleteNotification;
window.addNotification       = addNotification;
window.checkLoginAndRedirect = checkLoginAndRedirect;
window.logout                = logout;
window.openAddPopup          = openAddPopup;
window.closeAddPopup         = closeAddPopup;
window.selectPopupSize       = selectPopupSize;
window.changePopupQty        = changePopupQty;
window.confirmAddToCart      = confirmAddToCart;