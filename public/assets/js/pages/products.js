/**
 * Trang sản phẩm: danh sách SKU, form thêm/sửa kèm cấu hình quy đổi ĐVT và giá
 * bán riêng cho từng ĐVT.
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
  formatCurrency,
  formatNumber,
  lockSubmitForm,
  closeModal,
  openModal,
  renderPagination,
  toast,
  showLoading,
} from '../ui.js';

let profile;
let categories = [];
let units = [];
let page = 1;
let unitRowSequence = 0;

try {
  profile = await requireAuth();
  mountLayout(profile, { title: 'Sản phẩm', breadcrumb: 'Danh mục / Sản phẩm' });

  const editable = canManage(profile);
  if (editable) document.getElementById('product-create').classList.remove('d-none');
  else document.getElementById('product-action-head').classList.add('d-none');

  await Promise.all([loadOptions(), loadProducts()]);
  bindFilters();
  if (editable) bindCreateForm();
} catch (error) {
  if (!['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.message)) {
    toast(error.message || 'Không thể mở trang sản phẩm', 'error');
  }
}

async function loadOptions() {
  const [categoryResult, unitResult] = await Promise.all([
    api.get('/categories', { limit: 100 }),
    api.get('/units', { limit: 100 }),
  ]);
  categories = categoryResult.items || [];
  units = unitResult.items || [];

  const filter = document.getElementById('product-category');
  filter.insertAdjacentHTML('beforeend', categories.map((item) =>
    `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join(''));

  const categorySelect = document.getElementById('product-modal-category');
  categorySelect.innerHTML = categories.map((item) =>
    `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');

  const baseSelect = document.getElementById('product-base-unit');
  baseSelect.innerHTML = units.map((item) =>
    `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');
}

async function loadProducts() {
  const rows = document.getElementById('product-rows');
  showLoading(rows, 'Đang tải sản phẩm…');
  const search = document.getElementById('product-search').value.trim();
  const categoryId = document.getElementById('product-category').value;
  const isActive = document.getElementById('product-active').value;

  try {
    const result = await api.get('/products', {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(isActive ? { isActive } : {}),
    });

    const editable = canManage(profile);
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(editable ? 7 : 6, 'Chưa có sản phẩm');
    } else {
      rows.innerHTML = result.items.map((item) => {
        const unitConfigs = item.productUnits || [];
        const unitText = unitConfigs.map((config) =>
          `${escapeHtml(config.unit?.name || '—')}: ×${formatNumber(config.factor)} · ${formatCurrency(config.price)}`
        ).join('<br />');

        return `<tr>
          <td><code>${escapeHtml(item.sku)}</code></td>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td>${escapeHtml(item.category?.name || '—')}</td>
          <td>${escapeHtml(item.baseUnit?.name || '—')}</td>
          <td class="small">${unitText || '—'}</td>
          <td>${activeBadge(item.isActive)}</td>
          ${editable ? `<td class="text-end">
            <button class="btn btn-outline-primary btn-icon me-1" type="button" data-product-edit="${item.id}" aria-label="Sửa sản phẩm ${escapeHtml(item.sku)}" title="Sửa">${icon('pencil')}</button>
            <button class="btn btn-outline-danger btn-icon" type="button" data-product-delete="${item.id}" aria-label="Ngừng hoạt động sản phẩm ${escapeHtml(item.sku)}" title="Ngừng hoạt động">${icon('trash-2')}</button>
          </td>` : ''}
        </tr>`;
      }).join('');
    }

    renderPagination(document.getElementById('product-pagination'), result.meta, (target) => {
      page = target;
      loadProducts();
    });

    if (editable) bindRowActions(result.items);
  } catch (error) {
    rows.innerHTML = emptyRow(7, error.message);
  }
}

function bindRowActions(items) {
  document.querySelectorAll('[data-product-edit]').forEach((button) => {
    button.addEventListener('click', () => openProductForm(items.find((item) => item.id === Number(button.dataset.productEdit))));
  });

  document.querySelectorAll('[data-product-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const unlock = lockSubmitForm(button.parentElement, button);
      if (!unlock) return;
      const item = items.find((entry) => entry.id === Number(button.dataset.productDelete));
      try {
        const yes = await confirmDialog({
          title: 'Ngừng hoạt động sản phẩm',
          message: `Ngừng hoạt động “${item?.name || ''}”? Sản phẩm vẫn được giữ lại cho dữ liệu hiện hữu.`,
          confirmText: 'Ngừng',
          variant: 'danger',
        });
        if (!yes) return;
        await api.patch(`/products/${item.id}`, { isActive: false });
        toast('Đã ngừng hoạt động sản phẩm', 'success');
        await loadProducts();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        unlock();
      }
    });
  });
}

function bindCreateForm() {
  document.getElementById('product-create').addEventListener('click', () => openProductForm(null));
  document.getElementById('product-unit-add').addEventListener('click', () => addUnitRow());

  document.getElementById('product-base-unit').addEventListener('change', () => {
    syncBaseUnitRow();
  });

  document.getElementById('product-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;

    const unitRows = [...document.querySelectorAll('[data-unit-row]')];
    const seen = new Set();
    const unitPayload = [];

    for (const row of unitRows) {
      const unitId = Number(row.querySelector('[name="unitId"]').value);
      const factor = Number(row.querySelector('[name="factor"]').value);
      const price = Number(row.querySelector('[name="price"]').value);

      if (!unitId || !Number.isFinite(factor) || factor < 1 || !Number.isFinite(price) || price < 0) {
        toast('Đơn vị, hệ số quy đổi và giá không hợp lệ', 'warning');
        return;
      }
      if (seen.has(unitId)) {
        toast('Không được trùng đơn vị tính trong một sản phẩm', 'warning');
        return;
      }
      seen.add(unitId);
      unitPayload.push({ unitId, factor, price });
    }

    const baseUnitId = Number(form.elements.baseUnitId.value);
    const baseRow = unitPayload.find((item) => item.unitId === baseUnitId);
    if (!baseRow || baseRow.factor !== 1) {
      toast('Đơn vị cơ bản phải có trong danh sách và hệ số quy đổi bằng 1', 'warning');
      return;
    }

    const body = {
      sku: form.elements.sku.value.trim(),
      name: form.elements.name.value.trim(),
      categoryId: Number(form.elements.categoryId.value),
      baseUnitId,
      units: unitPayload,
      isActive: form.elements.isActive.checked,
    };

    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      if (id) await api.patch(`/products/${id}`, body);
      else await api.post('/products', body);
      toast(id ? 'Đã cập nhật sản phẩm' : 'Đã thêm sản phẩm', 'success');
      closeModal('product-modal');
      await loadProducts();
    } catch (error) {
      toast(error.message, 'error');
    } finally { unlock(); }
  });
}

async function openProductForm(item) {
  const form = document.getElementById('product-form');
  form.reset();
  form.elements.id.value = '';
  form.elements.isActive.checked = true;

  if (item) {
    form.elements.id.value = item.id;
    form.elements.sku.value = item.sku;
    form.elements.name.value = item.name;
    form.elements.categoryId.value = item.categoryId;
    form.elements.baseUnitId.value = item.baseUnitId;
    form.elements.isActive.checked = item.isActive;

    let configs = item.productUnits;
    if (!configs) {
      const detail = await api.get(`/products/${item.id}`);
      configs = detail.productUnits || [];
    }
    document.getElementById('product-unit-rows').innerHTML = '';
    for (const config of configs) addUnitRow(config.unitId, config.factor, config.price);
  } else {
    document.getElementById('product-unit-rows').innerHTML = '';
    const baseUnitId = Number(document.getElementById('product-base-unit').value);
    addUnitRow(baseUnitId, 1, 0);
  }

  syncBaseUnitRow();
  openModal('product-modal');
}

function addUnitRow(unitId = '', factor = 1, price = 0) {
  const container = document.getElementById('product-unit-rows');
  const rowNumber = ++unitRowSequence;
  const options = units.map((unit) =>
    `<option value="${unit.id}" ${Number(unitId) === unit.id ? 'selected' : ''}>${escapeHtml(unit.name)}</option>`).join('');

  const row = document.createElement('div');
  row.className = 'erp-unit-row';
  row.dataset.unitRow = '';
  row.innerHTML = `
    <div><label class="form-label" for="product-unit-${rowNumber}">Đơn vị</label><select class="form-select" id="product-unit-${rowNumber}" name="unitId" required><option value="">Chọn ĐVT</option>${options}</select></div>
    <div><label class="form-label" for="product-factor-${rowNumber}">Hệ số <span class="erp-unit-hint">× ĐVT cơ bản</span></label><input class="form-control" id="product-factor-${rowNumber}" name="factor" type="number" min="1" step="1" value="${factor}" required /></div>
    <div><label class="form-label" for="product-price-${rowNumber}">Giá / ĐVT</label><input class="form-control" id="product-price-${rowNumber}" name="price" type="number" min="0" step="100" value="${price}" required /></div>
    <button class="btn btn-outline-danger btn-icon" type="button" data-unit-remove aria-label="Bỏ dòng đơn vị ${rowNumber}" title="Bỏ dòng">${icon('trash-2')}</button>`;
  container.appendChild(row);
  row.querySelector('[data-unit-remove]').addEventListener('click', () => {
    row.remove();
    syncBaseUnitRow();
  });
  row.querySelector('[name="unitId"]').addEventListener('change', syncBaseUnitRow);
  row.querySelector('[name="factor"]').addEventListener('input', syncBaseUnitRow);
  syncBaseUnitRow();
}

// Chỉ đồng bộ ĐVT cơ bản: factor phải bằng 1 để tồn kho không bị quy đổi sai.
// Cấu hình này được kiểm tra thêm ở backend trước khi lưu sản phẩm.
function syncBaseUnitRow() {
  const baseUnitId = Number(document.getElementById('product-base-unit').value);
  document.querySelectorAll('[data-unit-row]').forEach((row) => {
    const unitId = Number(row.querySelector('[name="unitId"]').value);
    const factor = row.querySelector('[name="factor"]');
    const base = unitId === baseUnitId;
    row.classList.toggle('erp-unit-row--base', base);

    if (base) {
      factor.value = '1';
      factor.readOnly = true;
    } else {
      factor.readOnly = false;
    }
  });
}

function bindFilters() {
  document.getElementById('product-search').addEventListener('input', debounce(() => {
    page = 1;
    loadProducts();
  }, 300));
  document.getElementById('product-category').addEventListener('change', () => { page = 1; loadProducts(); });
  document.getElementById('product-active').addEventListener('change', () => { page = 1; loadProducts(); });
}
