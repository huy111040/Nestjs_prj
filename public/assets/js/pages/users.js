/**
 * Trang người dùng: danh sách tài khoản, form thêm/sửa và gán địa điểm theo vai
 * trò (ẩn ô chọn với ADMIN, bắt buộc chọn kho với WAREHOUSE_MANAGER).
 */

import { requireAuth } from '../auth.js';
import { mountLayout } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import {
  activeBadge,
  confirmDialog,
  debounce,
  emptyRow,
  escapeHtml,
  roleBadge,
  closeModal,
  lockSubmitForm,
  openModal,
  renderPagination,
  toast,
  showLoading,
} from '../ui.js';

let profile;
let locations = [];
let page = 1;

try {
  profile = await requireAuth(['ADMIN']);
  mountLayout(profile, { title: 'Người dùng', breadcrumb: 'Quản trị / Người dùng' });
  await loadLocations();
  await loadUsers();
  bindFilters();
  bindForm();
} catch (error) {
  if (!['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.message)) {
    toast(error.message || 'Không thể mở trang người dùng', 'error');
  }
}

async function loadLocations() {
  const result = await api.get('/locations', { limit: 100, isActive: true });
  locations = result.items || [];
  const select = document.getElementById('user-location');
  select.innerHTML = '<option value="">Không gán địa điểm</option>' + locations
    .map((item) => `<option value="${item.id}" data-type="${item.type}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`)
    .join('');
}

async function loadUsers() {
  const rows = document.getElementById('user-rows');
  showLoading(rows, 'Đang tải người dùng…');
  const search = document.getElementById('user-search').value.trim();
  const role = document.getElementById('user-role').value;

  try {
    const result = await api.get('/users', {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(role ? { role } : {}),
    });

    if (!result.items?.length) {
      rows.innerHTML = emptyRow(6, 'Chưa có người dùng');
    } else {
      rows.innerHTML = result.items.map((item) => {
        const canDelete = item.id !== profile.id;
        return `<tr>
          <td><strong>${escapeHtml(item.username)}</strong></td>
          <td>${escapeHtml(item.fullName)}</td>
          <td>${roleBadge(item.role)}</td>
          <td>${item.location ? escapeHtml(item.location.name) : '<span class="text-secondary">—</span>'}</td>
          <td>${activeBadge(item.isActive)}</td>
          <td class="text-end">
            <button class="btn btn-outline-primary btn-icon me-1" type="button" data-user-edit="${item.id}" aria-label="Sửa tài khoản ${escapeHtml(item.username)}" title="Sửa">${icon('pencil')}</button>
            ${canDelete ? `<button class="btn btn-outline-danger btn-icon" type="button" data-user-delete="${item.id}" aria-label="Xoá tài khoản ${escapeHtml(item.username)}" title="Xoá">${icon('trash-2')}</button>` : ''}
          </td>
        </tr>`;
      }).join('');
    }

    renderPagination(document.getElementById('user-pagination'), result.meta, (target) => {
      page = target;
      loadUsers();
    });
    bindRowActions(result.items);
  } catch (error) {
    rows.innerHTML = emptyRow(6, error.message);
  }
}

function bindRowActions(items) {
  document.querySelectorAll('[data-user-edit]').forEach((button) => {
    button.addEventListener('click', () => openUserForm(items.find((item) => item.id === Number(button.dataset.userEdit))));
  });

  document.querySelectorAll('[data-user-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.userDelete);
      if (id === profile.id) {
        toast('Không thể xoá chính tài khoản đang đăng nhập', 'warning');
        return;
      }
      const item = items.find((entry) => entry.id === id);
      const unlock = lockSubmitForm(button.parentElement, button);
      if (!unlock) return;
      try {
        const yes = await confirmDialog({
          title: 'Xoá người dùng',
          message: `Xoá tài khoản “${item?.username || ''}”? Hành động này không thể hoàn tác.`,
          confirmText: 'Xoá',
          variant: 'danger',
        });
        if (!yes) return;
        await api.delete(`/users/${id}`);
        toast('Đã xoá người dùng', 'success');
        await loadUsers();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        unlock();
      }
    });
  });
}

function setPasswordVisibility(visible) {
  const input = document.getElementById('user-password');
  const toggle = document.getElementById('user-password-toggle');
  if (!input || !toggle) return;
  input.type = visible ? 'text' : 'password';
  toggle.innerHTML = icon(visible ? 'eye-off' : 'eye');
  const label = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
  toggle.setAttribute('aria-label', label);
  toggle.setAttribute('title', label);
  toggle.setAttribute('aria-pressed', String(visible));
}

function openUserForm(item) {
  const form = document.getElementById('user-form');
  form.reset();
  setPasswordVisibility(false);
  form.elements.id.value = '';
  form.elements.username.readOnly = false;
  form.elements.password.required = true;
  document.getElementById('password-hint').textContent = '(bắt buộc, tối thiểu 6 ký tự)';
  form.elements.isActive.checked = true;
  syncLocationRole();

  if (item) {
    form.elements.id.value = item.id;
    form.elements.username.value = item.username;
    form.elements.username.readOnly = true;
    form.elements.fullName.value = item.fullName;
    form.elements.role.value = item.role;
    form.elements.locationId.value = item.locationId || '';
    form.elements.isActive.checked = item.isActive;
    form.elements.password.required = false;
    document.getElementById('password-hint').textContent = '(để trống nếu không đổi mật khẩu)';
  }

  syncLocationRole();
  openModal('user-modal');
}

// Điều chỉnh danh sách địa điểm theo vai trò để tránh gán cửa hàng cho kho hoặc ngược lại.
// Backend vẫn bắt buộc STORE_MANAGER/STORE_STAFF phải có cửa hàng, WAREHOUSE_MANAGER
// phải có kho (multi-warehouse) và ADMIN không được gán địa điểm.
function syncLocationRole() {
  const role = document.getElementById('user-modal-role').value;
  const select = document.getElementById('user-location');
  const hint = document.getElementById('location-hint');

  [...select.options].forEach((option) => {
    if (!option.value) {
      // WAREHOUSE_MANAGER bắt buộc chọn kho nên không được để trống.
      option.hidden = role === 'WAREHOUSE_MANAGER';
      return;
    }
    const type = option.dataset.type;
    if (role === 'ADMIN') option.hidden = true;
    if (role === 'WAREHOUSE_MANAGER') option.hidden = type !== 'WAREHOUSE';
    if (role === 'STORE_MANAGER' || role === 'STORE_STAFF') option.hidden = type !== 'STORE';
  });

  if (role === 'ADMIN') {
    select.value = '';
    select.disabled = true;
    select.required = false;
    hint.textContent = 'Quản trị viên không gán địa điểm.';
  } else if (role === 'WAREHOUSE_MANAGER') {
    select.disabled = false;
    select.required = true;
    hint.textContent = 'Bắt buộc chọn kho mà tài khoản sẽ quản lý.';
  } else if (role === 'STORE_MANAGER') {
    select.disabled = false;
    select.required = true;
    hint.textContent = 'Bắt buộc chọn một cửa hàng.';
  } else if (role === 'STORE_STAFF') {
    select.disabled = false;
    select.required = true;
    hint.textContent = 'Bắt buộc chọn cửa hàng mà nhân viên làm việc.';
  } else {
    select.disabled = false;
    select.required = false;
    hint.textContent = 'Có thể gán kho trung tâm; bỏ trống nếu chưa xác định.';
  }
}

function bindForm() {
  document.getElementById('user-create').addEventListener('click', () => openUserForm(null));
  document.getElementById('user-modal-role').addEventListener('change', syncLocationRole);
  document.getElementById('user-password-toggle')?.addEventListener('click', () => {
    const input = document.getElementById('user-password');
    setPasswordVisibility(input?.type !== 'text');
  });

  document.getElementById('user-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const role = form.elements.role.value;
    const locationId = !form.elements.locationId.disabled && form.elements.locationId.value
      ? Number(form.elements.locationId.value)
      : null;

    if ((role === 'STORE_MANAGER' || role === 'STORE_STAFF' || role === 'WAREHOUSE_MANAGER') && !locationId) {
      toast(
        role === 'STORE_STAFF'
          ? 'Nhân viên cửa hàng bắt buộc được gán vào một cửa hàng'
          : role === 'WAREHOUSE_MANAGER'
            ? 'Quản lý kho phải được gán kho'
            : 'Quản lý cửa hàng bắt buộc được gán vào một cửa hàng',
        'warning',
      );
      return;
    }

    const body = {
      fullName: form.elements.fullName.value.trim(),
      role,
      locationId,
      isActive: form.elements.isActive.checked,
    };

    if (!id) {
      body.username = form.elements.username.value.trim();
      body.password = form.elements.password.value;
    } else if (form.elements.password.value) {
      body.password = form.elements.password.value;
    }

    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      if (id) await api.patch(`/users/${id}`, body);
      else await api.post('/users', body);
      toast(id ? 'Đã cập nhật người dùng' : 'Đã thêm người dùng', 'success');
      closeModal('user-modal');
      await loadUsers();
    } catch (error) {
      toast(error.message, 'error');
    } finally { unlock(); }
  });
}

function bindFilters() {
  document.getElementById('user-search').addEventListener('input', debounce(() => {
    page = 1;
    loadUsers();
  }, 300));
  document.getElementById('user-role').addEventListener('change', () => { page = 1; loadUsers(); });
}
