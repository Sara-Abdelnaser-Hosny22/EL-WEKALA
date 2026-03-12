// ====== LABEL ANIMATION ======
const inputs = document.querySelectorAll('.form-group input');

inputs.forEach(input => {
  const label = input.parentNode.querySelector('label');
  input.addEventListener('focus', () => label.classList.add('active'));
  input.addEventListener('blur', () => {
    if (input.value === '') label.classList.remove('active');
  });
});

// ====== SHOW / HIDE PASSWORD ======
document.querySelectorAll('.input-wrapper .fa-eye-slash, .input-wrapper .fa-eye').forEach(icon => {
  icon.addEventListener('click', () => {
    const input = icon.parentNode.querySelector('input');
    if (input.type === 'password') {
      input.type = 'text';
      icon.classList.replace('fa-eye-slash', 'fa-eye');
    } else {
      input.type = 'password';
      icon.classList.replace('fa-eye', 'fa-eye-slash');
    }
  });
});

// ====== FORM & VALIDATION & LOGIN ======
const form = document.querySelector('.login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

function getErrorSpan(input) {
  return input.closest('.input-wrapper').querySelector('.error-message');
}

function clearErrors() {
  document.querySelectorAll('.error-message').forEach(span => {
    span.textContent = '';
  });
}

// ====== REDIRECT BASED ON ACCOUNT TYPE ======
function redirectAfterLogin(user) {
  if (user.isAdmin) {
    window.location.href = 'Admin_Dashboard.html';
  } else if (user.accountType === 'charity') {
    window.location.href = 'Home_Charity.html';
  } else {
    window.location.href = 'Home.html';
  }
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();
  clearErrors();

  const email    = emailInput.value.trim();
  const password = passwordInput.value.trim();

  let valid = true;

  if (!email) {
    getErrorSpan(emailInput).textContent = 'Email is required';
    valid = false;
  } else {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      getErrorSpan(emailInput).textContent = 'Please enter a valid email address';
      valid = false;
    }
  }

  if (!password) {
    getErrorSpan(passwordInput).textContent = 'Password is required';
    valid = false;
  }

  if (!valid) return;

  // ====== CHECK ADMIN FIRST ======
  try {
    const adminRes = await fetch('http://localhost:3000/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (adminRes.ok) {
      const adminData = await adminRes.json();
      // حفظ بيانات الأدمن في localStorage
      localStorage.setItem('user', JSON.stringify(adminData.admin));
      redirectAfterLogin(adminData.admin);
      return;
    }
  } catch (err) {
    // لو فشل الـ admin check، كمّل على الـ signin العادي
  }

  // ====== CALL BACKEND SIGNIN API (normal users) ======
  try {
    const res = await fetch('http://localhost:3000/api/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      getErrorSpan(passwordInput).textContent = data.message || 'Login failed. Please try again.';
      return;
    }

    if (data.user) {
      localStorage.setItem('user', JSON.stringify(data.user));
    }

    redirectAfterLogin(data.user);

  } catch (err) {
    console.error(err);
    getErrorSpan(passwordInput).textContent = 'Unable to connect to the server. Please try again later.';
  }
});