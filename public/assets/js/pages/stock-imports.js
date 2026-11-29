/**
 * Trang nhập kho: danh sách phiếu nhập, xem chi tiết và lập phiếu nhập mới vào kho
 * trung tâm.
 */

import { requireAuth } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { icon } from '../icons.js';
import { closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, openModal, renderPagination, showLoading, toast } from '../ui.js';

let profile;
let page = 1;
let products = [];

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER']);
  mountLayout(profile, { title: 'Nhập kho', breadcrumb: 'Kho / Nhập kho' });
  await Promise.all([loadLocations(), loadProducts()]);
  await loadImports();
  bindForm();
  bindFilters();
} catch (error) {
  toast(error.message || 'Không thể mở trang nhập kho', 'error');
}

async function loadLocations() {
  const result = await api.get('/locations', { limit: 100, type: 'WAREHOUSE' });
  document.getElementById('import-location').innerHTML = (result.items || []).map((item) =>
    `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join('');
}

async function loadProducts() {
  const result = await api.get('/products', { limit: 100, isActive: true });
  products = result.items || [];
}

async function loadImports() {
  const rows = document.getElementById('import-rows');
  showLoading(rows, 'Đang tải phiếu nhập…');
  const search = document.getElementById('import-search').value.trim();
  try {
    const result = await api.get('/stock-imports', { page, limit: 10, ...(search ? { search } : {}) });
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(6, 'Chưa có phiếu nhập');
    } else {
      rows.innerHTML = result.items.map((item) => `<tr>
        <td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.location?.name || '')}</td><td>${escapeHtml(item.note || '—')}</td><td>${formatNumber(item.items?.length || 0)} dòng</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
        <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-import-detail="${item.id}">Chi tiết</button></td>
      </tr>`).join('');
    }
    renderPagination(document.getElementById('import-pagination'), result.meta, (target) => { page = target; loadImports(); });
    document.querySelectorAll('[data-import-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.importDetail))));
  } catch (error) { rows.innerHTML = emptyRow(6, error.message); }
}

async function showDetail(id) {
  try {
    const item = await api.get(`/stock-imports/${id}`);
    document.getElementById('import-detail-body').innerHTML = `
      <div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(item.code)}</strong><div class="text-secondary small">${escapeHtml(item.location?.name || '')}</div></div><div class="text-secondary small">${formatDateTime(item.createdAt)}</div></div>
      ${item.note ? `<div class="alert alert-light border">${escapeHtml(item.note)}</div>` : ''}
      <div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">SL nhập</th><th class="erp-num">Quy về cơ bản</th></tr></thead><tbody>
      ${(item.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${formatNumber(row.baseQuantity)}</td></tr>`).join('')}
      </tbody></table></div>`;
    openModal('import-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

function bindForm() {
  document.getElementById('import-create').addEventListener('click', () => {
    const form = document.getElementById('import-form');
    form.reset();
    document.getElementById('import-item-rows').innerHTML = '';
    addItemRow();
    openModal('import-modal');
  });
  document.getElementById('import-add-row').addEventListener('click', () => addItemRow());

  document.getElementById('import-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const items = [...document.querySelectorAll('[data-import-item]')].map((row) => ({
      productId: Number(row.querySelector('[name="productId"]').value),
      unitId: Number(row.querySelector('[name="unitId"]').value),
      quantity: Number(row.querySelector('[name="quantity"]').value),
    }));

    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      toast('Vui lòng nhập đầy đủ dòng hàng và số lượng', 'warning');
      return;
    }

    try {
      await api.post('/stock-imports', { locationId: Number(form.elements.locationId.value), note: form.elements.note.value.trim() || undefined, items });
      toast('Đã tạo phiếu nhập kho', 'success');
      closeModal('import-modal');
      await loadImports();
    } catch (error) { toast(error.message, 'error'); }
  });
}

function addItemRow() {
  const container = document.getElementById('import-item-rows');
  const row = document.createElement('div');
  row.className = 'erp-unit-row';
  row.dataset.importItem = '';
  row.innerHTML = `<div><label class="form-label">Sản phẩm</label><select class="form-select" name="productId"></select></div><div><label class="form-label">ĐVT</label><select class="form-select" name="unitId"></select></div><div><label class="form-label">Số lượng</label><input class="form-control" name="quantity" type="number" min="0.001" step="0.001" value="1" /></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row title="Bỏ dòng">${icon('trash-2')}</button>`;
  container.appendChild(row);

  const productSelect = row.querySelector('[name="productId"]');
  productSelect.innerHTML = '<option value="">Chọn sản phẩm</option>' + products.map((item) => `<option value="${item.id}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('');
  productSelect.addEventListener('change', () => fillUnits(row, Number(productSelect.value)));
  row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
}

async function fillUnits(row, productId) {
  const select = row.querySelector('[name="unitId"]');
  select.innerHTML = '<option value="">Đang tải ĐVT…</option>';
  if (!productId) { select.innerHTML = '<option value="">Chọn ĐVT</option>'; return; }
  try {
    const product = await api.get(`/products/${productId}`);
    select.innerHTML = (product.productUnits || []).map((config) => `<option value="${config.unitId}">${escapeHtml(config.unit?.name || '')} ×${formatNumber(config.factor)}</option>`).join('');
  } catch (error) { toast(error.message, 'error'); }
}

function bindFilters() {
  document.getElementById('import-search').addEventListener('input', debounce(() => { page = 1; loadImports(); }, 300));
}