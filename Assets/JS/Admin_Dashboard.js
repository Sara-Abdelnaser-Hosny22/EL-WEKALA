/* ═══════════════════════════════════════
   ADMIN DASHBOARD — JS
   EL-WEKALA
═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3000';

// ── State ──
let allOrders    = [];
let allListings  = [];
let allUsers     = [];
let allDonations = [];
let pickupOrders = [];

let currentPickupOrderId = null;
let orderDetailModal     = null;
let pickupUpdateModal    = null;

// Chart instances
let chartOrdersTimeline = null;
let chartOrderStatus    = null;
let chartRevenue        = null;
let chartUserTypes      = null;
let chartPickupStatus   = null;

// Sparkline instances
const sparkInstances = {};

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
function escapeHtml(s) {
  return String(s || '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function shortId(id) {
  return id ? '#' + String(id).slice(-8).toUpperCase() : '—';
}

function showToast(msg, type = 'success') {
  const el = document.getElementById('adminToast');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  el.innerHTML = `<span>${icons[type] || ''}</span> ${escapeHtml(msg)}`;
  el.className = `admin-toast show ${type}`;
  setTimeout(() => el.classList.remove('show'), 3200);
}

function orderStatusPill(status) {
  const map = {
    Completed: 'pill-completed', Delivered: 'pill-delivered',
    Cancelled: 'pill-cancelled', Returned:  'pill-returned'
  };
  return `<span class="status-pill ${map[status] || 'pill-none'}">${escapeHtml(status || '—')}</span>`;
}

function pickupStatusPill(status) {
  if (!status) return `<span class="status-pill pill-none">Not Submitted</span>`;
  const map = { Pending: 'pill-pending', Confirmed: 'pill-confirmed', Collected: 'pill-collected' };
  return `<span class="status-pill ${map[status] || 'pill-none'}">${escapeHtml(status)}</span>`;
}

// ════════════════════════════════════════
//  CLOCK
// ════════════════════════════════════════
function updateClock() {
  const el = document.getElementById('topbarTime');
  if (!el) return;
  el.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ════════════════════════════════════════
//  SIDEBAR / NAVIGATION
// ════════════════════════════════════════
function switchSection(name, el) {
  document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`section-${name}`).classList.add('active');
  if (el) el.classList.add('active');
  document.getElementById('topbarTitle').textContent =
    el ? el.querySelector('span')?.textContent || name : name;
  if (name === 'orders'    && !allOrders.length)    loadAllOrders();
  if (name === 'pickup'    && !pickupOrders.length)  loadPickupOrders();
  if (name === 'listings'  && !allListings.length)   loadAllListings();
  if (name === 'users'     && !allUsers.length)      loadAllUsers();
  if (name === 'donations' && !allDonations.length)  loadAllDonations();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ════════════════════════════════════════
//  SPARKLINE HELPER
// ════════════════════════════════════════
function drawSparkline(canvasId, data, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  if (sparkInstances[canvasId]) {
    sparkInstances[canvasId].destroy();
    delete sparkInstances[canvasId];
  }
  sparkInstances[canvasId] = new Chart(canvas, {
    type: 'line',
    data: {
      labels: data.map((_, i) => i),
      datasets: [{ data, borderColor: color, borderWidth: 2, fill: true,
        backgroundColor: color + '22', tension: 0.4, pointRadius: 0 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { display: false }, y: { display: false } },
      animation: { duration: 800 }
    }
  });
}

// ════════════════════════════════════════
//  CHART DEFAULTS
// ════════════════════════════════════════
function darkDefaults() {
  Chart.defaults.color = '#6c757d';
  Chart.defaults.borderColor = 'rgba(98,191,208,0.1)';
  Chart.defaults.font.family = "'DM Sans', sans-serif";
}

// ════════════════════════════════════════
//  LOAD OVERVIEW DATA
// ════════════════════════════════════════
async function loadOverview() {
  try {
    const [ordersRes, listingsRes, usersRes, donationsRes] = await Promise.all([
      fetch(`${API_BASE}/api/orders-admin`).catch(() => null),
      fetch(`${API_BASE}/api/listings-all`).catch(() => fetch(`${API_BASE}/api/listings`)),
      fetch(`${API_BASE}/api/users-admin`).catch(() => null),
      fetch(`${API_BASE}/api/donations/stats`).catch(() => null)
    ]);

    let orders = [];
    if (ordersRes && ordersRes.ok) {
      const d = await ordersRes.json();
      orders = d.orders || [];
    }

    let listings = [];
    if (listingsRes && listingsRes.ok) {
      const d = await listingsRes.json();
      listings = d.listings || [];
    }

    let users = [];
    if (usersRes && usersRes.ok) {
      const d = await usersRes.json();
      users = d.users || [];
    }

    let donationStats = { totalDonations: 0, totalItems: 0 };
    if (donationsRes && donationsRes.ok) {
      donationStats = await donationsRes.json();
    }

    const totalRevenue   = orders.reduce((s, o) => s + (o.total || 0), 0);
    const pendingPickups = orders.filter(o => o.pickupInfo && o.pickupStatus === 'Pending').length;
    const activeListings = listings.filter(l => l.status === 'active').length;

    animateCount('kpiOrders',    orders.length);
    animateCount('kpiRevenue',   totalRevenue, true);
    animateCount('kpiUsers',     users.length);
    animateCount('kpiListings',  activeListings);
    animateCount('kpiDonations', donationStats.totalDonations);
    animateCount('kpiPickups',   pendingPickups);

    document.getElementById('pendingOrdersBadge').textContent =
      orders.filter(o => o.status === 'Completed').length;
    document.getElementById('pendingPickupBadge').textContent = pendingPickups;

    const last7 = getLast7DayCounts(orders);
    drawSparkline('sparkOrders',    last7,                                    '#62BFD0');
    drawSparkline('sparkRevenue',   last7.map(v => v * 450),                  '#4ade80');
    drawSparkline('sparkUsers',     [1,2,3,3,4,5, users.length || 5],         '#f59e0b');
    drawSparkline('sparkListings',  [2,4,5,6,7,8, activeListings || 8],       '#a78bfa');
    drawSparkline('sparkDonations', [0,1,1,2,2,3, donationStats.totalDonations || 3], '#f87171');
    drawSparkline('sparkPickups',   [0,1,0,2,1,2, pendingPickups || 1],       '#38bdf8');

    // ✅ نبني الـ charts بعد ما الـ DOM يكون جاهز
    requestAnimationFrame(() => {
      buildOrdersTimeline(orders);
      buildOrderStatusChart(orders);
      buildRevenueChart(orders);
      buildUserTypesChart(users);
      buildPickupStatusChart(orders);
      renderRecentOrders(orders.slice(0, 10));
    });

  } catch (err) {
    console.error('Overview load error:', err);
  }
}

// ════════════════════════════════════════
//  ANIMATE COUNT
// ════════════════════════════════════════
function animateCount(id, target, isMoney = false) {
  const el = document.getElementById(id);
  if (!el) return;
  const dur = 900, steps = 40, step = dur / steps;
  let current = 0;
  const inc = target / steps;
  const timer = setInterval(() => {
    current = Math.min(current + inc, target);
    el.textContent = isMoney
      ? Math.round(current).toLocaleString() + ' EGP'
      : Math.round(current).toLocaleString();
    if (current >= target) clearInterval(timer);
  }, step);
}

// ════════════════════════════════════════
//  LAST 7 DAYS COUNTS
// ════════════════════════════════════════
function getLast7DayCounts(orders) {
  const counts = Array(7).fill(0);
  const now = Date.now();
  orders.forEach(o => {
    const diff = Math.floor((now - new Date(o.createdAt)) / 86400000);
    if (diff >= 0 && diff < 7) counts[6 - diff]++;
  });
  return counts;
}

// ════════════════════════════════════════
//  CHARTS BUILDERS
// ════════════════════════════════════════
function buildOrdersTimeline(orders) {
  const canvas = document.getElementById('chartOrdersTimeline');
  if (!canvas) return;

  const byMonth = {};
  orders.forEach(o => {
    if (!o.createdAt) return;
    const date = new Date(o.createdAt);
    const key  = date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    const ts   = date.getFullYear() * 12 + date.getMonth();
    if (!byMonth[key]) byMonth[key] = { count: 0, ts };
    byMonth[key].count++;
  });

  const sorted = Object.entries(byMonth)
    .sort((a, b) => a[1].ts - b[1].ts)
    .slice(-8);

  let labels = sorted.map(([k]) => k);
  let data   = sorted.map(([, v]) => v.count);

  if (!labels.length) { labels = ['No Data']; data = [0]; }

  const maxVal = data.length ? Math.max(...data) : 5;

  if (chartOrdersTimeline) { chartOrdersTimeline.destroy(); chartOrdersTimeline = null; }
  chartOrdersTimeline = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Orders', data,
        borderColor: '#62BFD0',
        backgroundColor: 'rgba(98,191,208,0.08)',
        borderWidth: 3, tension: 0.4, fill: true,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#62BFD0',
        pointBorderWidth: 2.5,
        pointRadius: 5, pointHoverRadius: 7,
        pointHoverBackgroundColor: '#62BFD0'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      resizeDelay: 200,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#fff', titleColor: '#03303D', bodyColor: '#62BFD0',
          borderColor: 'rgba(98,191,208,0.3)', borderWidth: 1, padding: 10,
          callbacks: { label: ctx => ` ${ctx.parsed.y} Orders` }
        }
      },
      scales: {
        x: {
          grid: { display: false }, border: { display: false },
          ticks: { color: '#adb5bd', font: { size: 12 } }
        },
        y: {
          grid: { color: 'rgba(98,191,208,0.1)', drawBorder: false },
          border: { display: false }, beginAtZero: true, min: 0,
          suggestedMax: maxVal + Math.ceil(maxVal * 0.3) + 1,
          ticks: { color: '#adb5bd', font: { size: 12 }, precision: 0, stepSize: 1 }
        }
      }
    }
  });
}

function buildOrderStatusChart(orders) {
  const canvas = document.getElementById('chartOrderStatus');
  if (!canvas) return;

  const counts = { Completed: 0, Delivered: 0, Cancelled: 0, Returned: 0 };
  orders.forEach(o => { if (counts[o.status] !== undefined) counts[o.status]++; });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const displayData   = total > 0 ? Object.values(counts) : [1, 0, 0, 0];
  const displayLabels = total > 0 ? Object.keys(counts) : ['No Orders Yet'];
  const displayColors = ['#62BFD0', '#4ade80', '#f87171', '#fbbf24'];

  if (chartOrderStatus) { chartOrderStatus.destroy(); chartOrderStatus = null; }
  chartOrderStatus = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: total > 0 ? Object.keys(counts) : ['No Orders Yet'],
      datasets: [{
        data: displayData,
        backgroundColor: total > 0 ? displayColors : ['rgba(98,191,208,0.3)'],
        borderColor: 'white', borderWidth: 3, hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      resizeDelay: 200,
      animation: false,
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, boxWidth: 12 } }
      },
      cutout: '62%'
    }
  });
}

let _revenueOrders = [];

function buildRevenueChart(orders, months) {
  const canvas = document.getElementById('chartRevenue');
  if (!canvas) return;

  if (orders && orders.length) _revenueOrders = orders;
  const src = _revenueOrders;
  months = months || 6;

  document.querySelectorAll('.rev-period-btn').forEach(b => {
    b.classList.toggle('active', parseInt(b.dataset.months) === months);
  });

  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);

  const byMonth = {};
  src.forEach(o => {
    if (!o.createdAt || !o.total) return;
    const date = new Date(o.createdAt);
    if (date < cutoff) return;
    const key = date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    const ts  = date.getFullYear() * 12 + date.getMonth();
    if (!byMonth[key]) byMonth[key] = { total: 0, ts };
    byMonth[key].total += o.total;
  });

  const sorted = Object.entries(byMonth).sort((a, b) => a[1].ts - b[1].ts);
  let labels = sorted.map(([k]) => k);
  let data   = sorted.map(([, v]) => Math.round(v.total));

  if (!labels.length) { labels = ['No Data']; data = [0]; }

  const maxRev = data.length ? Math.max(...data) : 1000;

  if (chartRevenue) { chartRevenue.destroy(); chartRevenue = null; }
  chartRevenue = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Revenue (EGP)', data,
        backgroundColor: 'rgba(98,191,208,0.25)',
        borderColor: '#62BFD0', borderWidth: 0,
        borderRadius: 8, borderSkipped: false,
        hoverBackgroundColor: 'rgba(98,191,208,0.55)'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      resizeDelay: 200,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#fff', titleColor: '#03303D', bodyColor: '#62BFD0',
          borderColor: 'rgba(98,191,208,0.3)', borderWidth: 1, padding: 10,
          callbacks: { label: ctx => ` ${ctx.parsed.y.toLocaleString()} EGP` }
        }
      },
      scales: {
        x: {
          grid: { display: false }, border: { display: false },
          ticks: { color: '#adb5bd', font: { size: 12 } }
        },
        y: {
          grid: { color: 'rgba(98,191,208,0.08)', drawBorder: false },
          border: { display: false }, beginAtZero: true,
          suggestedMax: maxRev + Math.ceil(maxRev * 0.2),
          ticks: {
            color: '#adb5bd', font: { size: 12 },
            callback: val => val >= 1000 ? (val/1000).toFixed(0) + 'K' : val
          }
        }
      }
    }
  });
}

function buildUserTypesChart(users) {
  const canvas = document.getElementById('chartUserTypes');
  if (!canvas) return;

  const personal = users.filter(u => u.accountType === 'personal').length;
  const charity  = users.filter(u => u.accountType === 'charity').length;

  if (chartUserTypes) { chartUserTypes.destroy(); chartUserTypes = null; }
  chartUserTypes = new Chart(canvas, {
    type: 'pie',
    data: {
      labels: ['Personal', 'Charity'],
      datasets: [{
        data: [personal || 0, charity || 0],
        backgroundColor: ['rgba(167,139,250,0.7)', 'rgba(248,113,113,0.7)'],
        borderColor: 'white', borderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      resizeDelay: 200,
      animation: false,
      plugins: { legend: { position: 'bottom', labels: { padding: 16, boxWidth: 12 } } }
    }
  });
}

function buildPickupStatusChart(orders) {
  const canvas = document.getElementById('chartPickupStatus');
  if (!canvas) return;

  const withPickup = orders.filter(o => o.pickupInfo);
  const counts = { Pending: 0, Confirmed: 0, Collected: 0 };
  withPickup.forEach(o => { if (counts[o.pickupStatus] !== undefined) counts[o.pickupStatus]++; });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  if (chartPickupStatus) { chartPickupStatus.destroy(); chartPickupStatus = null; }
  chartPickupStatus = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Pending', 'Confirmed', 'Collected'],
      datasets: [{
        data: total > 0 ? [counts.Pending, counts.Confirmed, counts.Collected] : [1, 0, 0],
        backgroundColor: total > 0
          ? ['rgba(251,191,36,0.7)', 'rgba(74,222,128,0.7)', 'rgba(98,191,208,0.7)']
          : ['rgba(98,191,208,0.2)'],
        borderColor: 'white', borderWidth: 3, hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      resizeDelay: 200,
      animation: false,
      plugins: { legend: { position: 'bottom', labels: { padding: 16, boxWidth: 12 } } },
      cutout: '58%'
    }
  });
}

// ════════════════════════════════════════
//  RECENT ORDERS TABLE (Overview)
// ════════════════════════════════════════
function renderRecentOrders(orders) {
  const tbody = document.getElementById('recentOrdersBody');
  if (!orders.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="color:#6c757d; padding:30px;">No orders yet</td></tr>`;
    return;
  }
  tbody.innerHTML = orders.map(o => `
    <tr>
      <td><span style="font-family:monospace; color:var(--brand)">${shortId(o._id)}</span></td>
      <td style="color:#6c757d">${(o.total || 0).toLocaleString()} EGP</td>
      <td>${orderStatusPill(o.status)}</td>
      <td>${pickupStatusPill(o.pickupStatus)}</td>
      <td style="color:#6c757d">${formatDate(o.createdAt)}</td>
      <td>
        <button class="btn-tbl btn-tbl-view" onclick="openOrderDetail('${escapeHtml(o._id)}')">
          <i class="bi bi-eye"></i> View
        </button>
      </td>
    </tr>`).join('');
}

// ════════════════════════════════════════
//  ORDERS SECTION
// ════════════════════════════════════════
async function loadAllOrders() {
  showTableLoading('orders', true);
  try {
    const res = await fetch(`${API_BASE}/api/orders-admin`).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      allOrders = data.orders || [];
    } else {
      allOrders = [];
      showToast('Could not load orders from server', 'error');
    }
    renderOrdersTable(allOrders);
  } catch (err) {
    console.error(err);
    showToast('Failed to load orders', 'error');
  } finally {
    showTableLoading('orders', false);
  }
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('ordersTableBody');
  const empty = document.getElementById('ordersEmptyState');
  const table = document.getElementById('ordersTable');

  if (!orders.length) {
    table.classList.add('d-none');
    empty.classList.remove('d-none');
    return;
  }
  table.classList.remove('d-none');
  empty.classList.add('d-none');

  tbody.innerHTML = orders.map(o => {
    const itemCount = (o.items || []).length;
    return `
      <tr>
        <td><span style="font-family:monospace; color:var(--brand)">${shortId(o._id)}</span></td>
        <td style="color:#6c757d">${itemCount} item${itemCount !== 1 ? 's' : ''}</td>
        <td style="font-weight:700; color:var(--text-color)">${(o.total || 0).toLocaleString()} EGP</td>
        <td>${orderStatusPill(o.status)}</td>
        <td>${pickupStatusPill(o.pickupStatus)}</td>
        <td style="color:#6c757d">${formatDate(o.createdAt)}</td>
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn-tbl btn-tbl-view" onclick="openOrderDetail('${escapeHtml(o._id)}')">
            <i class="bi bi-eye"></i>
          </button>
          ${o.pickupInfo ? `
          <button class="btn-tbl btn-tbl-truck" onclick="openPickupUpdate('${escapeHtml(o._id)}')">
            <i class="bi bi-truck"></i>
          </button>` : ''}
          ${o.status === 'Completed' ? `
          <button class="btn-tbl btn-tbl-deliver" onclick="markDelivered('${escapeHtml(o._id)}')">
            <i class="bi bi-house-check"></i> Deliver
          </button>` : ''}
        </td>
      </tr>`;
  }).join('');
}

function filterOrders() {
  const status = document.getElementById('orderStatusFilter').value;
  const search = document.getElementById('orderSearch').value.trim().toLowerCase();
  let filtered = allOrders;
  if (status) filtered = filtered.filter(o => o.status === status);
  if (search) filtered = filtered.filter(o => o._id.toLowerCase().includes(search));
  renderOrdersTable(filtered);
}

// ════════════════════════════════════════
//  ORDER DETAIL MODAL
// ════════════════════════════════════════
async function openOrderDetail(orderId) {
  const body = document.getElementById('orderDetailBody');
  body.innerHTML = `<div class="text-center py-4"><div class="spinner-border text-info"></div></div>`;
  orderDetailModal.show();

  try {
    const res  = await fetch(`${API_BASE}/api/orders/${orderId}`);
    const data = await res.json();
    if (!res.ok || !data.order) { body.innerHTML = '<p class="text-danger">Order not found</p>'; return; }
    const o = data.order;

    const itemsHtml = (o.items || []).map(it => `
      <div class="od-item">
        <img src="${it.imageUrl ? API_BASE + '/' + it.imageUrl : 'Assets/Images/product1.jpeg'}"
             onerror="this.src='Assets/Images/product1.jpeg'" alt="${escapeHtml(it.title || '')}">
        <div class="od-item-info">
          <div class="od-item-title">${escapeHtml(it.title || 'Product')}</div>
          <div class="od-item-meta">Size: ${escapeHtml(it.size || '—')} · Qty: ${it.quantity || 1}</div>
        </div>
        <div class="od-item-price">${((it.price || 0) * (it.quantity || 1)).toLocaleString()} EGP</div>
      </div>`).join('');

    const pickupHtml = o.pickupInfo ? `
      <div class="od-row"><span>Name</span><span>${escapeHtml(o.pickupInfo.name || '—')}</span></div>
      <div class="od-row"><span>Phone</span><span>${escapeHtml(o.pickupInfo.phone || '—')}</span></div>
      <div class="od-row"><span>Address</span><span>${escapeHtml([o.pickupInfo.street, o.pickupInfo.city, o.pickupInfo.gov].filter(Boolean).join(', '))}</span></div>
      <div class="od-row"><span>Pickup Date</span><span>${escapeHtml(o.pickupInfo.scheduledDate || '—')}</span></div>
      <div class="od-row"><span>Submitted</span><span>${formatDate(o.pickupInfo.submittedAt)}</span></div>
      <div class="od-row"><span>Status</span><span>${pickupStatusPill(o.pickupStatus)}</span></div>
    ` : `<p style="color:#6c757d; font-size:0.84rem;">No pickup info submitted yet.</p>`;

    body.innerHTML = `
      <div class="od-grid mb-3">
        <div class="od-section">
          <h6>Order Info</h6>
          <div class="od-row"><span>Order ID</span><span style="font-family:monospace;color:var(--brand)">${shortId(o._id)}</span></div>
          <div class="od-row"><span>Date</span><span>${formatDate(o.createdAt)}</span></div>
          <div class="od-row"><span>Status</span><span>${orderStatusPill(o.status)}</span></div>
          <div class="od-row"><span>Total</span><span style="font-weight:800;color:var(--brand)">${(o.total || 0).toLocaleString()} EGP</span></div>
        </div>
        <div class="od-section">
          <h6>Pickup Info</h6>
          ${pickupHtml}
        </div>
      </div>
      <div class="od-section">
        <h6>Items (${(o.items || []).length})</h6>
        <div class="od-items-list">${itemsHtml}</div>
      </div>
      ${o.status === 'Completed' ? `
      <div class="mt-3 d-flex gap-2">
        <button class="btn-tbl btn-tbl-deliver" onclick="markDelivered('${escapeHtml(o._id)}')">
          <i class="bi bi-house-check"></i> Mark as Delivered
        </button>
        ${o.pickupInfo ? `<button class="btn-tbl btn-tbl-truck" onclick="orderDetailModal.hide(); openPickupUpdate('${escapeHtml(o._id)}')">
          <i class="bi bi-truck"></i> Update Pickup Status
        </button>` : ''}
      </div>` : ''}
    `;
  } catch (err) {
    console.error(err);
    body.innerHTML = '<p class="text-danger">Failed to load order</p>';
  }
}

// ════════════════════════════════════════
//  MARK AS DELIVERED
// ════════════════════════════════════════
async function markDelivered(orderId) {
  if (!confirm('Mark this order as Delivered?')) return;
  try {
    const res  = await fetch(`${API_BASE}/api/orders/${orderId}/deliver`, { method: 'PUT' });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed', 'error'); return; }
    showToast('Order marked as Delivered ✅', 'success');
    allOrders = allOrders.map(o => o._id === orderId ? { ...o, status: 'Delivered' } : o);
    renderOrdersTable(allOrders);
    orderDetailModal.hide();
  } catch (err) {
    showToast('Network error', 'error');
  }
}

// ════════════════════════════════════════
//  PICKUP SECTION
// ════════════════════════════════════════
async function loadPickupOrders() {
  showTableLoading('pickup', true);
  try {
    const res = await fetch(`${API_BASE}/api/orders-admin`).catch(() => null);
    let orders = [];
    if (res && res.ok) {
      const data = await res.json();
      orders = data.orders || [];
    } else {
      orders = allOrders;
    }
    pickupOrders = orders.filter(o => o.pickupInfo);
    renderPickupTable(pickupOrders);
  } catch (err) {
    showToast('Failed to load pickup data', 'error');
  } finally {
    showTableLoading('pickup', false);
  }
}

function renderPickupTable(orders) {
  const tbody = document.getElementById('pickupTableBody');
  const empty = document.getElementById('pickupEmptyState');
  const table = document.getElementById('pickupTable');

  if (!orders.length) {
    table.classList.add('d-none');
    empty.classList.remove('d-none');
    return;
  }
  table.classList.remove('d-none');
  empty.classList.add('d-none');

  tbody.innerHTML = orders.map(o => {
    const pi = o.pickupInfo || {};
    const address = [pi.street, pi.city, pi.gov].filter(Boolean).join(', ') || '—';
    return `
      <tr>
        <td><span style="font-family:monospace; color:var(--brand)">${shortId(o._id)}</span></td>
        <td>
          <div style="font-weight:600">${escapeHtml(pi.name || '—')}</div>
          <div style="font-size:0.78rem; color:#6c757d">${escapeHtml(pi.phone || '—')}</div>
        </td>
        <td style="font-size:0.82rem; color:#6c757d; max-width:180px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">
          ${escapeHtml(address)}
        </td>
        <td style="color:#6c757d; font-size:0.82rem">${escapeHtml(pi.scheduledDate || '—')}</td>
        <td>${pickupStatusPill(o.pickupStatus)}</td>
        <td>
          <button class="btn-tbl btn-tbl-truck" onclick="openPickupUpdate('${escapeHtml(o._id)}')">
            <i class="bi bi-pencil-fill"></i> Update
          </button>
        </td>
      </tr>`;
  }).join('');
}

function filterPickups() {
  const status = document.getElementById('pickupStatusFilter').value;
  let filtered = pickupOrders;
  if (status) filtered = filtered.filter(o => o.pickupStatus === status);
  renderPickupTable(filtered);
}

// ════════════════════════════════════════
//  PICKUP UPDATE MODAL
// ════════════════════════════════════════
function openPickupUpdate(orderId) {
  currentPickupOrderId = orderId;
  pickupUpdateModal.show();
}

async function confirmPickupUpdate(newStatus) {
  if (!currentPickupOrderId) return;
  try {
    const res  = await fetch(`${API_BASE}/api/orders/${currentPickupOrderId}/pickup-status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || 'Failed', 'error'); return; }
    showToast(`Pickup status → ${newStatus} ✅`, 'success');
    pickupUpdateModal.hide();
    allOrders    = allOrders.map(o => o._id === currentPickupOrderId ? { ...o, pickupStatus: newStatus } : o);
    pickupOrders = pickupOrders.map(o => o._id === currentPickupOrderId ? { ...o, pickupStatus: newStatus } : o);
    renderPickupTable(pickupOrders);
    renderOrdersTable(allOrders);
  } catch (err) {
    showToast('Network error', 'error');
  }
}

// ════════════════════════════════════════
//  LISTINGS SECTION
// ════════════════════════════════════════
async function loadAllListings() {
  showTableLoading('listings', true);
  try {
    const res = await fetch(`${API_BASE}/api/listings-all`).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      allListings = data.listings || [];
    } else {
      const res2 = await fetch(`${API_BASE}/api/listings`);
      const data = await res2.json();
      allListings = data.listings || [];
    }
    renderListingsTable(allListings);
  } catch (err) {
    showToast('Failed to load listings', 'error');
  } finally {
    showTableLoading('listings', false);
  }
}

function renderListingsTable(listings) {
  const tbody = document.getElementById('listingsTableBody');
  const empty = document.getElementById('listingsEmptyState');
  const table = document.getElementById('listingsTable');

  if (!listings.length) {
    table.classList.add('d-none');
    empty.classList.remove('d-none');
    return;
  }
  table.classList.remove('d-none');
  empty.classList.add('d-none');

  tbody.innerHTML = listings.map(l => {
    const imgHtml = l.imageUrl
      ? `<img src="${API_BASE}/${escapeHtml(l.imageUrl)}" class="tbl-thumb" onerror="this.style.display='none'">`
      : `<div class="tbl-thumb-ph"><i class="bi bi-image"></i></div>`;
    return `
      <tr>
        <td><div class="tbl-img-wrap">${imgHtml}</div></td>
        <td><div class="tbl-name">${escapeHtml(l.title || '—')}</div></td>
        <td style="color:#6c757d">${escapeHtml(l.category || '—')}</td>
        <td style="font-weight:700; color:var(--brand)">${(l.price || 0).toLocaleString()} EGP</td>
        <td><span class="status-pill ${l.status === 'active' ? 'pill-active' : 'pill-sold'}">${escapeHtml(l.status || '—')}</span></td>
        <td style="color:#6c757d">${formatDate(l.createdAt)}</td>
      </tr>`;
  }).join('');
}

function filterListings() {
  const status = document.getElementById('listingStatusFilter').value;
  const search = document.getElementById('listingSearch').value.trim().toLowerCase();
  let filtered = allListings;
  if (status) filtered = filtered.filter(l => l.status === status);
  if (search) filtered = filtered.filter(l => (l.title || '').toLowerCase().includes(search));
  renderListingsTable(filtered);
}

// ════════════════════════════════════════
//  USERS SECTION
// ════════════════════════════════════════
async function loadAllUsers() {
  showTableLoading('users', true);
  try {
    const res = await fetch(`${API_BASE}/api/users-admin`).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      allUsers = data.users || [];
    } else {
      allUsers = [];
      showToast('Could not load users from server', 'error');
    }
    renderUsersTable(allUsers);
  } catch (err) {
    showToast('Failed to load users', 'error');
  } finally {
    showTableLoading('users', false);
  }
}

function renderUsersTable(users) {
  const tbody = document.getElementById('usersTableBody');
  const empty = document.getElementById('usersEmptyState');
  const table = document.getElementById('usersTable');

  if (!users.length) {
    table.classList.add('d-none');
    empty.classList.remove('d-none');
    return;
  }
  table.classList.remove('d-none');
  empty.classList.add('d-none');

  tbody.innerHTML = users.map(u => {
    const name = u.username || u.charityName || '—';
    return `
      <tr>
        <td style="font-weight:600">${escapeHtml(name)}</td>
        <td style="color:#6c757d">${escapeHtml(u.email || '—')}</td>
        <td><span class="status-pill ${u.accountType === 'charity' ? 'pill-charity' : 'pill-personal'}">${escapeHtml(u.accountType || '—')}</span></td>
        <td style="color:#6c757d">${escapeHtml(u.phone || '—')}</td>
        <td style="color:#6c757d">${formatDate(u.createdAt)}</td>
      </tr>`;
  }).join('');
}

function filterUsers() {
  const type   = document.getElementById('userTypeFilter').value;
  const search = document.getElementById('userSearch').value.trim().toLowerCase();
  let filtered = allUsers;
  if (type)   filtered = filtered.filter(u => u.accountType === type);
  if (search) filtered = filtered.filter(u =>
    (u.username || u.charityName || u.email || '').toLowerCase().includes(search)
  );
  renderUsersTable(filtered);
}

// ════════════════════════════════════════
//  DONATIONS SECTION
// ════════════════════════════════════════
async function loadAllDonations() {
  showTableLoading('donations', true);
  try {
    const res = await fetch(`${API_BASE}/api/donations-admin`).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      allDonations = data.donations || [];
    } else {
      allDonations = [];
      showToast('Could not load donations from server', 'error');
    }
    renderDonationsTable(allDonations);
  } catch (err) {
    showToast('Failed to load donations', 'error');
  } finally {
    showTableLoading('donations', false);
  }
}

function renderDonationsTable(donations) {
  const tbody = document.getElementById('donationsTableBody');
  const empty = document.getElementById('donationsEmptyState');
  const table = document.getElementById('donationsTable');

  if (!donations.length) {
    table.classList.add('d-none');
    empty.classList.remove('d-none');
    return;
  }
  table.classList.remove('d-none');
  empty.classList.add('d-none');

  const statusClass = {
    Pending:'pill-pending', Accepted:'pill-accepted', Rejected:'pill-rejected',
    PickupScheduled:'pill-pickup', Completed:'pill-completed', Cancelled:'pill-cancelled'
  };

  tbody.innerHTML = donations.map(d => `
    <tr>
      <td><span style="font-family:monospace; color:var(--brand)">${shortId(d._id)}</span></td>
      <td style="color:#6c757d">${escapeHtml(d.donor?.username || d.donor?.email || '—')}</td>
      <td style="color:#6c757d">${escapeHtml(d.charity?.charityName || '—')}</td>
      <td style="color:#6c757d">${(d.items || []).length} items</td>
      <td><span class="status-pill ${statusClass[d.status] || 'pill-none'}">${escapeHtml(d.status || '—')}</span></td>
      <td style="color:#6c757d">${formatDate(d.createdAt)}</td>
    </tr>`).join('');
}

function filterDonations() {
  const status = document.getElementById('donationStatusFilter').value;
  let filtered = allDonations;
  if (status) filtered = filtered.filter(d => d.status === status);
  renderDonationsTable(filtered);
}

// ════════════════════════════════════════
//  TABLE LOADING STATE
// ════════════════════════════════════════
function showTableLoading(section, show) {
  const el = document.getElementById(`${section}LoadingState`);
  if (el) el.classList.toggle('d-none', !show);
}

// مثال: الأدمن يضغط "Mark as Out for Delivery"
async function updateDeliveryStatus(orderId, status) {
  const res = await fetch(`http://localhost:3000/api/orders/${orderId}/delivery-status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }) // 'Processing' | 'OutForDelivery' | 'Delivered'
  });
  const data = await res.json();
  console.log(data.message);
}

// ════════════════════════════════════════
//  GLOBAL EXPORTS
// ════════════════════════════════════════
window.switchSection       = switchSection;
window.toggleSidebar       = toggleSidebar;
window.openOrderDetail     = openOrderDetail;
window.openPickupUpdate    = openPickupUpdate;
window.confirmPickupUpdate = confirmPickupUpdate;
window.markDelivered       = markDelivered;
window.loadAllOrders       = loadAllOrders;
window.loadPickupOrders    = loadPickupOrders;
window.loadAllListings     = loadAllListings;
window.loadAllUsers        = loadAllUsers;
window.loadAllDonations    = loadAllDonations;
window.filterOrders        = filterOrders;
window.filterPickups       = filterPickups;
window.filterListings      = filterListings;
window.filterUsers         = filterUsers;
window.filterDonations     = filterDonations;
window.buildRevenueChart   = buildRevenueChart;

// ════════════════════════════════════════
//  INIT
// ════════════════════════════════════════
document.addEventListener("DOMContentLoaded", () => {
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  if (!currentUser || !currentUser.isAdmin) {
    window.location.href = "Signin.html";
    return;
  }

  darkDefaults();
  orderDetailModal  = new bootstrap.Modal(document.getElementById('orderDetailModal'));
  pickupUpdateModal = new bootstrap.Modal(document.getElementById('pickupUpdateModal'));

  updateClock();
  setInterval(updateClock, 1000);

  loadOverview();

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
});