/**
 * Trang trả hàng: cửa hàng lập phiếu trả kèm lý do, kho duyệt/từ chối và xác nhận
 * đã nhận hàng trả.
 */

import { requireAuth, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { bindQuantitySteppers, closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, highlightListRow, lockSubmitForm, openModal, renderPagination, statusBadge, switchModal, toast, showLoading } from '../ui.js';
import { readDetailId, readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

let profile;
let page = readListPage();
let products = [];
let activeDetail = null;
let itemRowSequence = 0;
let switchingFromDetail = false;
let confirmTransitionComplete = false;
const initialDetailId = readDetailId();
const urlFilters = { search: '#return-search', status: '#return-status' };
const reasonLabels = { DAMAGED: 'Hư hỏng', EXPIRED: 'Hết hạn', WRONG_ITEM: 'Sai hàng', EXCESS: 'Trả thừa', OTHER: 'Khác' };

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Trả hàng', breadcrumb: 'Nghiệp vụ / Trả hàng' });
  restoreQueryFilters(urlFilters);
  if (isStore(profile)) document.getElementById('return-create').classList.remove('d-none');
  await loadProducts();
  await loadReturns();
  bindFilters();
  bindForm();
  bindConfirmForm();
  bindRejectForm();
  document.getElementById('return-detail-modal').addEventListener('hidden.bs.modal', () => {
    if (switchingFromDetail) {
      switchingFromDetail = false;
      return;
    }
    syncListUrl({ filters: urlFilters, page, detailId: null });
  });
  document.getElementById('return-confirm-modal').addEventListener('hidden.bs.modal', () => {
    if (confirmTransitionComplete) {
      confirmTransitionComplete = false;
      return;
    }
    if (activeDetail) showDetail(activeDetail.id);
  });
  if (initialDetailId) await showDetail(initialDetailId);
  subscribeReturnEvents();
} catch (error) { toast(error.message || 'Không thể tải phiếu trả', 'error'); }

function subscribeReturnEvents() {
  subscribeDomainEvents({
    modules: ['returns'],
    onEvents: async (events) => {
      const latest = events[events.length - 1];
      const notice = [...events].reverse().find((event) => event.actorId !== profile.id);
      if (notice) toast(formatDomainEventMessage(notice), 'info', 5000);

      const highlightId = page === 1 && latest?.action === 'created' ? latest.id : null;
      await loadReturns(highlightId, { silent: true });

      const detailOpen = document.getElementById('return-detail-modal').classList.contains('show');
      const subModalOpen =
        document.getElementById('return-confirm-modal').classList.contains('show') ||
        document.getElementById('return-reject-modal').classList.contains('show');
      if (detailOpen && !subModalOpen && activeDetail?.id) {
        if (events.some((event) => event.id === activeDetail.id)) {
          await showDetail(activeDetail.id, { open: false });
        }
      }
    },
  });
}

async function loadProducts() {
  const result = await api.get('/products', { limit: 100, isActive: true });
  products = result.items || [];
}

async function loadReturns(highlightId = null, { silent = false } = {}) {
  syncListUrl({ filters: urlFilters, page });
  const rows = document.getElementById('return-rows');
  if (!silent) showLoading(rows, 'Đang tải phiếu trả…');
  const search = document.getElementById('return-search').value.trim();
  const status = document.getElementById('return-status').value;
  try {
    const result = await api.get('/returns', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có phiếu trả hàng');
    else rows.innerHTML = result.items.map((item) => `<tr data-return-row="${item.id}"><td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.store?.name || '')}</td><td>${escapeHtml(reasonLabels[item.reason] || item.reason)}</td><td>${statusBadge(item.status)}</td><td>${formatNumber(item.items?.length || 0)} sản phẩm</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td><td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-return-detail="${item.id}" aria-label="Xem chi tiết phiếu trả ${escapeHtml(item.code)}">Chi tiết</button></td></tr>`).join('');
    renderPagination(document.getElementById('return-pagination'), result.meta, (target) => { page = target; loadReturns(); });
    if (highlightId && !highlightListRow(`[data-return-row="${Number(highlightId)}"]`) && !silent) {
      toast('Phiếu trả đã tạo nhưng không khớp bộ lọc hiện tại.', 'warning');
    }
    document.querySelectorAll('[data-return-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.returnDetail))));
  } catch (error) { if (!silent) rows.innerHTML = emptyRow(7, error.message); }
}

async function showDetail(id, { open = true } = {}) {
  try {
    activeDetail = await api.get(`/returns/${id}`);
    syncListUrl({ filters: urlFilters, page, detailId: activeDetail.id });
    document.getElementById('return-detail-title').textContent = `Phiếu trả ${activeDetail.code}`;
    document.getElementById('return-detail-body').innerHTML = `
      ${statusFilterNotice(activeDetail.status)}
      <div class="d-flex justify-content-between mb-3">
        <div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">${escapeHtml(reasonLabels[activeDetail.reason] || activeDetail.reason)} · ${formatDateTime(activeDetail.createdAt)}</div></div>
        ${statusBadge(activeDetail.status)}
      </div>
      <div class="alert alert-light border py-2 small">Phiếu xuất gốc: <code>${escapeHtml(activeDetail.delivery?.code || '—')}</code> · Kho nhận hàng trả: <strong>${escapeHtml(activeDetail.warehouse?.name || '—')}</strong></div>
      ${activeDetail.note ? `<div class="alert alert-light border">${escapeHtml(activeDetail.note)}</div>` : ''}
      ${activeDetail.rejectReason ? `<div class="alert alert-warning border"><strong>Lý do từ chối:</strong> ${escapeHtml(activeDetail.rejectReason)}</div>` : ''}
      <div class="erp-table-wrap">
        <table class="table">
          <thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Số lượng trả</th><th class="erp-num">Thực nhận</th><th>Ghi chú</th></tr></thead>
          <tbody>${(activeDetail.items || []).map((row) => `
            <tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td>
            <td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${row.receivedQuantity == null ? '—' : formatNumber(row.receivedQuantity)}</td><td>${escapeHtml(row.note || '—')}</td></tr>
          `).join('')}</tbody>
        </table>
      </div>`;
    const actions = document.getElementById('return-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';
    const warehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';
    if (warehouse && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-danger" type="button" id="return-reject">Từ chối</button><button class="btn btn-primary" type="button" id="return-approve">Duyệt</button>');
      document.getElementById('return-reject').addEventListener('click', rejectReturn);
      document.getElementById('return-approve').addEventListener('click', approveReturn);
    }
    if (warehouse && activeDetail.status === 'APPROVED') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="return-confirm">Kho xác nhận đã nhận</button>');
      document.getElementById('return-confirm').addEventListener('click', confirmReturn);
    }
    if ((profile.role === 'ADMIN' || isStore(profile)) && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-secondary" type="button" id="return-cancel">Huỷ phiếu</button>');
      document.getElementById('return-cancel').addEventListener('click', cancelReturn);
    }
    if (open) openModal('return-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function approveReturn(event) {
  await updateReturn(event, async ({ id, code }) => {
    const yes = await confirmDialog({ title: 'Duyệt phiếu trả', message: `Duyệt phiếu trả ${code} và trừ tồn cửa hàng?`, confirmText: 'Duyệt' });
    if (!yes) return;
    await api.patch(`/returns/${id}/approve`);
    return 'Đã duyệt phiếu trả';
  });
}

async function rejectReturn(event) {
  const form = document.getElementById('return-reject-form');
  form.reset();
  clearRejectErrors();
  document.getElementById('return-reject-context').textContent =
    `Phiếu ${activeDetail.code} · Trạng thái hiện tại: ${activeDetail.status}`;
  document.getElementById('return-reject-title').textContent = `Từ chối phiếu trả ${activeDetail.code}`;
  reopenDetailAfterModalCloses('return-reject-modal');
  switchFromDetail('return-reject-modal');
}
function confirmReturn() {
  const unlock = lockSubmitForm(document.getElementById('return-detail-modal'));
  if (!unlock) return;
  const form = document.getElementById('return-confirm-form');
  form.reset();
  document.getElementById('return-confirm-items').innerHTML = (activeDetail.items || []).map((row) => `
    <div class="erp-unit-row" data-return-confirm-item="${row.id}">
      <div><label class="form-label" for="return-product-name-${row.id}">Sản phẩm</label><input class="form-control" id="return-product-name-${row.id}" value="${escapeHtml(row.product?.name || '')}" disabled /></div>
      <div><label class="form-label" for="return-quantity-sent-${row.id}">Số lượng trả</label><input class="form-control" id="return-quantity-sent-${row.id}" value="${formatNumber(row.quantity)} ${escapeHtml(row.unit?.name || '')}" disabled /></div>
      <div><label class="form-label" for="return-received-${row.id}">Thực nhận</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng thực nhận" title="Giảm 1">−</button><input class="form-control" id="return-received-${row.id}" name="receivedQuantity" type="number" min="0" max="${row.quantity}" step="0.001" value="${row.quantity}" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng thực nhận" title="Tăng 1">+</button></div></div>
      <div><label class="form-label" for="return-note-${row.id}">Ghi chú</label><input class="form-control" id="return-note-${row.id}" name="itemNote" maxlength="255" /></div>
    </div>`).join('');
  bindQuantitySteppers(document.getElementById('return-confirm-items'));
  document.getElementById('return-confirm-title').textContent = `Xác nhận thực nhận phiếu ${activeDetail.code}`;
  switchFromDetail('return-confirm-modal', unlock);
}

function bindConfirmForm() {
  document.getElementById('return-confirm-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    const { id } = activeDetail;
    try {
      const items = [...form.querySelectorAll('[data-return-confirm-item]')].map((row) => ({
        itemId: Number(row.dataset.returnConfirmItem),
        receivedQuantity: row.querySelector('[name="receivedQuantity"]').valueAsNumber,
        note: row.querySelector('[name="itemNote"]').value.trim() || undefined,
      }));
      if (!items.length) {
        toast('Phiếu trả cần có ít nhất một dòng sản phẩm', 'warning');
        return;
      }
      await api.patch(`/returns/${id}/confirm`, { note: form.elements.note.value.trim() || undefined, items });
      toast('Kho đã nhận hàng trả', 'success');
      confirmTransitionComplete = true;
      switchModal('return-confirm-modal', () => showDetail(id));
      await loadReturns();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      unlock();
    }
  });
}

async function cancelReturn(event) {
  await updateReturn(event, async ({ id, code }) => {
    const yes = await confirmDialog({ title: 'Huỷ phiếu trả', message: `Huỷ phiếu trả ${code}?`, confirmText: 'Huỷ', variant: 'danger' });
    if (!yes) return;
    await api.patch(`/returns/${id}/cancel`);
    return 'Đã huỷ phiếu trả';
  });
}

async function updateReturn(event, action) {
  const unlock = lockSubmitForm(document.getElementById('return-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const detail = activeDetail;
  try {
    const successMessage = await action(detail);
    if (!successMessage) return;
    toast(successMessage, 'success');
    await Promise.all([showDetail(detail.id), loadReturns()]);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    unlock();
  }
}

function bindForm() {
  document.getElementById('return-create')?.addEventListener('click', async () => {
    document.getElementById('return-form').reset();
    document.getElementById('return-item-rows').innerHTML = '';
    await loadReturnDeliveries();
    addItemRow();
    openModal('return-modal');
  });
  document.getElementById('return-add-row')?.addEventListener('click', addItemRow);
  document.getElementById('return-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget;
    const deliveryId = Number(form.elements.deliveryId.value);
    if (!Number.isFinite(deliveryId) || deliveryId < 1) { toast('Vui lòng chọn phiếu xuất gốc', 'warning'); return; }
    const items = [...document.querySelectorAll('[data-return-item]')].map((row) => ({ productId: Number(row.querySelector('[name="productId"]').value), unitId: Number(row.querySelector('[name="unitId"]').value), quantity: Number(row.querySelector('[name="quantity"]').value) }));
    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) { toast('Vui lòng nhập đủ dòng sản phẩm và số lượng', 'warning'); return; }
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try { const created = await api.post('/returns', { deliveryId, reason: form.elements.reason.value, note: form.elements.note.value.trim() || undefined, items }); toast('Đã tạo phiếu trả hàng', 'success'); page = 1; closeModal('return-modal'); await loadReturns(created?.id); } catch (error) { toast(error.message, 'error'); } finally { unlock(); }
  });
}

/**
 * Multi-warehouse: nạp danh sách phiếu xuất đã nhận (đủ/thiếu) của cửa hàng để
 * chọn phiếu xuất gốc — kho nhận hàng trả sẽ là kho của phiếu xuất được chọn.
 */
async function loadReturnDeliveries() {
  const select = document.getElementById('return-delivery');
  select.innerHTML = '<option value="">Đang tải phiếu xuất…</option>';
  try {
    const params = { limit: 100 };
    if (profile.locationId) params.storeId = profile.locationId;
    const [received, partial] = await Promise.all([
      api.get('/deliveries', { ...params, status: 'RECEIVED' }),
      api.get('/deliveries', { ...params, status: 'PARTIALLY_RECEIVED' }),
    ]);
    const deliveries = [...(received.items || []), ...(partial.items || [])]
      .sort((a, b) => Number(b.id) - Number(a.id));
    if (!deliveries.length) {
      select.innerHTML = '<option value="">Chưa có phiếu xuất đã nhận</option>';
      toast('Cửa hàng chưa có phiếu xuất đã nhận để trả hàng', 'warning');
      return;
    }
    select.innerHTML = `<option value="">Chọn phiếu xuất gốc</option>${deliveries.map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.warehouse?.name || '')} · ${formatDateTime(item.createdAt)}</option>`).join('')}`;
  } catch (error) {
    select.innerHTML = '<option value="">Không tải được phiếu xuất</option>';
    toast(error.message, 'error');
  }
}

function addItemRow() {
  const container = document.getElementById('return-item-rows');
  const row = document.createElement('div');
  const rowNumber = ++itemRowSequence;
  row.className = 'erp-unit-row';
  row.dataset.returnItem = '';
  row.innerHTML = `<div><label class="form-label" for="return-product-${rowNumber}">Sản phẩm</label><select class="form-select" id="return-product-${rowNumber}" name="productId" required><option value="">Chọn sản phẩm</option>${products.map((item) => `<option value="${item.id}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('')}</select></div><div><label class="form-label" for="return-unit-${rowNumber}">ĐVT</label><select class="form-select" id="return-unit-${rowNumber}" name="unitId" required><option value="">Chọn sản phẩm trước</option></select></div><div><label class="form-label" for="return-quantity-${rowNumber}">Số lượng</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng" title="Giảm 1">−</button><input class="form-control" id="return-quantity-${rowNumber}" name="quantity" type="number" min="0" step="0.001" value="1" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng" title="Tăng 1">+</button></div></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row aria-label="Bỏ dòng sản phẩm ${rowNumber}" title="Bỏ dòng sản phẩm">${icon('trash-2')}</button>`;
  container.appendChild(row);
  bindQuantitySteppers(row);
  const productSelect = row.querySelector('[name="productId"]');
  productSelect.addEventListener('change', () => fillUnits(row, Number(productSelect.value)));
  row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
}
async function fillUnits(row, productId) {
  const select = row.querySelector('[name="unitId"]');
  const productSelect = row.querySelector('[name="productId"]');
  row.dataset.currentProductId = productId ? String(productId) : '';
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
    select.innerHTML = (product.productUnits || []).map((config) => `<option value="${config.unitId}">${escapeHtml(config.unit?.name || '')} ×${formatNumber(config.factor)}</option>`).join('');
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
  document.getElementById('return-search').addEventListener('input', debounce(() => { page = 1; loadReturns(); }, 300));
  document.getElementById('return-status').addEventListener('change', () => { page = 1; loadReturns(); });
}

function bindRejectForm() {
  const form = document.getElementById('return-reject-form');
  const input = form.elements.reason;
  input.addEventListener('input', () => {
    validateRejectReason(input, false);
    hideRejectApiError();
  });
  input.addEventListener('blur', () => validateRejectReason(input, true));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateRejectReason(input, true)) {
      input.focus();
      return;
    }
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      await api.patch(`/returns/${activeDetail.id}/reject`, { reason: input.value.trim() });
      toast('Đã từ chối phiếu trả', 'success');
      closeModal('return-reject-modal');
      await loadReturns();
    } catch (error) {
      const apiError = document.getElementById('return-reject-api-error');
      apiError.textContent = error.message;
      apiError.classList.remove('d-none');
    } finally {
      unlock();
    }
  });
}

function validateRejectReason(input, showError) {
  const valid = input.value.trim().length > 0;
  const error = document.getElementById('return-reject-error');
  input.setAttribute('aria-invalid', String(showError && !valid));
  input.classList.toggle('is-invalid', showError && !valid);
  error.textContent = showError && !valid ? 'Vui lòng nhập lý do từ chối.' : '';
  return valid;
}

function clearRejectErrors() {
  const input = document.getElementById('return-reject-reason');
  input.classList.remove('is-invalid');
  input.setAttribute('aria-invalid', 'false');
  document.getElementById('return-reject-error').textContent = '';
  hideRejectApiError();
}

function hideRejectApiError() {
  const error = document.getElementById('return-reject-api-error');
  error.textContent = '';
  error.classList.add('d-none');
}

function reopenDetailAfterModalCloses(modalId) {
  document.getElementById(modalId).addEventListener('hidden.bs.modal', () => {
    if (activeDetail) showDetail(activeDetail.id);
  }, { once: true });
}

function switchFromDetail(nextModalId, beforeOpen = () => {}) {
  switchingFromDetail = true;
  switchModal('return-detail-modal', () => {
    beforeOpen();
    openModal(nextModalId);
  });
}

function statusFilterNotice(status) {
  const selected = document.getElementById('return-status').value;
  if (!selected || selected === status) return '';
  return `<div class="alert alert-info py-2 small" role="status">Phiếu đã chuyển sang ${escapeHtml(status)} và không còn khớp bộ lọc ${escapeHtml(selected)}. Bộ lọc hiện tại vẫn được giữ.</div>`;
}
