/**
 * Trang danh mục: quản lý nhóm hàng, đơn vị tính và kho/cửa hàng trên cùng một
 * trang (xem, thêm, sửa, ngừng hoạt động).
 */

import { requireAuth } from '../auth.js';
import { mountLayout, canManage } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import {
  activeBadge,
  confirmDialog,
  debounce,
  emptyRow,
  escapeHtml,
  formatDate,
  lockSubmitForm,
  openModal,
  closeModal,
  renderPagination,
  toast,
  showLoading,
} from '../ui.js';

const state = {
  profile: null,
  categoryPage: 1,
  unitPage: 1,
  locationPage: 1,
};

try {
  state.profile = await requireAuth();
  mountLayout(state.profile, {
    title: 'Quản trị danh mục',
    breadcrumb: 'Danh mục',
  });

  const editable = canManage(state.profile);
  if (editable) {
    ['category-create', 'unit-create', 'location-create'].forEach((id) => {
      document.getElementById(id)?.classList.remove('d-none');
    });
  } else {
    ['category-action-head', 'unit-action-head', 'location-action-head'].forEach(
      (id) => {
        const element = document.getElementById(id);
        if (element) element.classList.add('d-none');
      },
    );
  }

  await Promise.all([loadCategories(), loadUnits(), loadLocations()]);
  bindForms(editable);
  bindFilters();
} catch (error) {
  if (!['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.message)) {
    toast(error.message || 'Không thể mở trang danh mục', 'error');
  }
}

/* --------------------------------------------------------------------------
 * Nhóm hàng
 * -------------------------------------------------------------------------- */

async function loadCategories() {
  const search = document.getElementById('category-search').value.trim();
  const rows = document.getElementById('category-rows');
  showLoading(rows, 'Đang tải nhóm hàng…');

  try {
    const result = await api.get('/categories', {
      page: state.categoryPage,
      limit: 10,
      ...(search ? { search } : {}),
    });

    const editable = canManage(state.profile);
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(editable ? 4 : 3, 'Chưa có nhóm hàng');
    } else {
      rows.innerHTML = result.items
        .map(
          (item) => `<tr>
            <td><code>${item.id}</code></td>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td class="text-secondary">${escapeHtml(item.description || '—')}</td>
            ${editable ? `<td class="text-end">
              <button class="btn btn-outline-primary btn-icon me-1" type="button" data-category-edit="${item.id}" aria-label="Sửa nhóm hàng ${escapeHtml(item.name)}" title="Sửa">${icon('pencil')}</button>
              <button class="btn btn-outline-danger btn-icon" type="button" data-category-delete="${item.id}" aria-label="Xoá nhóm hàng ${escapeHtml(item.name)}" title="Xoá">${icon('trash-2')}</button>
            </td>` : ''}
          </tr>`,
        )
        .join('');
    }

    renderPagination(document.getElementById('category-pagination'), result.meta, (page) => {
      state.categoryPage = page;
      loadCategories();
    });

    if (editable) bindCategoryActions(result.items);
  } catch (error) {
    rows.innerHTML = emptyRow(4, error.message);
  }
}

function bindCategoryActions(items) {
  document.querySelectorAll('[data-category-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items.find((entry) => entry.id === Number(button.dataset.categoryEdit));
      if (!item) return;
      const form = document.getElementById('category-form');
      form.elements.id.value = item.id;
      form.elements.name.value = item.name;
      form.elements.description.value = item.description || '';
      openModal('category-modal');
    });
  });

  document.querySelectorAll('[data-category-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.categoryDelete);
      const item = items.find((entry) => entry.id === id);
      const unlock = lockSubmitForm(button.parentElement, button);
      if (!unlock) return;
      try {
        const yes = await confirmDialog({
          title: 'Xoá nhóm hàng',
          message: `Xoá nhóm hàng “${item?.name || ''}”? Danh mục đang được sản phẩm sử dụng có thể không thể xoá.`,
          confirmText: 'Xoá',
          variant: 'danger',
        });
        if (!yes) return;
        await api.delete(`/categories/${id}`);
        toast('Đã xoá nhóm hàng', 'success');
        await loadCategories();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        unlock();
      }
    });
  });
}

/* --------------------------------------------------------------------------
 * Đơn vị tính
 * -------------------------------------------------------------------------- */

async function loadUnits() {
  const search = document.getElementById('unit-search').value.trim();
  const rows = document.getElementById('unit-rows');
  showLoading(rows, 'Đang tải đơn vị tính…');

  try {
    const result = await api.get('/units', {
      page: state.unitPage,
      limit: 10,
      ...(search ? { search } : {}),
    });

    const editable = canManage(state.profile);
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(editable ? 4 : 3, 'Chưa có đơn vị tính');
    } else {
      rows.innerHTML = result.items
        .map((item) => `<tr>
          <td><code>${item.id}</code></td>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td class="text-secondary">${formatDate(item.createdAt)}</td>
          ${editable ? `<td class="text-end">
            <button class="btn btn-outline-primary btn-icon me-1" type="button" data-unit-edit="${item.id}" aria-label="Sửa đơn vị ${escapeHtml(item.name)}" title="Sửa">${icon('pencil')}</button>
            <button class="btn btn-outline-danger btn-icon" type="button" data-unit-delete="${item.id}" aria-label="Xoá đơn vị ${escapeHtml(item.name)}" title="Xoá">${icon('trash-2')}</button>
          </td>` : ''}
        </tr>`)
        .join('');
    }

    renderPagination(document.getElementById('unit-pagination'), result.meta, (page) => {
      state.unitPage = page;
      loadUnits();
    });

    if (editable) bindUnitActions(result.items);
  } catch (error) {
    rows.innerHTML = emptyRow(4, error.message);
  }
}

function bindUnitActions(items) {
  document.querySelectorAll('[data-unit-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items.find((entry) => entry.id === Number(button.dataset.unitEdit));
      if (!item) return;
      const form = document.getElementById('unit-form');
      form.elements.id.value = item.id;
      form.elements.name.value = item.name;
      openModal('unit-modal');
    });
  });

  document.querySelectorAll('[data-unit-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.unitDelete);
      const item = items.find((entry) => entry.id === id);
      const unlock = lockSubmitForm(button.parentElement, button);
      if (!unlock) return;
      try {
        const yes = await confirmDialog({
          title: 'Xoá đơn vị tính',
          message: `Xoá đơn vị tính “${item?.name || ''}”? Đơn vị đang dùng trong sản phẩm hoặc tồn kho có thể không thể xoá.`,
          confirmText: 'Xoá',
          variant: 'danger',
        });
        if (!yes) return;
        await api.delete(`/units/${id}`);
        toast('Đã xoá đơn vị tính', 'success');
        await loadUnits();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        unlock();
      }
    });
  });
}

/* --------------------------------------------------------------------------
 * Kho & cửa hàng
 * -------------------------------------------------------------------------- */

async function loadLocations() {
  const search = document.getElementById('location-search').value.trim();
  const type = document.getElementById('location-type').value;
  const rows = document.getElementById('location-rows');
  showLoading(rows, 'Đang tải kho/cửa hàng…');

  try {
    const result = await api.get('/locations', {
      page: state.locationPage,
      limit: 10,
      ...(search ? { search } : {}),
      ...(type ? { type } : {}),
    });

    const editable = canManage(state.profile);
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(editable ? 7 : 6, 'Chưa có kho/cửa hàng');
    } else {
      rows.innerHTML = result.items
        .map((item) => `<tr>
          <td><code>${escapeHtml(item.code)}</code></td>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td>${item.type === 'WAREHOUSE'
            ? '<span class="erp-badge erp-badge--blue">Kho trung tâm</span>'
            : '<span class="erp-badge erp-badge--teal">Cửa hàng</span>'}</td>
          <td class="text-secondary">${escapeHtml(item.address || '—')}</td>
          <td>${escapeHtml(item.phone || '—')}</td>
          <td>${activeBadge(item.isActive)}</td>
          ${editable ? `<td class="text-end">
            <button class="btn btn-outline-primary btn-icon me-1" type="button" data-location-edit="${item.id}" aria-label="Sửa địa điểm ${escapeHtml(item.code)}" title="Sửa">${icon('pencil')}</button>
            <button class="btn btn-outline-danger btn-icon" type="button" data-location-delete="${item.id}" aria-label="Xoá địa điểm ${escapeHtml(item.code)}" title="Xoá">${icon('trash-2')}</button>
          </td>` : ''}
        </tr>`)
        .join('');
    }

    renderPagination(document.getElementById('location-pagination'), result.meta, (page) => {
      state.locationPage = page;
      loadLocations();
    });

    if (editable) bindLocationActions(result.items);
  } catch (error) {
    rows.innerHTML = emptyRow(7, error.message);
  }
}

function bindLocationActions(items) {
  document.querySelectorAll('[data-location-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items.find((entry) => entry.id === Number(button.dataset.locationEdit));
      if (!item) return;
      const form = document.getElementById('location-form');
      form.elements.id.value = item.id;
      form.elements.code.value = item.code;
      form.elements.name.value = item.name;
      form.elements.type.value = item.type;
      form.elements.address.value = item.address || '';
      form.elements.phone.value = item.phone || '';
      form.elements.isActive.checked = item.isActive;
      openModal('location-modal');
    });
  });

  document.querySelectorAll('[data-location-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.locationDelete);
      const item = items.find((entry) => entry.id === id);
      const unlock = lockSubmitForm(button.parentElement, button);
      if (!unlock) return;
      try {
        const yes = await confirmDialog({
          title: 'Xoá kho/cửa hàng',
          message: `Xoá địa điểm “${item?.name || ''}”? Dữ liệu tồn kho hoặc nghiệp vụ liên quan có thể ngăn việc xoá.`,
          confirmText: 'Xoá',
          variant: 'danger',
        });
        if (!yes) return;
        await api.delete(`/locations/${id}`);
        toast('Đã xoá kho/cửa hàng', 'success');
        await loadLocations();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        unlock();
      }
    });
  });
}

/* --------------------------------------------------------------------------
 * Form CRUD
 * -------------------------------------------------------------------------- */

function bindForms(editable) {
  if (!editable) return;

  document.getElementById('category-create').addEventListener('click', () => {
    const form = document.getElementById('category-form');
    form.reset();
    form.elements.id.value = '';
    openModal('category-modal');
  });

  document.getElementById('category-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const body = { name: form.elements.name.value.trim(), description: form.elements.description.value.trim() || undefined };
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      if (id) await api.patch(`/categories/${id}`, body);
      else await api.post('/categories', body);
      toast(id ? 'Đã cập nhật nhóm hàng' : 'Đã thêm nhóm hàng', 'success');
      closeModal('category-modal');
      await loadCategories();
    } catch (error) {
      toast(error.message, 'error');
    } finally { unlock(); }
  });

  document.getElementById('unit-create').addEventListener('click', () => {
    const form = document.getElementById('unit-form');
    form.reset();
    form.elements.id.value = '';
    openModal('unit-modal');
  });

  document.getElementById('unit-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const body = { name: form.elements.name.value.trim() };
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      if (id) await api.patch(`/units/${id}`, body);
      else await api.post('/units', body);
      toast(id ? 'Đã cập nhật đơn vị tính' : 'Đã thêm đơn vị tính', 'success');
      closeModal('unit-modal');
      await loadUnits();
    } catch (error) {
      toast(error.message, 'error');
    } finally { unlock(); }
  });

  document.getElementById('location-create').addEventListener('click', () => {
    const form = document.getElementById('location-form');
    form.reset();
    form.elements.id.value = '';
    form.elements.type.value = 'WAREHOUSE';
    form.elements.isActive.checked = true;
    openModal('location-modal');
  });

  document.getElementById('location-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const body = {
      code: form.elements.code.value.trim(),
      name: form.elements.name.value.trim(),
      type: form.elements.type.value,
      address: form.elements.address.value.trim() || undefined,
      phone: form.elements.phone.value.trim() || undefined,
      isActive: form.elements.isActive.checked,
    };
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      if (id) await api.patch(`/locations/${id}`, body);
      else await api.post('/locations', body);
      toast(id ? 'Đã cập nhật địa điểm' : 'Đã thêm địa điểm', 'success');
      closeModal('location-modal');
      await loadLocations();
    } catch (error) {
      toast(error.message, 'error');
    } finally { unlock(); }
  });
}

/* --------------------------------------------------------------------------
 * Bộ lọc
 * -------------------------------------------------------------------------- */

function bindFilters() {
  document.getElementById('category-search').addEventListener(
    'input',
    debounce(() => {
      state.categoryPage = 1;
      loadCategories();
    }, 300),
  );

  document.getElementById('unit-search').addEventListener(
    'input',
    debounce(() => {
      state.unitPage = 1;
      loadUnits();
    }, 300),
  );

  document.getElementById('location-search').addEventListener(
    'input',
    debounce(() => {
      state.locationPage = 1;
      loadLocations();
    }, 300),
  );

  document.getElementById('location-type').addEventListener('change', () => {
    state.locationPage = 1;
    loadLocations();
  });
}
