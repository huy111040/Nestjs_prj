/**
 * Trang nhập kho: danh sách phiếu nhập, xem chi tiết và lập phiếu nhập mới vào kho
 * trung tâm.
 */

import { requireAuth } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { icon } from '../icons.js';
import { bindQuantitySteppers, closeModal, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, formatQuantity, highlightListRow, lockSubmitForm, openModal, renderPagination, showLoading, switchModal, toast } from '../ui.js';
import { readDetailId, readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

let profile;
let page = readListPage();
let products = [];
let activeDetail = null;
let pendingImport = null;
let itemRowSequence = 0;
let returnToImportAfterPreview = false;
const initialDetailId = readDetailId();
const urlFilters = { search: '#import-search' };

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER']);
  mountLayout(profile, { title: 'Nhập kho', breadcrumb: 'Kho / Nhập kho' });
  await Promise.all([loadLocations(), loadProducts()]);
  restoreQueryFilters(urlFilters);
  await loadImports();
  bindForm();
  bindFilters();
  document.getElementById('import-detail-modal').addEventListener('hidden.bs.modal', () => {
    syncListUrl({ filters: urlFilters, page, detailId: null });
  });
  document.getElementById('import-preview-modal').addEventListener('hidden.bs.modal', () => {
    if (returnToImportAfterPreview) openModal('import-modal');
    returnToImportAfterPreview = true;
  });
  if (initialDetailId) await showDetail(initialDetailId);
  subscribeImportEvents();
} catch (error) {
  toast(error.message || 'Không thể mở trang nhập kho', 'error');
}

function subscribeImportEvents() {
  subscribeDomainEvents({
    modules: ['stock-imports'],
    onEvents: async (events) => {
      const latest = events[events.length - 1];
      const notice = [...events].reverse().find((event) => event.actorId !== profile.id);
      if (notice) toast(formatDomainEventMessage(notice), 'info', 5000);

      const highlightId = page === 1 && latest?.action === 'created' ? latest.id : null;
      await loadImports(highlightId, { silent: true });
    },
  });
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

async function loadImports(highlightId = null, { silent = false } = {}) {
  syncListUrl({ filters: urlFilters, page });
  const rows = document.getElementById('import-rows');
  if (!silent) showLoading(rows, 'Đang tải phiếu nhập…');
  const search = document.getElementById('import-search').value.trim();
  try {
    const result = await api.get('/stock-imports', { page, limit: 10, ...(search ? { search } : {}) });
    if (!result.items?.length) {
      rows.innerHTML = emptyRow(6, 'Chưa có phiếu nhập');
    } else {
      rows.innerHTML = result.items.map((item) => `<tr data-import-row="${item.id}">
        <td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.location?.name || '')}</td><td>${escapeHtml(item.note || '—')}</td><td>${formatNumber(item.items?.length || 0)} sản phẩm</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
        <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-import-detail="${item.id}">Chi tiết</button></td>
      </tr>`).join('');
    }
    renderPagination(document.getElementById('import-pagination'), result.meta, (target) => { page = target; loadImports(); });
    if (highlightId && !highlightListRow(`[data-import-row="${Number(highlightId)}"]`) && !silent) {
      toast('Phiếu nhập đã tạo nhưng không khớp bộ lọc hiện tại.', 'warning');
    }
    document.querySelectorAll('[data-import-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.importDetail))));
  } catch (error) { if (!silent) rows.innerHTML = emptyRow(6, error.message); }
}

async function showDetail(id) {
  try {
    activeDetail = await api.get(`/stock-imports/${id}`);
    syncListUrl({ filters: urlFilters, page, detailId: activeDetail.id });
    const item = activeDetail;
    document.getElementById('import-detail-title').textContent = `Phiếu nhập ${item.code}`;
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
    if (!form.reportValidity()) return;
    const rows = [...form.querySelectorAll('[data-import-item]')];
    const items = rows.map((row) => ({
      productId: Number(row.querySelector('[name="productId"]').value),
      unitId: Number(row.querySelector('[name="unitId"]').value),
      quantity: row.querySelector('[name="quantity"]').valueAsNumber,
      factor: Number(row.querySelector('[name="unitId"]').selectedOptions[0]?.dataset.factor),
      sku: row.querySelector('[name="productId"] option:checked')?.dataset.sku || '',
      productName: row.querySelector('[name="productId"] option:checked')?.dataset.productName || '',
      unitName: row.querySelector('[name="unitId"]').selectedOptions[0]?.dataset.unitName || '',
      baseUnitName: row.dataset.baseUnitName || 'ĐVT cơ bản',
    }));

    if (!items.length || items.some((item, index) =>
      !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0
      || !Number.isFinite(item.factor) || item.factor <= 0
      || rows[index].dataset.currentProductId !== String(item.productId)
      || rows[index].querySelector('[name="unitId"]').disabled
    )) {
      toast('Vui lòng nhập đầy đủ dòng sản phẩm và số lượng', 'warning');
      return;
    }

    pendingImport = {
      locationId: Number(form.elements.locationId.value),
      note: form.elements.note.value.trim() || undefined,
      items: items.map(({ productId, unitId, quantity }) => ({ productId, unitId, quantity })),
      previewItems: items,
    };
    renderImportPreview();
    returnToImportAfterPreview = true;
    switchModal('import-modal', () => openModal('import-preview-modal'));
  });

  document.getElementById('import-preview-back').addEventListener('click', () => {
    closeModal('import-preview-modal');
  });
  document.getElementById('import-preview-submit').addEventListener('click', submitImport);
}

async function submitImport(event) {
  const unlock = lockSubmitForm(document.getElementById('import-preview-modal'), event.currentTarget);
  if (!unlock) return;
  try {
    const { locationId, note, items } = pendingImport;
    const created = await api.post('/stock-imports', { locationId, note, items });
    toast('Đã tạo phiếu nhập kho', 'success');
    returnToImportAfterPreview = false;
    closeModal('import-preview-modal');
    closeModal('import-modal');
    page = 1;
    await loadImports(created?.id);
  } catch (error) {
    const previewError = document.getElementById('import-preview-error');
    previewError.textContent = error.message;
    previewError.classList.remove('d-none');
  } finally {
    unlock();
  }
}

function renderImportPreview() {
  const location = document.getElementById('import-location');
  const selectedLocation = location.selectedOptions[0];
  const lines = pendingImport.previewItems.map((item) => `
    <tr><td><code>${escapeHtml(item.sku)}</code><div class="small text-secondary">${escapeHtml(item.productName)}</div></td>
      <td class="erp-num">${formatNumber(item.quantity)}</td>
      <td>${escapeHtml(item.unitName)}</td>
      <td class="erp-num">${formatQuantity(Math.round(item.quantity * item.factor * 1000) / 1000)} ${escapeHtml(item.baseUnitName)}</td></tr>`).join('');
  const totals = new Map();
  for (const item of pendingImport.previewItems) {
    const baseQuantity = Math.round(item.quantity * item.factor * 1000) / 1000;
    totals.set(item.baseUnitName, (totals.get(item.baseUnitName) || 0) + baseQuantity);
  }
  const totalText = [...totals].map(([unit, quantity]) => `${formatQuantity(quantity)} ${escapeHtml(unit)}`).join(' · ');
  document.getElementById('import-preview-location').textContent = selectedLocation?.textContent || '—';
  document.getElementById('import-preview-summary').innerHTML = `
    <div class="erp-table-wrap"><table class="table"><thead><tr><th>SKU</th><th class="erp-num">Số lượng</th><th>ĐVT</th><th class="erp-num">Tăng tồn cơ bản</th></tr></thead><tbody>${lines}</tbody></table></div>
    <div class="d-flex justify-content-between border-top pt-3"><strong>Tổng tăng theo ĐVT cơ bản</strong><strong>${totalText}</strong></div>`;
  const error = document.getElementById('import-preview-error');
  error.textContent = '';
  error.classList.add('d-none');
}

function addItemRow() {
  const container = document.getElementById('import-item-rows');
  const row = document.createElement('div');
  const rowNumber = ++itemRowSequence;
  row.className = 'erp-unit-row';
  row.dataset.importItem = '';
  row.innerHTML = `<div><label class="form-label" for="import-product-${rowNumber}">Sản phẩm</label><select class="form-select" id="import-product-${rowNumber}" name="productId" required></select></div><div><label class="form-label" for="import-unit-${rowNumber}">ĐVT</label><select class="form-select" id="import-unit-${rowNumber}" name="unitId" required></select></div><div><label class="form-label" for="import-quantity-${rowNumber}">Số lượng</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng" title="Giảm 1">−</button><input class="form-control" id="import-quantity-${rowNumber}" name="quantity" type="number" min="0" step="0.001" value="1" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng" title="Tăng 1">+</button></div></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row aria-label="Bỏ dòng sản phẩm ${rowNumber}" title="Bỏ dòng sản phẩm">${icon('trash-2')}</button>`;
  container.appendChild(row);
  bindQuantitySteppers(row);

  const productSelect = row.querySelector('[name="productId"]');
  productSelect.innerHTML = '<option value="">Chọn sản phẩm</option>' + products.map((item) => `<option value="${item.id}" data-sku="${escapeHtml(item.sku)}" data-product-name="${escapeHtml(item.name)}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('');
  row.querySelector('[name="unitId"]').innerHTML = '<option value="">Chọn sản phẩm trước</option>';
  productSelect.addEventListener('change', () => fillUnits(row, Number(productSelect.value)));
  row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
}

async function fillUnits(row, productId) {
  const select = row.querySelector('[name="unitId"]');
  const productSelect = row.querySelector('[name="productId"]');
  row.dataset.currentProductId = productId ? String(productId) : '';
  row.dataset.baseUnitName = '';
  if (!productId) {
    select.disabled = false;
    select.innerHTML = '<option value="">Chọn sản phẩm trước</option>';
    return;
  }
  select.disabled = true;
  select.innerHTML = '<option value="">Đang tải ĐVT…</option>';
  try {
    const product = await api.get(`/products/${productId}`);
    if (!row.isConnected || row.dataset.currentProductId !== String(productId) || productSelect.value !== String(productId)) return;
    row.dataset.baseUnitName = product.baseUnit?.name || 'ĐVT cơ bản';
    select.innerHTML = (product.productUnits || []).map((config) => `<option value="${config.unitId}" data-factor="${config.factor}" data-unit-name="${escapeHtml(config.unit?.name || '')}">${escapeHtml(config.unit?.name || '')} ×${formatNumber(config.factor)}</option>`).join('');
    select.disabled = false;
  } catch (error) {
    if (!row.isConnected || row.dataset.currentProductId !== String(productId) || productSelect.value !== String(productId)) return;
    select.innerHTML = '<option value="">Không tải được ĐVT</option>';
    toast(error.message, 'error');
  } finally {
    if (row.isConnected && row.dataset.currentProductId === String(productId)) select.disabled = false;
  }
}

function bindFilters() {
  document.getElementById('import-search').addEventListener('input', debounce(() => { page = 1; loadImports(); }, 300));
}
