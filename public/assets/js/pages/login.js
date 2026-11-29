/**
 * Xử lý trang đăng nhập: gửi thông tin đăng nhập, hiển thị lỗi và chuyển về trang
 * mặc định đúng với vai trò của người dùng.
 */

import { api } from '../api.js';
import { homePathFor } from '../auth.js';
import { hydrateIcons, icon } from '../icons.js';
import { escapeHtml } from '../ui.js';

// Bơm icon SVG cho các chỗ đánh dấu data-erp-icon trong HTML.
// Phải dùng hydrateIcons thay vì tự chèn: hàm này còn gắn class erp-icon-slot,
// nhờ đó CSS mới định vị được icon tuyệt đối bên trong ô nhập.
hydrateIcons(document);

const form = document.getElementById('login-form');
const submit = document.getElementById('login-submit');
const errorBox = document.getElementById('login-error');
const passwordInput = document.getElementById('password');
const toggleButton = document.getElementById('toggle-password');

function showError(message) {
  errorBox.innerHTML = `${icon('alert-triangle', { className: 'erp-icon--sm me-1' })}${escapeHtml(
    message,
  )}`;
  errorBox.classList.remove('d-none');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('d-none');
}

async function login(username, password) {
  clearError();
  submit.disabled = true;
  submit.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Đang đăng nhập…';

  try {
    const result = await api.post('/auth/login', { username, password });
    const next = new URLSearchParams(window.location.search).get('next');
    // Nhân viên bán hàng vào thẳng quầy bán; các vai trò khác vào tổng quan.
    const fallback = homePathFor(result?.user);
    const safeNext = next?.startsWith('/') ? next : fallback;
    window.location.replace(safeNext);
  } catch (error) {
    showError(error?.message || 'Đăng nhập thất bại');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Đăng nhập';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.checkValidity()) {
    form.classList.add('was-validated');
    return;
  }
  const formData = new FormData(form);
  login(String(formData.get('username') || '').trim(), String(formData.get('password') || ''));
});

// Tài khoản demo: bấm để điền nhanh form.
document.querySelectorAll('[data-user][data-pass]').forEach((button) => {
  button.addEventListener('click', () => {
    document.getElementById('username').value = button.dataset.user;
    passwordInput.value = button.dataset.pass;
    clearError();
    document.getElementById('username').focus();
  });
});

// Hiện/ẩn mật khẩu.
toggleButton.addEventListener('click', () => {
  const visible = passwordInput.type === 'text';
  passwordInput.type = visible ? 'password' : 'text';
  toggleButton.innerHTML = icon(visible ? 'eye' : 'eye-off');
  toggleButton.setAttribute('aria-label', visible ? 'Hiện mật khẩu' : 'Ẩn mật khẩu');
});

// Nếu đã có cookie hợp lệ, profile sẽ tự chuyển sang trang phù hợp với vai trò.
try {
  const profile = await api.get('/auth/profile');
  if (profile?.id) window.location.replace(homePathFor(profile));
} catch {
  // Chưa đăng nhập: ở lại trang login.
}