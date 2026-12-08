/**
 * Trang đề nghị cấp hàng: cửa hàng lập đề nghị, kho duyệt (có thể giảm số lượng)
 * hoặc từ chối, và tạo phiếu xuất kho từ đề nghị đã duyệt.
 */

import { requireAuth, isAdmin, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { bindQuantitySteppers, closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, formatQuantity, highlightListRow, lockSubmitForm, openModal, renderPagination, statusBadge, switchModal, toast, showLoading } from '../ui.js';
import { readDetailId, readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

let profile;
let page = readListPage();
let products = [];
let activeDetail = null;
let itemRowSequence = 0;
let switchingFromDetail = false;
let approveCloseAction = 'none';
let rejectOrigin = 'detail';
let rejectSubmitted = false;
const initialDetailId = readDetailId();
const urlFilters = { search: '#requisition-search', status: '#requisition-status' };

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Đề nghị cấp hàng', breadcrumb: 'Nghiệp vụ / Đề nghị cấp hàng' });
  restoreQueryFilters(urlFilters);
  if (isStore(profile) || isAdmin(profile)) {
    document.getElementById('requisition-create').classList.remove('d-none');
  }
  if (isAdmin(profile)) await loadAdminScopeOptions();
  await loadProducts();
  await loadRequisitions();
  bindFilters();
  bindForm();
  bindApprovalForm();
  bindRejectForm();
  document.getElementById('requisition-detail-modal').addEventListener('hidden.bs.modal', () => {
    if (switchingFromDetail) {
      switchingFromDetail = false;
      return;
    }
    syncListUrl({ filters: urlFilters, page, detailId: null });
  });
  if (initialDetailId) await showDetail(initialDetailId);
  subscribeRequisitionEvents();
} catch (error) { toast(error.message || 'Không thể tải đề nghị', 'error'); }

function subscribeRequisitionEvents() {
  subscribeDomainEvents({
    modules: ['requisitions', 'deliveries'],
    onEvents: async (events) => {
      const latestReq = [...events].reverse().find((event) => event.module === 'requisitions');
      const otherNotices = events.filter((event) => event.actorId !== profile.id);
      const primaryNotice = [...otherNotices].reverse().find((event) => event.module === 'requisitions')
        || otherNotices[otherNotices.length - 1];
      if (primaryNotice) toast(formatDomainEventMessage(primaryNotice), 'info', 5000);

      const highlightId = page === 1 && latestReq?.action === 'created' ? latestReq.id : null;
      await loadRequisitions(highlightId, { silent: true });

      const detailOpen = document.getElementById('requisition-detail-modal').classList.contains('show');
      const subModalOpen =
        document.getElementById('requisition-approve-modal').classList.contains('show') ||
        document.getElementById('requisition-reject-modal').classList.contains('show');
      if (detailOpen && !subModalOpen && activeDetail?.id) {
        const shouldRefreshDetail = events.some(
          (event) => event.module === 'deliveries' || event.id === activeDetail.id,
        );
        if (shouldRefreshDetail) await showDetail(activeDetail.id, { open: false });
      }
    },
  });
}

async function loadProducts() {
  const result = await api.get('/products', { limit: 100, isActive: true });
  products = result.items || [];
}

async function loadRequisitions(highlightId = null, { silent = false } = {}) {
  syncListUrl({ filters: urlFilters, page });
  const rows = document.getElementById('requisition-rows');
  if (!silent) showLoading(rows, 'Đang tải đề nghị…');
  const search = document.getElementById('requisition-search').value.trim();
  const status = document.getElementById('requisition-status').value;
  try {
    const result = await api.get('/requisitions', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có đề nghị cấp hàng');
    else rows.innerHTML = result.items.map((item) => `<tr data-requisition-row="${item.id}">
      <td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.store?.name || '')}</td><td>${statusBadge(item.status)}</td><td>${formatNumber(item.items?.length || 0)} sản phẩm</td><td>${escapeHtml(item.note || '—')}</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
      <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-requisition-detail="${item.id}" aria-label="Xem chi tiết đề nghị ${escapeHtml(item.code)}">Chi tiết</button></td>
    </tr>`).join('');
    renderPagination(document.getElementById('requisition-pagination'), result.meta, (target) => { page = target; loadRequisitions(); });
    if (highlightId && !highlightListRow(`[data-requisition-row="${Number(highlightId)}"]`) && !silent) {
      toast('Đề nghị đã tạo nhưng không khớp bộ lọc hiện tại.', 'warning');
    }
    document.querySelectorAll('[data-requisition-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.requisitionDetail))));
  } catch (error) { if (!silent) rows.innerHTML = emptyRow(7, error.message); }
}

async function showDetail(id, { open = true } = {}) {
  try {
    activeDetail = await api.get(`/requisitions/${id}`);
    syncListUrl({ filters: urlFilters, page, detailId: activeDetail.id });
    document.getElementById('requisition-detail-title').textContent = `Đề nghị ${activeDetail.code}`;
    document.getElementById('requisition-detail-body').innerHTML = `
    ${statusFilterNotice(activeDetail.status)}
    <div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">${formatDateTime(activeDetail.createdAt)}</div></div>${statusBadge(activeDetail.status)}</div>
      ${activeDetail.note ? `<div class="alert alert-light border"><strong>Ghi chú:</strong> ${escapeHtml(activeDetail.note)}</div>` : ''}
      ${activeDetail.rejectReason ? `<div class="alert alert-warning border"><strong>Lý do từ chối:</strong> ${escapeHtml(activeDetail.rejectReason)}</div>` : ''}
      <div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Yêu cầu</th><th class="erp-num">Đã duyệt</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${row.approvedQuantity == null ? '—' : formatNumber(row.approvedQuantity)}</td></tr>`).join('')}</tbody></table></div>`;

    const actions = document.getElementById('requisition-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';
    const warehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';

    if (warehouse && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', `<button class="btn btn-outline-danger" type="button" id="detail-reject">Từ chối</button><button class="btn btn-primary" type="button" id="detail-approve">Duyệt theo lượng khả dụng</button>`);
      document.getElementById('detail-approve').addEventListener('click', openApprovalModal);
      document.getElementById('detail-reject').addEventListener('click', rejectRequisition);
    }

    // Tạo phiếu xuất là thao tác thủ công, không chạy tự động khi duyệt đề nghị.
    if (warehouse && activeDetail.status === 'APPROVED') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="detail-create-delivery">Tạo phiếu xuất kho</button>');
      document.getElementById('detail-create-delivery').addEventListener('click', createDelivery);
    }

    if ((profile.role === 'ADMIN' || isStore(profile)) && ['PENDING'].includes(activeDetail.status)) {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-secondary" type="button" id="detail-cancel">Huỷ đề nghị</button>');
      document.getElementById('detail-cancel').addEventListener('click', cancelRequisition);
    }

    if (open) openModal('requisition-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function createDelivery(event) {
  await updateRequisition(event, async ({ id, code }) => {
    const yes = await confirmDialog({
      title: 'Tạo phiếu xuất kho',
      message: `Tạo phiếu xuất kho thủ công từ đề nghị ${code}? Phiếu mới sẽ ở trạng thái chờ duyệt.`,
      confirmText: 'Tạo phiếu xuất',
    });
    if (!yes) return;
    const delivery = await api.post('/deliveries', { requisitionId: id, note: `Tạo từ đề nghị ${code}` });
    toast('Đã tạo phiếu xuất kho', 'success');
    return delivery;
  });
}

async function approveRequisition(event) {
  const form = document.getElementById('requisition-approve-form');
  if (!form.reportValidity()) return;
  const rows = [...form.querySelectorAll('[data-approve-item]')];
  const items = rows.map((row) => ({
    itemId: Number(row.dataset.approveItem),
    approvedQuantity: row.querySelector('[name="approvedQuantity"]').valueAsNumber,
  }));
  const total = items.reduce((sum, item) => {
    const row = rows.find((entry) => Number(entry.dataset.approveItem) === item.itemId);
    return sum + item.approvedQuantity * Number(row.dataset.factor);
  }, 0);
  if (total <= 0) {
    showApprovalError('Tổng lượng duyệt phải lớn hơn 0. Nếu không cấp dòng nào, hãy chọn “Từ chối đề nghị”.');
    rows.find((row) => Number(row.querySelector('[name="approvedQuantity"]').value) === 0)
      ?.querySelector('[name="approvedQuantity"]')?.focus();
    return;
  }

  const unlock = lockSubmitForm(form);
  if (!unlock) return;
  const { id } = activeDetail;
  try {
    await api.patch(`/requisitions/${id}/approve`, { items });
    toast('Đã duyệt đề nghị', 'success');
    closeModal('requisition-approve-modal');
    await loadRequisitions();
  } catch (error) {
    showApprovalError(error.message);
  } finally {
    unlock();
  }
}

function prepareRejectModal() {
  const form = document.getElementById('requisition-reject-form');
  form.reset();
  clearRejectErrors();
  document.getElementById('requisition-reject-context').textContent =
    `Phiếu ${activeDetail.code} · Trạng thái hiện tại: ${activeDetail.status}`;
}

async function rejectRequisition() {
  rejectOrigin = 'detail';
  rejectSubmitted = false;
  prepareRejectModal();
  switchFromDetail('requisition-reject-modal');
}

function rejectFromApproval() {
  const approveModal = document.getElementById('requisition-approve-modal');
  if (!activeDetail || !approveModal?.classList.contains('show')) return;
  approveCloseAction = 'none';
  rejectOrigin = 'approve';
  rejectSubmitted = false;
  prepareRejectModal();
  switchModal('requisition-approve-modal', () => openModal('requisition-reject-modal'));
}

async function openApprovalModal(event) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    // Multi-warehouse: kho kiểm tra tồn là kho phục vụ của đề nghị
    // (activeDetail.warehouse) thay vì "kho đầu tiên" như trước.
    const warehouse = activeDetail.warehouse;
    if (!warehouse?.id) {
      throw new Error('Đề nghị chưa được gán kho phục vụ nên không thể kiểm tra tồn.');
    }

    const items = await Promise.all((activeDetail.items || []).map(async (item) => {
      const productId = Number(item.product?.id ?? item.productId);
      const unitId = Number(item.unit?.id ?? item.unitId);
      const [product, inventory] = await Promise.all([
        api.get(`/products/${productId}`),
        api.get('/inventories', { page: 1, limit: 1, locationId: warehouse.id, productId }),
      ]);
      const unit = (product.productUnits || []).find((entry) =>
        Number(entry.unitId ?? entry.unit?.id) === unitId,
      );
      const factor = Number(unit?.factor);
      if (!Number.isFinite(factor) || factor <= 0) {
        throw new Error(`Không tải được hệ số quy đổi cho ${item.product?.sku || item.product?.name || 'sản phẩm'}.`);
      }
      return {
        item,
        product,
        factor,
        baseUnitName: product.baseUnit?.name || 'ĐVT cơ bản',
        available: Number(inventory.items?.[0]?.quantity || 0),
      };
    }));

    document.getElementById('requisition-approve-title').textContent = `Duyệt đề nghị ${activeDetail.code}`;
    document.getElementById('requisition-approve-description').textContent =
      `Kho kiểm tra ${warehouse.name}. Nhập lượng duyệt theo ĐVT của dòng, trong khoảng 0 đến lượng yêu cầu.`;
    document.getElementById('requisition-approve-error').classList.add('d-none');
    document.getElementById('requisition-approve-items').innerHTML = items.map(({ item, product, factor, baseUnitName, available }) => `
      <div class="erp-unit-row" data-approve-item="${item.id}" data-factor="${factor}" data-base-unit="${escapeHtml(baseUnitName)}" data-available="${available}">
        <div><label class="form-label" for="approved-product-${item.id}">Sản phẩm</label><input class="form-control" id="approved-product-${item.id}" value="${escapeHtml(item.product?.sku || '')} — ${escapeHtml(item.product?.name || '')}" disabled /></div>
        <div><label class="form-label" for="approved-quantity-${item.id}">Lượng duyệt (${escapeHtml(item.unit?.name || '')})</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm lượng duyệt" title="Giảm 1">−</button><input class="form-control" id="approved-quantity-${item.id}" name="approvedQuantity" type="number" min="0" max="${item.quantity}" step="0.001" value="${item.approvedQuantity ?? item.quantity}" required aria-describedby="approved-stock-${item.id} approved-stock-warning-${item.id} approved-base-${item.id}" /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng lượng duyệt" title="Tăng 1">+</button></div></div>
        <div><label class="form-label" for="approved-stock-${item.id}">Tồn khả dụng</label><input class="form-control" id="approved-stock-${item.id}" value="${formatQuantity(available)} ${escapeHtml(baseUnitName)} · ${escapeHtml(product.sku || '')}" disabled /><span class="small text-warning d-none" id="approved-stock-warning-${item.id}" data-stock-warning role="note"></span></div>
        <div><span class="form-label d-block">Quy đổi cơ bản</span><output class="form-control" id="approved-base-${item.id}" aria-label="Lượng quy đổi ra ${escapeHtml(baseUnitName)}">${formatQuantity(Number(item.approvedQuantity ?? item.quantity) * factor)} ${escapeHtml(baseUnitName)}</output></div>
      </div>`).join('');
    bindQuantitySteppers(document.getElementById('requisition-approve-items'));
    document.getElementById('requisition-approve-items').querySelectorAll('[name="approvedQuantity"]').forEach((input) => {
      input.addEventListener('input', updateApprovedTotal);
    });
    updateApprovedTotal();
    approveCloseAction = 'detail';
    switchFromDetail('requisition-approve-modal');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

async function cancelRequisition(event) {
  await updateRequisition(event, async ({ id, code }) => {
    const yes = await confirmDialog({ title: 'Huỷ đề nghị', message: `Huỷ đề nghị ${code}?`, confirmText: 'Huỷ đề nghị', variant: 'danger' });
    if (!yes) return;
    await api.patch(`/requisitions/${id}/cancel`);
    toast('Đã huỷ đề nghị', 'success');
    return true;
  });
}

async function updateRequisition(event, action) {
  const unlock = lockSubmitForm(document.getElementById('requisition-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const detail = activeDetail;
  try {
    const result = await action(detail);
    if (!result) return;
    await Promise.all([showDetail(detail.id), loadRequisitions()]);
    if (result.id) {
      document.getElementById('requisition-detail-body').insertAdjacentHTML('beforeend',
        `<p class="mt-3 mb-0"><a class="btn btn-outline-primary" href="/deliveries?detailId=${result.id}">Mở phiếu xuất ${escapeHtml(result.code)}</a></p>`);
    }
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    unlock();
  }
}

/** ADMIN lập đề nghị thay cửa hàng: nạp danh sách cửa hàng & kho đang hoạt động. */
async function loadAdminScopeOptions() {
  document.getElementById('requisition-admin-scope').classList.remove('d-none');
  const [stores, warehouses] = await Promise.all([
    api.get('/locations', { type: 'STORE', isActive: 'true', limit: 100 }),
    api.get('/locations', { type: 'WAREHOUSE', isActive: 'true', limit: 100 }),
  ]);
  document.getElementById('requisition-store').innerHTML =
    '<option value="">Chọn cửa hàng</option>' +
    (stores.items || []).map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join('');
  document.getElementById('requisition-warehouse').innerHTML =
    '<option value="">Theo quy tắc phục vụ</option>' +
    (warehouses.items || []).map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join('');
}

function bindForm() {
  document.getElementById('requisition-create')?.addEventListener('click', () => {
    document.getElementById('requisition-form').reset();
    document.getElementById('requisition-item-rows').innerHTML = '';
    addItemRow();
    openModal('requisition-modal');
  });
  document.getElementById('requisition-add-row')?.addEventListener('click', addItemRow);
  document.getElementById('requisition-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const items = [...document.querySelectorAll('[data-requisition-item]')].map((row) => ({ productId: Number(row.querySelector('[name="productId"]').value), unitId: Number(row.querySelector('[name="unitId"]').value), quantity: Number(row.querySelector('[name="quantity"]').value) }));
    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) { toast('Vui lòng nhập đủ dòng sản phẩm và số lượng', 'warning'); return; }
    const storeId = isAdmin(profile) ? Number(document.getElementById('requisition-store').value) : undefined;
    if (isAdmin(profile) && !storeId) { toast('Vui lòng chọn cửa hàng lập đề nghị', 'warning'); return; }
    const warehouseId = isAdmin(profile) ? Number(document.getElementById('requisition-warehouse').value) || undefined : undefined;
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try { const created = await api.post('/requisitions', { note: form.elements.note.value.trim() || undefined, items, storeId, warehouseId }); toast('Đã tạo đề nghị cấp hàng', 'success'); page = 1; closeModal('requisition-modal'); await loadRequisitions(created?.id); } catch (error) { toast(error.message, 'error'); } finally { unlock(); }
  });
}

function addItemRow() {
  const container = document.getElementById('requisition-item-rows');
  const row = document.createElement('div');
  const rowNumber = ++itemRowSequence;
  row.className = 'erp-unit-row';
  row.dataset.requisitionItem = '';
  row.innerHTML = `<div><label class="form-label" for="requisition-product-${rowNumber}">Sản phẩm</label><select class="form-select" id="requisition-product-${rowNumber}" name="productId" required><option value="">Chọn sản phẩm</option>${products.map((item) => `<option value="${item.id}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('')}</select></div><div><label class="form-label" for="requisition-unit-${rowNumber}">ĐVT</label><select class="form-select" id="requisition-unit-${rowNumber}" name="unitId" required><option value="">Chọn sản phẩm trước</option></select></div><div><label class="form-label" for="requisition-quantity-${rowNumber}">Số lượng</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng" title="Giảm 1">−</button><input class="form-control" id="requisition-quantity-${rowNumber}" name="quantity" type="number" min="0" step="0.001" value="1" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng" title="Tăng 1">+</button></div></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row aria-label="Bỏ dòng sản phẩm ${rowNumber}" title="Bỏ dòng sản phẩm">${icon('trash-2')}</button>`;
  container.appendChild(row);
  bindQuantitySteppers(row);
  row.querySelector('[name="productId"]').addEventListener('change', (event) => fillUnits(row, Number(event.currentTarget.value)));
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
  document.getElementById('requisition-search').addEventListener('input', debounce(() => { page = 1; loadRequisitions(); }, 300));
  document.getElementById('requisition-status').addEventListener('change', () => { page = 1; loadRequisitions(); });
}

function bindApprovalForm() {
  document.getElementById('requisition-approve-form').addEventListener('submit', (event) => {
    event.preventDefault();
    approveRequisition(event);
  });
  document.getElementById('approve-reject')?.addEventListener('click', rejectFromApproval);
  document.getElementById('requisition-approve-modal').addEventListener('hidden.bs.modal', () => {
    const action = approveCloseAction;
    approveCloseAction = 'none';
    if (action === 'detail' && activeDetail) showDetail(activeDetail.id);
  });
}

function updateApprovedTotal() {
  const totals = new Map();
  document.querySelectorAll('[data-approve-item]').forEach((row) => {
    const quantity = row.querySelector('[name="approvedQuantity"]').valueAsNumber || 0;
    const factor = Number(row.dataset.factor);
    const baseUnit = row.dataset.baseUnit;
    const converted = Math.round(quantity * factor * 1000) / 1000;
    const unitTotal = (totals.get(baseUnit) || 0) + converted;
    totals.set(baseUnit, unitTotal);
    row.querySelector('output').textContent = `${formatQuantity(converted)} ${baseUnit}`;
    const warning = row.querySelector('[data-stock-warning]');
    warning.textContent = converted > Number(row.dataset.available)
      ? `Lượng duyệt vượt tồn khả dụng (${formatQuantity(row.dataset.available)} ${baseUnit}).`
      : '';
    warning.classList.toggle('d-none', !warning.textContent);
  });
  document.getElementById('requisition-approve-total').textContent =
    [...totals].map(([unit, total]) => `${formatQuantity(total)} ${unit}`).join(' · ') || '0';
  showApprovalError('');
}

function showApprovalError(message) {
  const error = document.getElementById('requisition-approve-error');
  error.textContent = message;
  error.classList.toggle('d-none', !message);
}

function bindRejectForm() {
  const form = document.getElementById('requisition-reject-form');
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
      await api.patch(`/requisitions/${activeDetail.id}/reject`, { reason: input.value.trim() });
      toast('Đã từ chối đề nghị', 'success');
      rejectSubmitted = true;
      closeModal('requisition-reject-modal');
      await loadRequisitions();
    } catch (error) {
      const apiError = document.getElementById('requisition-reject-api-error');
      apiError.textContent = error.message;
      apiError.classList.remove('d-none');
    } finally {
      unlock();
    }
  });
  document.getElementById('requisition-reject-modal').addEventListener('hidden.bs.modal', () => {
    if (!activeDetail) return;
    if (!rejectSubmitted && rejectOrigin === 'approve') {
      approveCloseAction = 'detail';
      openModal('requisition-approve-modal');
      return;
    }
    showDetail(activeDetail.id);
  });
}

function validateRejectReason(input, showError) {
  const valid = input.value.trim().length > 0;
  const error = document.getElementById('requisition-reject-error');
  input.setAttribute('aria-invalid', String(showError && !valid));
  input.classList.toggle('is-invalid', showError && !valid);
  error.textContent = showError && !valid ? 'Vui lòng nhập lý do từ chối.' : '';
  return valid;
}

function clearRejectErrors() {
  const input = document.getElementById('requisition-reject-reason');
  input.classList.remove('is-invalid');
  input.setAttribute('aria-invalid', 'false');
  document.getElementById('requisition-reject-error').textContent = '';
  hideRejectApiError();
}

function hideRejectApiError() {
  const error = document.getElementById('requisition-reject-api-error');
  error.textContent = '';
  error.classList.add('d-none');
}

function switchFromDetail(nextModalId) {
  switchingFromDetail = true;
  switchModal('requisition-detail-modal', () => openModal(nextModalId));
}

function statusFilterNotice(status) {
  const selected = document.getElementById('requisition-status').value;
  if (!selected || selected === status) return '';
  return `<div class="alert alert-info py-2 small" role="status">Phiếu đã chuyển sang ${escapeHtml(status)} và không còn khớp bộ lọc ${escapeHtml(selected)}. Bộ lọc hiện tại vẫn được giữ.</div>`;
}
