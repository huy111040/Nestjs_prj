/**
 * Trang trả hàng: cửa hàng lập phiếu trả kèm lý do, kho duyệt/từ chối và xác nhận
 * đã nhận hàng trả.
 */

import { requireAuth, isStore } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, openModal, renderPagination, statusBadge, toast, showLoading } from '../ui.js';

let profile;
let page = 1;
let products = [];
let activeDetail = null;
const reasonLabels = { DAMAGED: 'Hư hỏng', EXPIRED: 'Hết hạn', WRONG_ITEM: 'Sai hàng', EXCESS: 'Trả thừa', OTHER: 'Khác' };

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, { title: 'Trả hàng', breadcrumb: 'Nghiệp vụ / Trả hàng' });
  if (isStore(profile)) document.getElementById('return-create').classList.remove('d-none');
  await loadProducts();
  await loadReturns();
  bindFilters();
  bindForm();
} catch (error) { toast(error.message || 'Không thể tải phiếu trả', 'error'); }

async function loadProducts() {
  const result = await api.get('/products', { limit: 100, isActive: true });
  products = result.items || [];
}

async function loadReturns() {
  const rows = document.getElementById('return-rows');
  showLoading(rows, 'Đang tải phiếu trả…');
  const search = document.getElementById('return-search').value.trim();
  const status = document.getElementById('return-status').value;
  try {
    const result = await api.get('/returns', { page, limit: 10, ...(search ? { search } : {}), ...(status ? { status } : {}) });
    if (!result.items?.length) rows.innerHTML = emptyRow(7, 'Chưa có phiếu trả hàng');
    else rows.innerHTML = result.items.map((item) => `<tr><td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.store?.name || '')}</td><td>${escapeHtml(reasonLabels[item.reason] || item.reason)}</td><td>${statusBadge(item.status)}</td><td>${formatNumber(item.items?.length || 0)} dòng</td><td class="text-secondary small">${formatDateTime(item.createdAt)}</td><td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-return-detail="${item.id}">Chi tiết</button></td></tr>`).join('');
    renderPagination(document.getElementById('return-pagination'), result.meta, (target) => { page = target; loadReturns(); });
    document.querySelectorAll('[data-return-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.returnDetail))));
  } catch (error) { rows.innerHTML = emptyRow(7, error.message); }
}

async function showDetail(id) {
  try {
    activeDetail = await api.get(`/returns/${id}`);
    document.getElementById('return-detail-title').textContent = `Phiếu trả ${activeDetail.code}`;
    document.getElementById('return-detail-body').innerHTML = `<div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">${escapeHtml(reasonLabels[activeDetail.reason] || activeDetail.reason)} · ${formatDateTime(activeDetail.createdAt)}</div></div>${statusBadge(activeDetail.status)}</div>${activeDetail.note ? `<div class="alert alert-light border">${escapeHtml(activeDetail.note)}</div>` : ''}<div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">Số lượng</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td></tr>`).join('')}</tbody></table></div>`;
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
    openModal('return-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function approveReturn() { const yes = await confirmDialog({ title: 'Duyệt phiếu trả', message: `Duyệt phiếu trả ${activeDetail.code} và trừ tồn cửa hàng?`, confirmText: 'Duyệt', variant: 'primary' }); if (!yes) return; try { await api.patch(`/returns/${activeDetail.id}/approve`); toast('Đã duyệt phiếu trả', 'success'); closeModal('return-detail-modal'); await loadReturns(); } catch (error) { toast(error.message, 'error'); } }
async function rejectReturn() { const reason = window.prompt('Nhập lý do từ chối:', 'Không đủ điều kiện trả hàng'); if (reason == null) return; try { await api.patch(`/returns/${activeDetail.id}/reject`, { reason }); toast('Đã từ chối phiếu trả', 'success'); closeModal('return-detail-modal'); await loadReturns(); } catch (error) { toast(error.message, 'error'); } }
async function confirmReturn() { const yes = await confirmDialog({ title: 'Xác nhận đã nhận hàng trả', message: `Kho xác nhận đã nhận hàng của phiếu ${activeDetail.code}?`, confirmText: 'Xác nhận nhận', variant: 'primary' }); if (!yes) return; try { await api.patch(`/returns/${activeDetail.id}/confirm`, {}); toast('Kho đã nhận hàng trả', 'success'); closeModal('return-detail-modal'); await loadReturns(); } catch (error) { toast(error.message, 'error'); } }
async function cancelReturn() { const yes = await confirmDialog({ title: 'Huỷ phiếu trả', message: `Huỷ phiếu trả ${activeDetail.code}?`, confirmText: 'Huỷ', variant: 'danger' }); if (!yes) return; try { await api.patch(`/returns/${activeDetail.id}/cancel`); toast('Đã huỷ phiếu trả', 'success'); closeModal('return-detail-modal'); await loadReturns(); } catch (error) { toast(error.message, 'error'); } }

function bindForm() {
  document.getElementById('return-create')?.addEventListener('click', () => { document.getElementById('return-form').reset(); document.getElementById('return-item-rows').innerHTML = ''; addItemRow(); openModal('return-modal'); });
  document.getElementById('return-add-row')?.addEventListener('click', addItemRow);
  document.getElementById('return-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget;
    const items = [...document.querySelectorAll('[data-return-item]')].map((row) => ({ productId: Number(row.querySelector('[name="productId"]').value), unitId: Number(row.querySelector('[name="unitId"]').value), quantity: Number(row.querySelector('[name="quantity"]').value) }));
    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) { toast('Vui lòng nhập đủ dòng hàng và số lượng', 'warning'); return; }
    try { await api.post('/returns', { reason: form.elements.reason.value, note: form.elements.note.value.trim() || undefined, items }); toast('Đã tạo phiếu trả hàng', 'success'); closeModal('return-modal'); await loadReturns(); } catch (error) { toast(error.message, 'error'); }
  });
}

function addItemRow() {
  const container = document.getElementById('return-item-rows'); const row = document.createElement('div'); row.className = 'erp-unit-row'; row.dataset.returnItem = '';
  row.innerHTML = `<div><label class="form-label">Sản phẩm</label><select class="form-select" name="productId"><option value="">Chọn sản phẩm</option>${products.map((item) => `<option value="${item.id}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)}</option>`).join('')}</select></div><div><label class="form-label">ĐVT</label><select class="form-select" name="unitId"><option value="">Chọn sản phẩm trước</option></select></div><div><label class="form-label">Số lượng</label><input class="form-control" name="quantity" type="number" min="0.001" step="0.001" value="1" /></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row>×</button>`;
  container.appendChild(row); row.querySelector('[name="productId"]').addEventListener('change', () => fillUnits(row, Number(row.querySelector('[name="productId"]').value))); row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
}
async function fillUnits(row, productId) { const select = row.querySelector('[name="unitId"]'); if (!productId) { select.innerHTML = '<option value="">Chọn sản phẩm trước</option>'; return; } try { const product = await api.get(`/products/${productId}`); select.innerHTML = (product.productUnits || []).map((config) => `<option value="${config.unitId}">${escapeHtml(config.unit?.name || '')} ×${formatNumber(config.factor)}</option>`).join(''); } catch (error) { toast(error.message, 'error'); } }
function bindFilters() { document.getElementById('return-search').addEventListener('input', debounce(() => { page = 1; loadReturns(); }, 300)); document.getElementById('return-status').addEventListener('change', () => { page = 1; loadReturns(); }); }
