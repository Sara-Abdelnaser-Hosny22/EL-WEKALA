// ====== TABS (Personal / Charity) ======
const tabs = document.querySelectorAll('.tab');
const personalForm = document.querySelector('.personal-form');
const charityForm = document.querySelector('.charity-form');

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    if (tab.dataset.target === 'charity') {
      if (personalForm) personalForm.style.display = 'none';
      if (charityForm) charityForm.style.display = 'block';
    } else {
      if (charityForm) charityForm.style.display = 'none';
      if (personalForm) personalForm.style.display = 'block';
    }
  });
});

// ====== FLOATING LABELS ======
const inputs = document.querySelectorAll('.form-group input');
inputs.forEach(input => {
  const label = input.closest('.form-group').querySelector('label');
  input.addEventListener('focus', () => label.classList.add('active'));
  input.addEventListener('blur', () => {
    if (input.value === '') label.classList.remove('active');
  });
});

// ====== FILE INPUT (CHARITY LICENSE) ======
const fileInput = document.getElementById('charityLicenses');
if (fileInput) {
  const fileLabel = fileInput.closest('.form-group').querySelector('label');
  const filePlaceholder = document.querySelector('.file-placeholder');

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      fileLabel.classList.add('active');
      if (filePlaceholder) filePlaceholder.textContent = `📄 ${fileInput.files[0].name}`;
    } else {
      fileLabel.classList.remove('active');
      if (filePlaceholder) filePlaceholder.textContent = 'Upload your charity documents';
    }
  });
}

// ====== PASSWORD SHOW / HIDE ======
document.querySelectorAll('.form-group .fa-eye-slash, .form-group .fa-eye').forEach(icon => {
  icon.addEventListener('click', () => {
    const input = icon.parentNode.querySelector('input');
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      icon.classList.replace('fa-eye-slash', 'fa-eye');
    } else {
      input.type = 'password';
      icon.classList.replace('fa-eye', 'fa-eye-slash');
    }
  });
});

// ====== ERROR MESSAGE HELPER ======
function showError(input, message) {
  const error = document.createElement('div');
  error.className = 'error-msg';
  error.style.color = 'red';
  error.style.fontSize = '12px';
  error.style.marginTop = '4px';
  error.textContent = message;
  input.parentNode.appendChild(error);
}

// ====== SUCCESS NOTIFICATION ======
function showSuccess(message) {
  const existing = document.querySelector('.success-notification');
  if (existing) existing.remove();

  const notification = document.createElement('div');
  notification.className = 'success-notification';
  notification.innerHTML = `
    <div class="success-icon"><i class="fas fa-check-circle"></i></div>
    <div class="success-text">${message}</div>
  `;

  Object.assign(notification.style, {
    position: 'fixed', bottom: '30px', right: '30px',
    transform: 'translateX(120px)',
    background: 'linear-gradient(135deg, #62BFD0 0%, #A3E1F7 100%)',
    color: 'white', padding: '16px 28px', borderRadius: '14px',
    boxShadow: '0 10px 40px rgba(98,191,208,0.45)',
    display: 'flex', alignItems: 'center', gap: '12px',
    fontSize: '15px', fontWeight: '600', zIndex: '9999',
    transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.4s ease',
    opacity: '0', whiteSpace: 'nowrap',
  });

  document.body.appendChild(notification);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      notification.style.transform = 'translateX(0)';
      notification.style.opacity = '1';
    });
  });
  setTimeout(() => {
    notification.style.transform = 'translateX(120px)';
    notification.style.opacity = '0';
  }, 2000);
}

// ====== FORM VALIDATION ======
function validateForm(formSelector) {
  const form = document.querySelector(formSelector);
  if (!form) return;
  const inputs = form.querySelectorAll('input, select, textarea');

  form.addEventListener('submit', function (e) {
    let valid = true;
    form.querySelectorAll('.error-msg').forEach(el => el.remove());

    inputs.forEach(input => {
      const value = input.value.trim();
      if (input.hasAttribute('required') && !value) { showError(input, "This field is required"); valid = false; }
      if (input.type === 'email' && value) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { showError(input, "Please enter a valid email address"); valid = false; }
      }
      if (input.type === 'tel' && value) {
        if (input.id === 'phone' && !/^01[0-9]{9}$/.test(value)) {
          showError(input, "Phone number must start with 01 and contain 11 digits"); valid = false;
        } else if (input.id === 'charityPhone' && !/^(01[0-9]{9}|\d{7,8})$/.test(value)) {
          showError(input, "Please enter a valid phone number"); valid = false;
        }
      }
      if (input.type === 'file' && input.hasAttribute('required') && input.files.length === 0) {
        showError(input, "Please upload a file"); valid = false;
      }
    });

    const password = form.querySelector('#password, #charityPassword');
    const confirm  = form.querySelector('#confirmPassword, #charityConfirmPassword');
    if (password && password.value && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{6,}$/.test(password.value)) {
      showError(password, "Password must be at least 6 characters and include uppercase, lowercase, a number, and a symbol");
      valid = false;
    }
    if (password && confirm && password.value !== confirm.value) {
      showError(confirm, "Passwords do not match"); valid = false;
    }
    if (!valid) e.preventDefault();
  });
}

validateForm('.personal-form');
validateForm('.charity-form');

// ====== PERSONAL FORM — BACKEND ======
if (personalForm) {
  personalForm.addEventListener('submit', async function (e) {
    if (e.defaultPrevented) return;
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const email    = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();
    const phone    = document.getElementById('phone').value.trim();

    try {
      const res  = await fetch('http://localhost:3000/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountType: 'personal', username, email, password, phone })
      });
      const data = await res.json();
      if (!res.ok) { alert(data.message || 'An error occurred.'); return; }

      // ✅ بنحفظ اليوزر ثم نوجهه للـ Signin
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
      showSuccess('Account created! Please sign in.');
      setTimeout(() => { window.location.href = 'Signin.html'; }, 2200);

    } catch (err) {
      console.error(err);
      alert('There was a problem connecting to the server.');
    }
  });
}

// ====== CHARITY FORM — BACKEND ======
if (charityForm) {
  charityForm.addEventListener('submit', async function (e) {
    if (e.defaultPrevented) return;
    e.preventDefault();

    const charityName    = document.getElementById('charityName').value.trim();
    const charityEmail   = document.getElementById('charityEmail').value.trim();
    const charityPassword = document.getElementById('charityPassword').value.trim();
    const charityPhone   = document.getElementById('charityPhone').value.trim();
    const charityAddress = document.getElementById('charityAddress').value.trim();
    const charityWebsite = document.getElementById('charityWebsite').value.trim();
    const charityLicensesInput = document.getElementById('charityLicenses');

    const formData = new FormData();
    formData.append('charityName', charityName);
    formData.append('charityEmail', charityEmail);
    formData.append('password', charityPassword);
    formData.append('phone', charityPhone);
    formData.append('charityAddress', charityAddress);
    formData.append('charityWebsite', charityWebsite);
    if (charityLicensesInput?.files[0]) formData.append('charityLicense', charityLicensesInput.files[0]);

    try {
      const res  = await fetch('http://localhost:3000/api/signup/charity', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) { alert(data.message || 'An error occurred.'); return; }

      // ✅ بنحفظ اليوزر ثم نوجهه للـ Signin
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
      showSuccess('Charity account created! Please sign in. 🎉');
      setTimeout(() => { window.location.href = 'Signin.html'; }, 2200);

    } catch (err) {
      console.error(err);
      alert('There was a problem connecting to the server.');
    }
  });
}