/**
 * Trang phiếu xuất kho: duyệt phiếu, cửa hàng xác nhận số thực nhận, tạo phiếu
 * xuất bổ sung cho phần thiếu và huỷ phiếu.
 */

import { requireAuth, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { bindQuantitySteppers, closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, highlightListRow, lockSubmitForm, openModal, renderPagination, statusBadge, switchModal, toast, showLoading } from '../ui.js';
import { readDetailId, readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

let profile;
let page = readListPage();
let activeDetail = null;
let switchingFromDetail = false;
let confirmTransitionComplete = false;
const detailId = readDetailId();
const urlFilters = { search: '#delivery-search', status: '#delivery-status' };

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Phiếu xuất kho', breadcrumb: 'Nghiệp vụ / Phiếu xuất kho' });
  restoreQueryFilters(urlFilters);
  await loadDeliveries();
  bindFilters();
  bindConfirmForm();
  document.getElementById('delivery-detail-modal').addEventListener('hidden.bs.modal', () => {
    if (switchingFromDetail) {
      switchingFromDetail = false;
      return;
    }
    syncListUrl({ filters: urlFilters, page, detailId: null });
  });
  document.getElementById('delivery-confirm-modal').addEventListener('hidden.bs.modal', () => {
    if (confirmTransitionComplete) {
      confirmTransitionComplete = false;
      return;
    }
    if (activeDetail) showDetail(activeDetail.id);
  });
  if (Number.isSafeInteger(detailId) && detailId > 0) await showDetail(detailId);
  subscribeDeliveryEvents();
} catch (error) { toast(error.message || 'Không thể tải phiếu xuất', 'error'); }

function subscribeDeliveryEvents() {
  subscribeDomainEvents({
    modules: ['deliveries'],
    onEvents: async (events) => {
      const latest = events[events.length - 1];
      const notice = [...events].reverse().find((event) => event.actorId !== profile.id);
      if (notice) toast(formatDomainEventMessage(notice), 'info', 5000);

      const highlightId = page === 1 && (latest?.action === 'created' || latest?.action === 'supplemented')
        ? latest.id
        : null;
      await loadDeliveries(highlightId, { silent: true });

      const detailOpen = document.getElementById('delivery-detail-modal').classList.contains('show');
      const confirmOpen = document.getElementById('delivery-confirm-modal').classList.contains('show');
      if (detailOpen && !confirmOpen && activeDetail?.id) {
        const shouldRefreshDetail = events.some((event) => event.id === activeDetail.id || event.action === 'supplemented');
        if (shouldRefreshDetail) await showDetail(activeDetail.id, { open: false });
      }
    },
  });
}

async function loadDeliveries(highlightId = null, { silent = false } = {}) {
  syncListUrl({ filters: urlFilters, page });
  const rows = document.getElementById('delivery-rows');
  if (!silent) showLoading(rows, 'Đang tải phiếu xuất…');
  const search = document.getElementById('delivery-search').value.trim();
  const status = document.getElementById('delivery-status').value;
  try {
    const result = await api.get('/deliveries', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có phiếu xuất kho');
    else rows.innerHTML = result.items.map((item) => `<tr data-delivery-row="${item.id}">
      <td><code>${escapeHtml(item.code)}</code>${item.parentDeliveryId ? '<div class="small text-secondary">Phiếu bổ sung</div>' : ''}</td><td>${escapeHtml(item.store?.name || '')}</td><td>${item.requisition?.code ? `<code>${escapeHtml(item.requisition.code)}</code>` : '—'}</td><td>${statusBadge(item.status)}</td><td>${escapeHtml(item.note || '—')}</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
      <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-delivery-detail="${item.id}" aria-label="Xem chi tiết phiếu xuất ${escapeHtml(item.code)}">Chi tiết</button></td>
    </tr>`).join('');
    renderPagination(document.getElementById('delivery-pagination'), result.meta, (target) => { page = target; loadDeliveries(); });
    if (highlightId && !highlightListRow(`[data-delivery-row="${Number(highlightId)}"]`) && !silent) {
      toast('Phiếu xuất đã tạo nhưng không khớp bộ lọc hiện tại.', 'warning');
    }
    document.querySelectorAll('[data-delivery-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.deliveryDetail))));
  } catch (error) { if (!silent) rows.innerHTML = emptyRow(7, error.message); }
}

/** Hiển thị chi tiết và thao tác theo trạng thái phiếu xuất. */
async function showDetail(id, { open = true } = {}) {
  try {
    activeDetail = await api.get(`/deliveries/${id}`);
    syncListUrl({ filters: urlFilters, page, detailId: activeDetail.id });
    document.getElementById('delivery-detail-title').textContent = `Phiếu xuất ${activeDetail.code}`;
    document.getElementById('delivery-detail-body').innerHTML = `
      ${statusFilterNotice(activeDetail.status)}
      <div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">Kho: ${escapeHtml(activeDetail.warehouse?.name || '')} · ${formatDateTime(activeDetail.createdAt)}</div></div>${statusBadge(activeDetail.status)}</div>
      ${activeDetail.note ? `<div class="alert alert-light border">${escapeHtml(activeDetail.note)}</div>` : ''}
      <div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Xuất</th><th class="erp-num">Thực nhận</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${row.receivedQuantity == null ? '—' : formatNumber(row.receivedQuantity)}</td></tr>`).join('')}</tbody></table></div>`;

    if (activeDetail.requisition) {
      const { code, status } = activeDetail.requisition;
      document.getElementById('delivery-detail-body').insertAdjacentHTML('beforeend', `
        <div class="d-flex align-items-center gap-2 mt-3">
          <a href="/requisitions?detailId=${activeDetail.requisitionId}">Đề nghị ${escapeHtml(code)}</a>${statusBadge(status)}
        </div>`);
    }
    if (activeDetail.openSupplement) {
      const { id: supplementId, code } = activeDetail.openSupplement;
      document.getElementById('delivery-detail-body').insertAdjacentHTML('beforeend', `
        <div class="mt-2"><a href="/deliveries?detailId=${supplementId}">Phiếu bổ sung ${escapeHtml(code)} đang xử lý</a></div>`);
    }

    const actions = document.getElementById('delivery-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';
    const warehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';

    if (warehouse && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="delivery-approve">Duyệt xuất kho</button><button class="btn btn-outline-secondary" type="button" id="delivery-cancel">Huỷ</button>');
      document.getElementById('delivery-approve').addEventListener('click', approveDelivery);
      document.getElementById('delivery-cancel').addEventListener('click', cancelDelivery);
    }
    if ((profile.role === 'ADMIN' || isStore(profile)) && activeDetail.status === 'APPROVED') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="delivery-confirm-open">Xác nhận nhận hàng</button>');
      document.getElementById('delivery-confirm-open').addEventListener('click', openConfirm);
    }
    if (warehouse && activeDetail.canCreateSupplement) {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-primary" type="button" id="delivery-supplement">Tạo phiếu bổ sung</button>');
      document.getElementById('delivery-supplement').addEventListener('click', supplementDelivery);
    }
    if (open) openModal('delivery-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function approveDelivery(event) {
  const unlock = lockSubmitForm(document.getElementById('delivery-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const { id, code } = activeDetail;
  try {
    const yes = await confirmDialog({ title: 'Duyệt phiếu xuất', message: `Duyệt và trừ tồn kho theo phiếu ${code}?`, confirmText: 'Duyệt xuất kho', variant: 'primary' });
    if (!yes) return;
    await api.patch(`/deliveries/${id}/approve`);
    toast('Đã duyệt phiếu xuất', 'success');
    await Promise.all([showDetail(id), loadDeliveries()]);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    unlock();
  }
}

async function cancelDelivery(event) {
  const unlock = lockSubmitForm(document.getElementById('delivery-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const { id, code } = activeDetail;
  try {
    const yes = await confirmDialog({ title: 'Huỷ phiếu xuất', message: `Huỷ phiếu xuất ${code}?`, confirmText: 'Huỷ phiếu', variant: 'danger' });
    if (!yes) return;
    await api.patch(`/deliveries/${id}/cancel`);
    toast('Đã huỷ phiếu xuất', 'success');
    await Promise.all([showDetail(id), loadDeliveries()]);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    unlock();
  }
}

// Nhập số thực nhận từng dòng để backend tính phần thiếu/hỏng.
function openConfirm() {
  const unlock = lockSubmitForm(document.getElementById('delivery-detail-modal'));
  if (!unlock) return;
  document.getElementById('delivery-confirm-form').reset();
  document.getElementById('delivery-confirm-title').textContent = `Xác nhận nhận hàng ${activeDetail.code}`;
  document.getElementById('delivery-confirm-items').innerHTML = (activeDetail.items || []).map((row) => `
    <div class="erp-unit-row" data-confirm-item="${row.id}"><div><label class="form-label" for="delivery-product-${row.id}">Sản phẩm</label><input class="form-control" id="delivery-product-${row.id}" value="${escapeHtml(row.product?.name || '')}" disabled /></div><div><label class="form-label" for="delivery-quantity-${row.id}">Xuất</label><input class="form-control" id="delivery-quantity-${row.id}" value="${formatNumber(row.quantity)} ${escapeHtml(row.unit?.name || '')}" disabled /></div><div><label class="form-label" for="delivery-received-${row.id}">Thực nhận</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng thực nhận" title="Giảm 1">−</button><input class="form-control" id="delivery-received-${row.id}" name="receivedQuantity" type="number" min="0" max="${row.quantity}" step="0.001" value="${row.quantity}" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng thực nhận" title="Tăng 1">+</button></div></div><div><label class="form-label" for="delivery-note-${row.id}">Ghi chú thiếu/hỏng</label><input class="form-control" id="delivery-note-${row.id}" name="itemNote" maxlength="255" /></div></div>`).join('');
  bindQuantitySteppers(document.getElementById('delivery-confirm-items'));
  switchFromDetail('delivery-confirm-modal', unlock);
}

function bindConfirmForm() {
  document.getElementById('delivery-confirm-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    const { id } = activeDetail;
    try {
      const items = [...form.querySelectorAll('[data-confirm-item]')].map((row) => ({
        itemId: Number(row.dataset.confirmItem),
        receivedQuantity: row.querySelector('[name="receivedQuantity"]').valueAsNumber,
        note: row.querySelector('[name="itemNote"]').value.trim() || undefined,
      }));
      await api.patch(`/deliveries/${id}/confirm`, { note: form.elements.note.value.trim() || undefined, items });
      toast('Đã xác nhận nhận hàng', 'success');
      confirmTransitionComplete = true;
      switchModal('delivery-confirm-modal', () => showDetail(id));
      await loadDeliveries();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      unlock();
    }
  });
}

async function supplementDelivery(event) {
  const unlock = lockSubmitForm(document.getElementById('delivery-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const { id, code } = activeDetail;
  try {
    const yes = await confirmDialog({ title: 'Xuất hàng bổ sung', message: `Tạo phiếu bổ sung cho các phần thiếu/hỏng của ${code}?`, confirmText: 'Tạo bổ sung', variant: 'primary' });
    if (!yes) return;
    const created = await api.post(`/deliveries/${id}/supplement`, { note: `Bổ sung thiếu/hỏng cho ${code}` });
    toast('Đã tạo phiếu xuất bổ sung', 'success');
    page = 1;
    await Promise.all([showDetail(id), loadDeliveries(created?.id)]);
  } catch (error) {
    toast(error.message, 'error');
    await showDetail(id);
  } finally {
    unlock();
  }
}

function bindFilters() {
  document.getElementById('delivery-search').addEventListener('input', debounce(() => { page = 1; loadDeliveries(); }, 300));
  document.getElementById('delivery-status').addEventListener('change', () => { page = 1; loadDeliveries(); });
}

function switchFromDetail(nextModalId, beforeOpen = () => {}) {
  switchingFromDetail = true;
  switchModal('delivery-detail-modal', () => {
    beforeOpen();
    openModal(nextModalId);
  });
}

function statusFilterNotice(status) {
  const selected = document.getElementById('delivery-status').value;
  if (!selected || selected === status) return '';
  return `<div class="alert alert-info py-2 small" role="status">Phiếu đã chuyển sang ${escapeHtml(status)} và không còn khớp bộ lọc ${escapeHtml(selected)}. Bộ lọc hiện tại vẫn được giữ.</div>`;
}
