/**
 * Trang đề nghị cấp hàng: cửa hàng lập đề nghị, kho duyệt (có thể giảm số lượng)
 * hoặc từ chối, và tạo phiếu xuất kho từ đề nghị đã duyệt.
 */

import { requireAuth, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, openModal, renderPagination, statusBadge, toast, showLoading } from '../ui.js';

let profile;
let page = 1;
let products = [];
let activeDetail = null;

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Đề nghị cấp hàng', breadcrumb: 'Nghiệp vụ / Đề nghị cấp hàng' });
  if (isStore(profile)) document.getElementById('requisition-create').classList.remove('d-none');
  await loadProducts();
  await loadRequisitions();
  bindFilters();
  bindForm();
} catch (error) { toast(error.message || 'Không thể tải đề nghị', 'error'); }

async function loadProducts() {
  const result = await api.get('/products', { limit: 100, isActive: true });
  products = result.items || [];
}

async function loadRequisitions() {
  const rows = document.getElementById('requisition-rows');
  showLoading(rows, 'Đang tải đề nghị…');
  const search = document.getElementById('requisition-search').value.trim();
  const status = document.getElementById('requisition-status').value;
  try {
    const result = await api.get('/requisitions', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có đề nghị cấp hàng');
    else rows.innerHTML = result.items.map((item) => `<tr>
      <td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.store?.name || '')}</td><td>${statusBadge(item.status)}</td><td>${formatNumber(item.items?.length || 0)} dòng</td><td>${escapeHtml(item.note || '—')}</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
      <td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-requisition-detail="${item.id}">Chi tiết</button></td>
    </tr>`).join('');
    renderPagination(document.getElementById('requisition-pagination'), result.meta, (target) => { page = target; loadRequisitions(); });
    document.querySelectorAll('[data-requisition-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.requisitionDetail))));
  } catch (error) { rows.innerHTML = emptyRow(7, error.message); }
}

async function showDetail(id) {
  try {
    activeDetail = await api.get(`/requisitions/${id}`);
    document.getElementById('requisition-detail-title').textContent = `Đề nghị ${activeDetail.code}`;
    document.getElementById('requisition-detail-body').innerHTML = `
      <div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">${formatDateTime(activeDetail.createdAt)}</div></div>${statusBadge(activeDetail.status)}</div>
      ${activeDetail.note ? `<div class="alert alert-light border"><strong>Ghi chú:</strong> ${escapeHtml(activeDetail.note)}</div>` : ''}
      <div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Yêu cầu</th><th class="erp-num">Đã duyệt</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${row.approvedQuantity == null ? '—' : formatNumber(row.approvedQuantity)}</td></tr>`).join('')}</tbody></table></div>`;

    const actions = document.getElementById('requisition-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';
    const warehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';

    if (warehouse && activeDetail.status === 'PENDING') {
      actions.insertAdjacentHTML('beforeend', `<button class="btn btn-outline-danger" type="button" id="detail-reject">Từ chối</button><button class="btn btn-primary" type="button" id="detail-approve">Duyệt</button>`);
      document.getElementById('detail-approve').addEventListener('click', approveRequisition);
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

    openModal('requisition-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function createDelivery() {
  const yes = await confirmDialog({
    title: 'Tạo phiếu xuất kho',
    message: `Tạo phiếu xuất kho thủ công từ đề nghị ${activeDetail.code}? Phiếu mới sẽ ở trạng thái chờ duyệt.`,
    confirmText: 'Tạo phiếu xuất',
    variant: 'primary',
  });
  if (!yes) return;
  try {
    await api.post('/deliveries', {
      requisitionId: activeDetail.id,
      note: `Tạo từ đề nghị ${activeDetail.code}`,
    });
    toast('Đã tạo phiếu xuất kho', 'success');
    closeModal('requisition-detail-modal');
    await loadRequisitions();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function approveRequisition() {
  const items = (activeDetail.items || []).map((row) => ({ itemId: row.id, approvedQuantity: Number(row.quantity) }));
  const yes = await confirmDialog({ title: 'Duyệt đề nghị', message: `Duyệt đề nghị ${activeDetail.code} với số lượng yêu cầu?`, confirmText: 'Duyệt', variant: 'primary' });
  if (!yes) return;
  try { await api.patch(`/requisitions/${activeDetail.id}/approve`, { items }); toast('Đã duyệt đề nghị', 'success'); closeModal('requisition-detail-modal'); await loadRequisitions(); } catch (error) { toast(error.message, 'error'); }
}

async function rejectRequisition() {
  const reason = window.prompt('Nhập lý do từ chối:', 'Không đủ hàng tại kho');
  if (reason == null) return;
  try { await api.patch(`/requisitions/${activeDetail.id}/reject`, { reason }); toast('Đã từ chối đề nghị', 'success'); closeModal('requisition-detail-modal'); await loadRequisitions(); } catch (error) { toast(error.message, 'error'); }
}

async function cancelRequisition() {
  const yes = await confirmDialog({ title: 'Huỷ đề nghị', message: `Huỷ đề nghị ${activeDetail.code}?`, confirmText: 'Huỷ đề nghị', variant: 'danger' });
  if (!yes) return;
  try { await api.patch(`/requisitions/${activeDetail.id}/cancel`); toast('Đã huỷ đề nghị', 'success'); closeModal('requisition-detail-modal'); await loadRequisitions(); } catch (error) { toast(error.message, 'error'); }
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
    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) { toast('Vui lòng nhập đủ dòng hàng và số lượng', 'warning'); return; }
    try { await api.post('/requisitions', { note: form.elements.note.value.trim() || undefined, items }); toast('Đã tạo đề nghị cấp hàng', 'success'); closeModal('requisition-modal'); await loadRequisitions(); } catch (error) { toast(error.message, 'error'); }
  });
}

function addItemRow() {
  const container = document.getElementById('requisition-item-rows');
  const row = document.createElement('div'); row.className = 'erp-unit-row'; row.dataset.requisitionItem = '';
  row.innerHTML = `<div><label class="form-label">Sản phẩm</label><select class="form-select" name="productId"><option value="">Chọn sản phẩm</option>${products.map((item) => `<option value="${item.id}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('')}</select></div><div><label class="form-label">ĐVT</label><select class="form-select" name="unitId"><option value="">Chọn sản phẩm trước</option></select></div><div><label class="form-label">Số lượng</label><input class="form-control" name="quantity" type="number" min="0.001" step="0.001" value="1" /></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row>×</button>`;
  container.appendChild(row);
  row.querySelector('[name="productId"]').addEventListener('change', () => fillUnits(row, Number(row.querySelector('[name="productId"]').value)));
  row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
}

async function fillUnits(row, productId) {
  const select = row.querySelector('[name="unitId"]');
  if (!productId) { select.innerHTML = '<option value="">Chọn sản phẩm trước</option>'; return; }
  try { const product = await api.get(`/products/${productId}`); select.innerHTML = (product.productUnits || []).map((config) => `<option value="${config.unitId}">${escapeHtml(config.unit?.name || '')} ×${formatNumber(config.factor)}</option>`).join(''); } catch (error) { toast(error.message, 'error'); }
}

function bindFilters() {
  document.getElementById('requisition-search').addEventListener('input', debounce(() => { page = 1; loadRequisitions(); }, 300));
  document.getElementById('requisition-status').addEventListener('change', () => { page = 1; loadRequisitions(); });
}
