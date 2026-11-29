/**
 * Trang phiếu xuất kho: duyệt phiếu, cửa hàng xác nhận số thực nhận, tạo phiếu
 * xuất bổ sung cho phần thiếu và huỷ phiếu.
 */

import { requireAuth, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, openModal, renderPagination, statusBadge, toast, showLoading } from '../ui.js';

let profile;
let page = 1;
let activeDetail = null;

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Phiếu xuất kho', breadcrumb: 'Nghiệp vụ / Phiếu xuất kho' });
  await loadDeliveries();
  bindFilters();
  bindConfirmForm();
} catch (error) { toast(error.message || 'Không thể tải phiếu xuất', 'error'); }

async function loadDeliveries() {
  const rows = document.getElementById('delivery-rows');
  showLoading(rows, 'Đang tải phiếu xuất…');
  const search = document.getElementById('delivery-search').value.trim();
  const status = document.getElementById('delivery-status').value;
  try {
    const result = await api.get('/deliveries', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có phiếu xuất kho');
    else rows.innerHTML = result.items.map((item) => `<tr>
      <td><code>${escapeHtml(item.code)}</code>${item.parentDeliveryId ? '<div class="small text-secondary">Phiếu bổ sung</div>' : ''}</td><td>${escapeHtml(item.store?.name || '')}</td><td>${item.requisition?.code ? `<code>${escapeHtml(item.requisition.code)}</code>` : '—'}</td><td>${statusBadge(item.status)}</td><td>${escapeHtml(item.note || '—')}</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
      <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-delivery-detail="${item.id}">Chi tiết</button></td>
    </tr>`).join('');
    renderPagination(document.getElementById('delivery-pagination'), result.meta, (target) => { page = target; loadDeliveries(); });
    document.querySelectorAll('[data-delivery-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.deliveryDetail))));
  } catch (error) { rows.innerHTML = emptyRow(7, error.message); }
}

/** Hiển thị chi tiết và thao tác theo trạng thái phiếu xuất. */
async function showDetail(id) {
  try {
    activeDetail = await api.get(`/deliveries/${id}`);
    document.getElementById('delivery-detail-title').textContent = `Phiếu xuất ${activeDetail.code}`;
    document.getElementById('delivery-detail-body').innerHTML = `
      <div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">Kho: ${escapeHtml(activeDetail.warehouse?.name || '')} · ${formatDateTime(activeDetail.createdAt)}</div></div>${statusBadge(activeDetail.status)}</div>
      ${activeDetail.note ? `<div class="alert alert-light border">${escapeHtml(activeDetail.note)}</div>` : ''}
      <div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Xuất</th><th class="erp-num">Thực nhận</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${row.receivedQuantity == null ? '—' : formatNumber(row.receivedQuantity)}</td></tr>`).join('')}</tbody></table></div>`;

    const actions = document.getElementById('delivery-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';
    const warehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';

    if (warehouse && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="delivery-approve">Duyệt xuất kho</button><button class="btn btn-outline-secondary" type="button" id="delivery-cancel">Huỷ</button>');
      document.getElementById('delivery-approve').addEventListener('click', approveDelivery);
      document.getElementById('delivery-cancel').addEventListener('click', cancelDelivery);
    }
    if (isStore(profile) && activeDetail.status === 'APPROVED') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-primary" type="button" id="delivery-confirm-open">Xác nhận nhận hàng</button>');
      document.getElementById('delivery-confirm-open').addEventListener('click', openConfirm);
    }
    if (warehouse && activeDetail.status === 'RECEIVED') {
      const missing = (activeDetail.items || []).some((row) => Number(row.receivedQuantity ?? row.quantity) < Number(row.quantity));
      if (missing) {
        actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-primary" type="button" id="delivery-supplement">Tạo phiếu bổ sung</button>');
        document.getElementById('delivery-supplement').addEventListener('click', supplementDelivery);
      }
    }
    openModal('delivery-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function approveDelivery() {
  const yes = await confirmDialog({ title: 'Duyệt phiếu xuất', message: `Duyệt và trừ tồn kho theo phiếu ${activeDetail.code}?`, confirmText: 'Duyệt xuất kho', variant: 'primary' });
  if (!yes) return;
  try { await api.patch(`/deliveries/${activeDetail.id}/approve`); toast('Đã duyệt phiếu xuất', 'success'); closeModal('delivery-detail-modal'); await loadDeliveries(); } catch (error) { toast(error.message, 'error'); }
}

async function cancelDelivery() {
  const yes = await confirmDialog({ title: 'Huỷ phiếu xuất', message: `Huỷ phiếu xuất ${activeDetail.code}?`, confirmText: 'Huỷ phiếu', variant: 'danger' });
  if (!yes) return;
  try { await api.patch(`/deliveries/${activeDetail.id}/cancel`); toast('Đã huỷ phiếu xuất', 'success'); closeModal('delivery-detail-modal'); await loadDeliveries(); } catch (error) { toast(error.message, 'error'); }
}

// Nhập số thực nhận từng dòng để backend tính phần thiếu/hỏng.
function openConfirm() {
  document.getElementById('delivery-confirm-form').reset();
  document.getElementById('delivery-confirm-items').innerHTML = (activeDetail.items || []).map((row) => `
    <div class="erp-unit-row" data-confirm-item="${row.id}"><div><label class="form-label">Sản phẩm</label><input class="form-control" value="${escapeHtml(row.product?.name || '')}" disabled /></div><div><label class="form-label">Xuất</label><input class="form-control" value="${formatNumber(row.quantity)} ${escapeHtml(row.unit?.name || '')}" disabled /></div><div><label class="form-label">Thực nhận</label><input class="form-control" name="receivedQuantity" type="number" min="0" step="0.001" value="${row.quantity}" /></div><div><label class="form-label">Ghi chú thiếu/hỏng</label><input class="form-control" name="itemNote" maxlength="255" /></div></div>`).join('');
  closeModal('delivery-detail-modal');
  openModal('delivery-confirm-modal');
}

function bindConfirmForm() {
  document.getElementById('delivery-confirm-form').addEventListener('submit', async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    const form = event.currentTarget;
    const items = [...document.querySelectorAll('[data-confirm-item]')].map((row) => ({ itemId: Number(row.dataset.confirmItem), receivedQuantity: Number(row.querySelector('[name="receivedQuantity"]').value), note: row.querySelector('[name="itemNote"]').value.trim() || undefined }));
    if (items.some((item) => !Number.isFinite(item.receivedQuantity) || item.receivedQuantity < 0)) { toast('Số lượng thực nhận không hợp lệ', 'warning'); return; }
    try { await api.patch(`/deliveries/${activeDetail.id}/confirm`, { note: form.elements.note.value.trim() || undefined, items }); toast('Đã xác nhận nhận hàng', 'success'); closeModal('delivery-confirm-modal'); await loadDeliveries(); } catch (error) { toast(error.message, 'error'); }
  });
}

async function supplementDelivery() {
  const yes = await confirmDialog({ title: 'Xuất hàng bổ sung', message: `Tạo phiếu bổ sung cho các phần thiếu/hỏng của ${activeDetail.code}?`, confirmText: 'Tạo bổ sung', variant: 'primary' });
  if (!yes) return;
  try { await api.post(`/deliveries/${activeDetail.id}/supplement`, { note: `Bổ sung thiếu/hỏng cho ${activeDetail.code}` }); toast('Đã tạo phiếu xuất bổ sung', 'success'); closeModal('delivery-detail-modal'); await loadDeliveries(); } catch (error) { toast(error.message, 'error'); }
}

function bindFilters() {
  document.getElementById('delivery-search').addEventListener('input', debounce(() => { page = 1; loadDeliveries(); }, 300));
  document.getElementById('delivery-status').addEventListener('change', () => { page = 1; loadDeliveries(); });
}
