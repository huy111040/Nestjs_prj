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
  rulePage: 1,
};

try {
  state.profile = await requireAuth();
  mountLayout(state.profile, {
    title: 'Quản trị danh mục',
    breadcrumb: 'Danh mục',
  });

  const editable = canManage(state.profile);
  if (editable) {
    ['category-create', 'unit-create', 'location-create', 'rule-create'].forEach((id) => {
      document.getElementById(id)?.classList.remove('d-none');
    });
    document.getElementById('catalog-rules-nav')?.classList.remove('d-none');
  } else {
    ['category-action-head', 'unit-action-head', 'location-action-head'].forEach(
      (id) => {
        const element = document.getElementById(id);
        if (element) element.classList.add('d-none');
      },
    );
  }

  await Promise.all([
    loadCategories(),
    loadUnits(),
    loadLocations(),
    editable ? loadWarehouseOptions() : Promise.resolve(),
    editable ? loadRuleOptions() : Promise.resolve(),
    editable ? loadRules() : Promise.resolve(),
  ]);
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
      rows.innerHTML = emptyRow(editable ? 8 : 7, 'Chưa có kho/cửa hàng');
    } else {
      rows.innerHTML = result.items
        .map((item) => `<tr>
          <td><code>${escapeHtml(item.code)}</code></td>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td>${item.type === 'WAREHOUSE'
            ? '<span class="erp-badge erp-badge--blue">Kho trung tâm</span>'
            : '<span class="erp-badge erp-badge--teal">Cửa hàng</span>'}</td>
          <td>${item.warehouseName
            ? `${escapeHtml(item.warehouseCode)} — ${escapeHtml(item.warehouseName)}`
            : '<span class="text-secondary">—</span>'}</td>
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
    rows.innerHTML = emptyRow(8, error.message);
  }
}

/**
 * Tải danh sách kho đang hoạt động cho select "Kho phục vụ" của form
 * kho/cửa hàng (chỉ cần khi có quyền chỉnh sửa).
 */
async function loadWarehouseOptions() {
  const select = document.getElementById('location-warehouse');
  try {
    const result = await api.get('/locations', {
      type: 'WAREHOUSE',
      isActive: true,
      limit: 100,
    });
    select.innerHTML =
      '<option value="">— Chưa gán —</option>' +
      result.items
        .map(
          (warehouse) =>
            `<option value="${warehouse.id}">${escapeHtml(warehouse.code)} — ${escapeHtml(warehouse.name)}</option>`,
        )
        .join('');
  } catch {
    // Giữ nguyên option rỗng; backend vẫn chặn gán sai nếu bỏ sót validate.
  }
}

/**
 * Hiện/ẩn trường "Kho phục vụ" theo loại địa điểm: chỉ STORE được gán kho;
 * WAREHOUSE không có khái niệm kho phục vụ nên ẩn và xoá giá trị đã chọn.
 */
function syncLocationWarehouseField() {
  const type = document.getElementById('location-modal-type').value;
  const wrap = document.getElementById('location-warehouse-wrap');
  const select = document.getElementById('location-warehouse');
  if (type === 'STORE') {
    wrap.classList.remove('d-none');
    select.disabled = false;
  } else {
    wrap.classList.add('d-none');
    select.value = '';
    select.disabled = true;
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
      form.elements.warehouseId.value = item.warehouseId ? String(item.warehouseId) : '';
      form.elements.address.value = item.address || '';
      form.elements.phone.value = item.phone || '';
      form.elements.isActive.checked = item.isActive;
      syncLocationWarehouseField();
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

/* --------------------------------------------------------------------------
 * Quy tắc phục vụ kho (chỉ ADMIN)
 * -------------------------------------------------------------------------- */

function toRuleInputDate(value) {
  if (!value) return '';
  const date = new Date(value);
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromRuleInputDate(value) {
  return value ? new Date(value).toISOString() : undefined;
}

async function loadRuleOptions() {
  try {
    const [stores, warehouses] = await Promise.all([
      api.get('/locations', { type: 'STORE', isActive: true, limit: 100 }),
      api.get('/locations', { type: 'WAREHOUSE', isActive: true, limit: 100 }),
    ]);
    document.getElementById('rule-store').innerHTML =
      '<option value="">Chọn cửa hàng</option>' +
      (stores.items || []).map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join('');
    document.getElementById('rule-warehouse').innerHTML =
      '<option value="">Chọn kho</option>' +
      (warehouses.items || []).map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join('');
  } catch {
    // Backend vẫn validate; giữ option rỗng nếu không tải được danh sách.
  }
}

async function loadRules() {
  const rows = document.getElementById('rule-rows');
  showLoading(rows, 'Đang tải quy tắc phục vụ…');
  try {
    const result = await api.get('/warehouse-rules', {
      page: state.rulePage,
      limit: 10,
    });
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(6, 'Chưa có quy tắc phục vụ');
    } else {
      rows.innerHTML = result.items
        .map((item) => `<tr>
          <td>${escapeHtml(item.store?.code || '')} — ${escapeHtml(item.store?.name || '')}</td>
          <td>${escapeHtml(item.warehouse?.code || '')} — ${escapeHtml(item.warehouse?.name || '')}</td>
          <td>${item.priority}</td>
          <td class="text-secondary">${item.validFrom ? escapeHtml(new Date(item.validFrom).toLocaleString('vi-VN')) : '—'} → ${item.validTo ? escapeHtml(new Date(item.validTo).toLocaleString('vi-VN')) : '—'}</td>
          <td>${activeBadge(item.isActive)}</td>
          <td class="text-end">
            <button class="btn btn-outline-primary btn-icon me-1" type="button" data-rule-edit="${item.id}" aria-label="Sửa quy tắc" title="Sửa">${icon('pencil')}</button>
            <button class="btn btn-outline-danger btn-icon" type="button" data-rule-delete="${item.id}" aria-label="Xoá quy tắc" title="Xoá">${icon('trash-2')}</button>
          </td>
        </tr>`)
        .join('');
      bindRuleActions(result.items);
    }
    renderPagination(document.getElementById('rule-pagination'), result.meta, (page) => {
      state.rulePage = page;
      loadRules();
    });
  } catch (error) {
    rows.innerHTML = emptyRow(6, error.message);
  }
}

function bindRuleActions(items) {
  document.querySelectorAll('[data-rule-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items.find((entry) => entry.id === Number(button.dataset.ruleEdit));
      const form = document.getElementById('rule-form');
      form.elements.id.value = String(item.id);
      form.elements.storeId.value = String(item.storeId);
      form.elements.warehouseId.value = String(item.warehouseId);
      form.elements.priority.value = String(item.priority);
      form.elements.validFrom.value = toRuleInputDate(item.validFrom);
      form.elements.validTo.value = toRuleInputDate(item.validTo);
      form.elements.note.value = item.note || '';
      form.elements.isActive.checked = Boolean(item.isActive);
      openModal('rule-modal');
    });
  });
  document.querySelectorAll('[data-rule-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.ruleDelete);
      const confirmed = await confirmDialog({
        title: 'Xoá quy tắc phục vụ',
        message: 'Quy tắc này sẽ không còn được áp dụng cho đề nghị mới.',
        confirmText: 'Xoá',
        variant: 'danger',
      });
      if (!confirmed) return;
      try {
        await api.delete(`/warehouse-rules/${id}`);
        toast('Đã xoá quy tắc phục vụ', 'success');
        await loadRules();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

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
    syncLocationWarehouseField();
    openModal('location-modal');
  });

  document.getElementById('location-modal-type').addEventListener('change', () => {
    syncLocationWarehouseField();
  });

  document.getElementById('location-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const type = form.elements.type.value;
    const warehouseIdRaw = form.elements.warehouseId.value;
    const body = {
      code: form.elements.code.value.trim(),
      name: form.elements.name.value.trim(),
      type,
      // Chỉ cửa hàng có kho phục vụ; kho luôn gửi null (backend chặn gán kho
      // cho chính nó).
      warehouseId: type === 'STORE' && warehouseIdRaw ? Number(warehouseIdRaw) : null,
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

  if (editable) {
    document.getElementById('rule-create').addEventListener('click', () => {
      const form = document.getElementById('rule-form');
      form.reset();
      form.elements.id.value = '';
      form.elements.priority.value = '0';
      form.elements.isActive.checked = true;
      openModal('rule-modal');
    });

    document.getElementById('rule-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const id = form.elements.id.value;
      const storeId = Number(form.elements.storeId.value);
      const warehouseId = Number(form.elements.warehouseId.value);
      if (!storeId || !warehouseId) {
        toast('Vui lòng chọn cửa hàng và kho phục vụ', 'warning');
        return;
      }
      const body = {
        storeId,
        warehouseId,
        priority: Number(form.elements.priority.value) || 0,
        validFrom: fromRuleInputDate(form.elements.validFrom.value),
        validTo: fromRuleInputDate(form.elements.validTo.value),
        note: form.elements.note.value.trim() || undefined,
        isActive: form.elements.isActive.checked,
      };
      const unlock = lockSubmitForm(form);
      if (!unlock) return;
      try {
        if (id) await api.patch(`/warehouse-rules/${id}`, body);
        else await api.post('/warehouse-rules', body);
        toast(id ? 'Đã cập nhật quy tắc phục vụ' : 'Đã thêm quy tắc phục vụ', 'success');
        closeModal('rule-modal');
        await loadRules();
      } catch (error) {
        toast(error.message, 'error');
      } finally { unlock(); }
    });
  }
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
