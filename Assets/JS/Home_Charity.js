/* ═══════════════════════════════════════
   HOME_CHARITY.JS — EL-WEKALA
═══════════════════════════════════════ */
const API_BASE = 'http://localhost:3000';

function escapeHtml(s) { return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }
function getCurrentUser() { try { return JSON.parse(localStorage.getItem('user')); } catch(e) { return null; } }
function isCharity(u) { return u && u.accountType === 'charity'; }
function getNotifKey() { const u = getCurrentUser(); return u ? `notifications_${u.email||u._id}` : null; }

function guardCharity() {
  const u = getCurrentUser();
  if (!u) { window.location.href = 'Signin.html'; return false; }
  if (!isCharity(u)) { window.location.href = 'Home.html'; return false; }
  return true;
}

// ── Auth Area ──
function renderAuthArea() {
  const area = document.getElementById('authArea'); if (!area) return;
  const u = getCurrentUser();
  if (!u) { area.innerHTML = `<a href="Signin.html" class="btn btn-join">Join Us</a>`; return; }
  const name = u.charityName || u.username || u.email;
  authArea.innerHTML = `
    <div class="dropdown">
      <button class="btn btn-profile dropdown-toggle" data-bs-toggle="dropdown">
        <i class="bi bi-person-circle"></i> ${escapeHtml(name)}
      </button>
      <ul class="dropdown-menu dropdown-menu-end profile-dropdown">
        <li><a class="dropdown-item" href="My_Profile.html"><i class="bi bi-person"></i><span>My Profile</span></a></li>
        <li><a class="dropdown-item" href="My_Donations_Charity.html"><i class="bi bi-heart"></i><span>My Donations</span></a></li>
        <li><a class="dropdown-item" href="Settings_Charity.html"><i class="bi bi-gear"></i><span>Settings</span></a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item signout-item" onclick="logout()"><i class="bi bi-box-arrow-right"></i><span>Sign Out</span></button></li>
      </ul>
    </div>`;
}

function logout() { localStorage.removeItem('user'); window.location.href = 'Signin.html'; }

// ── Notifications ──
function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (d < 60) return 'Just now';
  if (d < 3600) return `${Math.floor(d/60)}m ago`;
  if (d < 86400) return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
}
function renderNotifications() {
  const key = getNotifKey();
  const listEl = document.getElementById('notifList');
  const countEl = document.getElementById('notifCount');
  if (!listEl || !countEl) return;
  const notifs = key ? (JSON.parse(localStorage.getItem(key)) || []) : [];
  countEl.textContent = notifs.filter(n => !n.read).length;
  countEl.classList.remove('d-none');
  if (!notifs.length) { listEl.innerHTML = `<li class="notif-empty"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications yet</li>`; return; }
  listEl.innerHTML = notifs.map(n => `
    <li class="notif-item ${n.read?'':'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-icon"><i class="bi ${escapeHtml(n.icon||'bi-bell')}"></i></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.title)}</div>
        <div class="notif-text">${escapeHtml(n.text)}</div>
        <div class="notif-time">${timeAgo(n.time)}</div>
      </div>
      <button class="notif-delete-btn" onclick="event.stopPropagation();deleteNotification(${n.id})"><i class="bi bi-x-lg"></i></button>
    </li>`).join('');
}
function markNotifRead(id) { const k=getNotifKey(); if(!k)return; localStorage.setItem(k,JSON.stringify((JSON.parse(localStorage.getItem(k))||[]).map(n=>n.id===id?{...n,read:true}:n))); renderNotifications(); }
function deleteNotification(id) { const k=getNotifKey(); if(!k)return; localStorage.setItem(k,JSON.stringify((JSON.parse(localStorage.getItem(k))||[]).filter(n=>n.id!==id))); renderNotifications(); }
function clearAllNotifications() { const k=getNotifKey(); if(!k)return; localStorage.setItem(k,'[]'); renderNotifications(); }

window.logout=logout; window.clearAllNotifications=clearAllNotifications;
window.markNotifRead=markNotifRead; window.deleteNotification=deleteNotification;

document.addEventListener('DOMContentLoaded', () => {
  if (!guardCharity()) return;
  renderAuthArea();
  renderNotifications();
  const u = getCurrentUser();
  const yearEl = document.getElementById('year'); if (yearEl) yearEl.textContent = new Date().getFullYear();
  const nf = document.getElementById('newsletterForm');
  if (nf) nf.addEventListener('submit', e => { e.preventDefault(); const m=document.getElementById('newsletterMsg'); if(m){m.textContent='✅ Subscribed!'; m.style.color='green';} });
});