/**
 * Trang bán hàng: lập đơn tại quầy từ danh mục hàng còn tồn, xem danh sách phiếu
 * bán, đối soát theo nhân viên và huỷ phiếu kèm lý do.
 */

import { requireAuth, isStore, isStoreStaff, isStoreSide, canCreateSale, canCancelSale, ROLE_LABELS } from '../auth.js';
import { mountLayout } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { bindQuantitySteppers, closeModal, confirmDialog, debounce, emptyRow, escapeHtml, formatCurrency, formatDate, formatDateTime, formatNumber, highlightListRow, lockSubmitForm, openModal, renderPagination, statusBadge, toast, todayISO, showLoading } from '../ui.js';
import { readDetailId, readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

let profile;
let page = readListPage();
let sellable = [];
let activeDetail = null;
let creators = [];
let itemRowSequence = 0;
const initialDetailId = readDetailId();
const requestedSeller = new URLSearchParams(window.location.search).get('seller');
const urlFilters = {
  search: '#sale-search',
  status: '#sale-status',
  from: '#sale-from',
  to: '#sale-to',
  store: '#sale-store',
  seller: '#sale-created-by',
};

try {
  profile = await requireAuth();
  // Vai trò văn phòng chỉ tra soát hoá đơn, không phải màn bán tại quầy.
  const backOffice = !isStoreSide(profile);
  mountLayout(profile, {
    title: backOffice ? 'Phiếu bán hàng' : 'Bán hàng',
    breadcrumb: backOffice ? 'Báo cáo / Phiếu bán hàng' : 'Nghiệp vụ / Bán hàng',
  });
  applyHeaderForRole(profile, backOffice);

  // Cả quản lý cửa hàng và nhân viên bán hàng đều được nhập đơn tại quầy.
  if (canCreateSale(profile)) document.getElementById('sale-create').classList.remove('d-none');

  // Bộ lọc cửa hàng chỉ dành cho vai trò xem được nhiều cửa hàng.
  if (backOffice) await loadStoreFilter();
  restoreQueryFilters({
    search: urlFilters.search,
    status: urlFilters.status,
    from: urlFilters.from,
    to: urlFilters.to,
    store: urlFilters.store,
  });
  if (requestedSeller && !isStoreStaff(profile) && document.getElementById('sale-created-by')) {
    await loadSellerFilter();
    document.getElementById('sale-created-by').value = requestedSeller;
  }
  // Ô lọc theo người bán chỉ hữu ích với quản lý cửa hàng trở lên,
  // vì nhân viên luôn bị giới hạn ở đơn do chính mình tạo.
  if (!isStoreStaff(profile)) document.getElementById('sale-filter-creator-wrap').classList.remove('d-none');

  if (canCreateSale(profile)) await loadSellableProducts();
  await loadSales();
  bindFilters();
  bindForm();
  document.getElementById('sale-detail-modal').addEventListener('hidden.bs.modal', () => {
    syncListUrl({ filters: urlFilters, page, detailId: null });
  });
  if (initialDetailId) await showDetail(initialDetailId);
  subscribeSaleEvents();
} catch (error) { toast(error.message || 'Không thể tải phiếu bán', 'error'); }

function subscribeSaleEvents() {
  subscribeDomainEvents({
    modules: ['sales', 'deliveries', 'returns'],
    onEvents: async (events) => {
      const latestSale = [...events].reverse().find((event) => event.module === 'sales');
      const notice = [...events].reverse().find(
        (event) => event.actorId !== profile.id && event.module === 'sales',
      );
      if (notice) toast(formatDomainEventMessage(notice), 'info', 5000);

      if (canCreateSale(profile)) {
        await loadSellableProducts().catch(() => {});
      }
      if (latestSale) {
        const highlightId = page === 1 && latestSale.action === 'created' ? latestSale.id : null;
        await loadSales(highlightId, { silent: true });

        const detailOpen = document.getElementById('sale-detail-modal').classList.contains('show');
        if (detailOpen && activeDetail?.id && events.some((event) => event.module === 'sales' && event.id === activeDetail.id)) {
          await showDetail(activeDetail.id, { open: false });
        }
      }
    },
  });
}

/**
 * Đổi tiêu đề trang và mô tả theo vai trò: cửa hàng thấy màn bán tại quầy,
 * văn phòng thấy màn tra soát hoá đơn.
 */
function applyHeaderForRole(profile, backOffice) {
  const heading = document.querySelector('.erp-page-header h1');
  const description = document.querySelector('.erp-page-header p');
  if (heading) heading.textContent = backOffice ? 'Phiếu bán hàng' : 'Bán hàng';
  if (description) {
    description.textContent = backOffice
      ? 'Tra soát hoá đơn bán ra theo cửa hàng, người bán và khoảng thời gian; huỷ phiếu phải ghi lý do.'
      : 'Mỗi lần lưu là một đơn bán (hoá đơn) tại quầy; giá được snapshot theo ĐVT và tồn kho cửa hàng trừ ngay.';
  }
  document.title = `${backOffice ? 'Phiếu bán hàng' : 'Bán hàng'} · ERP Tạp hoá`;
}

/**
 * Nạp danh sách cửa hàng cho bộ lọc của quản trị viên và quản lý kho.
 * Chỉ lấy địa điểm loại cửa hàng để không trộn kho trung tâm vào bộ lọc.
 */
async function loadStoreFilter() {
  const wrap = document.getElementById('sale-filter-store-wrap');
  const select = document.getElementById('sale-store');
  if (!wrap || !select) return;
  try {
    const result = await api.get('/locations', { limit: 100, type: 'STORE' });
    select.insertAdjacentHTML('beforeend', (result.items || [])
      .map((item) => `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`)
      .join(''));
    wrap.classList.remove('d-none');
  } catch {
    // Không có danh sách cửa hàng thì vẫn xem được toàn bộ phiếu.
  }
}

/**
 * Nạp danh sách người bán theo cửa hàng đang chọn.
 * Dùng API chuyên dụng nên bộ lọc luôn đủ người, kể cả người chưa xuất hiện
 * trong trang phiếu hiện tại.
 */
async function loadSellerFilter() {
  const select = document.getElementById('sale-created-by');
  if (!select) return;
  const storeId = document.getElementById('sale-store')?.value;
  try {
    const sellers = (await api.get('/sales/sellers', storeId ? { storeId } : {})) || [];
    const current = select.value;
    select.innerHTML = '<option value="">Tất cả người bán</option>' + sellers
      .map((item) => `<option value="${item.id}">${escapeHtml(item.fullName || item.username)}${item.role === 'STORE_MANAGER' ? ' (CH trưởng)' : item.role === 'STORE_STAFF' ? ' (Nhân viên)' : ''}</option>`)
      .join('');
    select.value = sellers.some((item) => String(item.id) === current) ? current : '';
  } catch {
    // Giữ nguyên lựa chọn cũ nếu không tải được danh sách.
  }
}

/**
 * Tải danh sách mặt hàng còn tồn tại chính cửa hàng đang đăng nhập.
 * Chỉ những sản phẩm còn hàng mới xuất hiện trong ô chọn khi lập đơn,
 * tránh nhân viên chọn mặt hàng đã hết hoặc thuộc cửa hàng khác.
 */
async function loadSellableProducts() {
  sellable = (await api.get('/sales/sellable-products')) || [];
}

/** Tên người bán kèm vai trò, ví dụ "Quản lý cửa hàng 1 (Quản lý cửa hàng)". */
function sellerLabel(creator) {
  if (!creator) return '—';
  const name = creator.fullName || creator.username;
  const role = ROLE_LABELS[creator.role];
  return role ? `${name} (${role})` : name;
}

/**
 * Tổng hợp danh sách người bán từ các phiếu đã tải để quản lý cửa hàng lọc đơn.
 * Cách này không cần quyền quản trị người dùng và luôn phản ánh đúng người
 * thực sự đã lập phiếu tại cửa hàng.
 */
function rememberCreators(items) {
  const known = new Map(creators.map((item) => [item.id, item]));
  for (const item of items || []) {
    if (item.creator && !known.has(item.creator.id)) {
      known.set(item.creator.id, item.creator);
    }
  }
  creators = [...known.values()];
  fillCreatorFilter();
}

function fillCreatorFilter() {
  const select = document.getElementById('sale-created-by');
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">Tất cả người bán</option>' + creators
    .map((item) => `<option value="${item.id}">${escapeHtml(item.fullName || item.username)}</option>`)
    .join('');
  select.value = current;
}

async function loadSales(highlightId = null, { silent = false } = {}) {
  syncListUrl({ filters: urlFilters, page });
  const rows = document.getElementById('sale-rows');
  if (!silent) showLoading(rows, 'Đang tải phiếu bán…');
  const search = document.getElementById('sale-search').value.trim();
  const status = document.getElementById('sale-status').value;
  const from = document.getElementById('sale-from').value;
  const to = document.getElementById('sale-to').value;
  const createdBy = document.getElementById('sale-created-by')?.value;
  const storeId = document.getElementById('sale-store')?.value;
  try {
    const result = await api.get('/sales', {
      page,
      limit: 10,
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(createdBy ? { createdBy } : {}),
      ...(storeId && !isStoreSide(profile) ? { storeId } : {}),
    });
    if (!result.items?.length) rows.innerHTML = emptyRow(8, 'Chưa có phiếu bán hàng');
    else rows.innerHTML = result.items.map((item) => `<tr data-sale-row="${item.id}"><td><code>${escapeHtml(item.code)}</code></td><td>${escapeHtml(item.store?.name || '')}</td><td>${escapeHtml(sellerLabel(item.creator))}</td><td>${formatDate(item.saleDate)}</td><td>${statusBadge(item.status)}</td><td class="erp-num erp-money">${formatCurrency(item.totalRevenue)}</td><td>${formatNumber(item.items?.length || 0)} sản phẩm</td><td class="text-end"><button class="btn btn-outline-primary btn-sm" type="button" data-sale-detail="${item.id}" aria-label="Xem chi tiết phiếu bán ${escapeHtml(item.code)}">Chi tiết</button></td></tr>`).join('');
    if (highlightId && !highlightListRow(`[data-sale-row="${Number(highlightId)}"]`) && !silent) {
      toast('Phiếu bán đã ghi nhận nhưng không khớp bộ lọc hiện tại.', 'warning');
    }
    rememberCreators(result.items);
    renderPagination(document.getElementById('sale-pagination'), result.meta, (target) => { page = target; loadSales(); });
    document.querySelectorAll('[data-sale-detail]').forEach((button) => button.addEventListener('click', () => showDetail(Number(button.dataset.saleDetail))));
  } catch (error) { if (!silent) rows.innerHTML = emptyRow(8, error.message); }
}

/**
 * Hiển thị chi tiết phiếu bán theo dữ liệu snapshot đã lưu.
 * Giá từng dòng, tổng doanh thu và số lượng quy đổi không được tính lại từ giá
 * sản phẩm hiện tại để tránh làm sai lịch sử bán hàng đã ghi nhận.
 */
async function showDetail(id, { open = true } = {}) {
  try {
    activeDetail = await api.get(`/sales/${id}`);
    syncListUrl({ filters: urlFilters, page, detailId: activeDetail.id });
    document.getElementById('sale-detail-title').textContent = `Phiếu bán ${activeDetail.code}`;
    document.getElementById('sale-detail-body').innerHTML = `${statusFilterNotice(activeDetail.status)}<div class="d-flex justify-content-between mb-3"><div><strong>${escapeHtml(activeDetail.store?.name || '')}</strong><div class="text-secondary small">Người bán: <strong>${escapeHtml(activeDetail.creator?.fullName || activeDetail.creator?.username || '—')}</strong>${activeDetail.creator?.role ? ` · ${escapeHtml(ROLE_LABELS[activeDetail.creator.role] || activeDetail.creator.role)}` : ''}</div><div class="text-secondary small">Ngày bán: ${formatDate(activeDetail.saleDate)} · Lập lúc ${formatDateTime(activeDetail.createdAt)}</div>${activeDetail.status === 'CANCELLED' ? `<div class="alert alert-warning py-2 px-3 mt-2 mb-0 small"><strong>Đã huỷ:</strong> ${escapeHtml(activeDetail.cancelReason || '—')}${activeDetail.cancelledAt ? ` · ${formatDateTime(activeDetail.cancelledAt)}` : ''}</div>` : ''}</div>${statusBadge(activeDetail.status)}</div>${activeDetail.note ? `<div class="alert alert-light border">${escapeHtml(activeDetail.note)}</div>` : ''}<div class="erp-table-wrap"><table class="table"><thead><tr><th>Mã</th><th>Sản phẩm</th><th>ĐVT</th><th class="erp-num">SL bán</th><th class="erp-num">Đơn giá snapshot</th><th class="erp-num">Doanh thu</th></tr></thead><tbody>${(activeDetail.items || []).map((row) => `<tr><td><code>${escapeHtml(row.product?.sku || '')}</code></td><td>${escapeHtml(row.product?.name || '')}</td><td>${escapeHtml(row.unit?.name || '')}</td><td class="erp-num">${formatNumber(row.quantity)}</td><td class="erp-num">${formatCurrency(row.unitPrice)}</td><td class="erp-num erp-money">${formatCurrency(row.revenue)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="5" class="text-end">Tổng</th><th class="erp-num">${formatCurrency(activeDetail.totalRevenue)}</th></tr></tfoot></table></div>`;
    const actions = document.getElementById('sale-detail-actions');
    actions.innerHTML = '<button class="btn btn-light" type="button" data-bs-dismiss="modal">Đóng</button>';

    // Nhân viên bán hàng không được huỷ phiếu để tránh tự bán rồi tự hoàn tồn.
    if (canCancelSale(profile) && activeDetail.status === 'RECORDED') {
      actions.insertAdjacentHTML('beforeend', '<button class="btn btn-outline-danger" type="button" id="sale-cancel">Huỷ phiếu và hoàn tồn</button>');
      document.getElementById('sale-cancel').addEventListener('click', cancelSale);
    }
    if (open) openModal('sale-detail-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function cancelSale(event) {
  const unlock = lockSubmitForm(document.getElementById('sale-detail-modal'), event.currentTarget);
  if (!unlock) return;
  const { id, code } = activeDetail;
  try {
    const reason = window.prompt(
      `Nhập lý do huỷ phiếu ${code} (bắt buộc, tối thiểu 3 ký tự):`,
      '',
    );
    if (reason === null) return;
    if (reason.trim().length < 3) {
      toast('Vui lòng nhập lý do huỷ ít nhất 3 ký tự', 'warning');
      return;
    }
    const yes = await confirmDialog({
      title: 'Huỷ phiếu bán',
      message: `Huỷ phiếu ${code} và hoàn lại tồn kho cửa hàng?\nLý do: ${reason.trim()}`,
      confirmText: 'Huỷ & hoàn tồn',
      variant: 'danger',
    });
    if (!yes) return;
    await api.patch(`/sales/${id}/cancel`, { reason: reason.trim() });
    toast('Đã huỷ phiếu và hoàn tồn', 'success');
    await Promise.all([showDetail(id), loadSales()]);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    unlock();
  }
}

function bindForm() {
  document.getElementById('sale-create')?.addEventListener('click', async () => {
    // Tải lại tồn kho trước khi mở form để số lượng còn bán luôn là mới nhất.
    try { await loadSellableProducts(); } catch (error) { toast(error.message, 'error'); return; }
    resetSaleForm();
    openModal('sale-modal');
  });
  document.getElementById('sale-add-row')?.addEventListener('click', () => { addItemRow(); updatePreview(); });

  // Lưu và mở ngay form trống cho khách tiếp theo, phục vụ nhập đơn liên tục tại quầy.
  document.getElementById('sale-save-new')?.addEventListener('click', () => {
    const form = document.getElementById('sale-form');
    if (form.dataset.submitting === '1' || !form.reportValidity()) return;
    form.dataset.keepOpen = '1';
    form.requestSubmit();
  });

  document.getElementById('sale-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget;
    const keepOpen = form.dataset.keepOpen === '1';
    form.dataset.keepOpen = '';

    const items = [...document.querySelectorAll('[data-sale-item]')].map((row) => ({ productId: Number(row.querySelector('[name="productId"]').value), unitId: Number(row.querySelector('[name="unitId"]').value), quantity: Number(row.querySelector('[name="quantity"]').value) }));
    if (!items.length || items.some((item) => !item.productId || !item.unitId || !Number.isFinite(item.quantity) || item.quantity <= 0)) { toast('Vui lòng nhập đủ dòng sản phẩm và số lượng', 'warning'); return; }
    const unlock = lockSubmitForm(form);
    if (!unlock) return;
    try {
      const created = await api.post('/sales', { saleDate: form.elements.saleDate.value || undefined, note: form.elements.note.value.trim() || undefined, items });
      toast('Đã ghi nhận đơn bán', 'success');
      // Cập nhật lại tồn kho để đơn kế tiếp không chọn quá số lượng còn lại.
      await loadSellableProducts().catch((error) => toast(error.message, 'warning'));
      page = 1;
      await loadSales(created?.id);
      if (keepOpen) {
        resetSaleForm();
      } else {
        closeModal('sale-modal');
      }
    } catch (error) {
      toast(error.message, 'error');
      // Tồn kho có thể đã thay đổi do quầy khác bán trước: tải lại để đồng bộ.
      try { await loadSellableProducts(); } catch { /* giữ nguyên danh sách cũ */ }
    } finally { unlock(); }
  });
}

/** Đưa form bán hàng về trạng thái ban đầu để nhập đơn kế tiếp. */
function resetSaleForm() {
  const form = document.getElementById('sale-form');
  form.reset();
  form.elements.saleDate.value = todayISO();
  document.getElementById('sale-item-rows').innerHTML = '';
  addItemRow();
  updatePreview();
}

function addItemRow() {
  const container = document.getElementById('sale-item-rows');
  const row = document.createElement('div');
  const rowNumber = ++itemRowSequence;
  row.className = 'erp-unit-row';
  row.dataset.saleItem = '';
  // Ô chọn chỉ gồm mặt hàng còn tồn tại cửa hàng, kèm số tồn để nhân viên biết còn bán được bao nhiêu.
  row.innerHTML = `<div><label class="form-label" for="sale-product-${rowNumber}">Sản phẩm</label><select class="form-select" id="sale-product-${rowNumber}" name="productId" required><option value="">Chọn sản phẩm còn hàng</option>${sellable.map((item) => `<option value="${item.productId}">${escapeHtml(item.sku)} — ${escapeHtml(item.name)} (còn ${formatNumber(item.availableQuantity)} ${escapeHtml(item.baseUnitName || '')})</option>`).join('')}</select></div><div><label class="form-label" for="sale-unit-${rowNumber}">ĐVT</label><select class="form-select" id="sale-unit-${rowNumber}" name="unitId" required><option value="">Chọn sản phẩm trước</option></select></div><div><label class="form-label" for="sale-quantity-${rowNumber}">Số lượng</label><div class="input-group erp-quantity-control"><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="-1" aria-label="Giảm số lượng" title="Giảm 1">−</button><input class="form-control" id="sale-quantity-${rowNumber}" name="quantity" type="number" min="0" step="0.001" value="1" required /><button class="btn btn-outline-secondary" type="button" data-quantity-adjust="1" aria-label="Tăng số lượng" title="Tăng 1">+</button></div></div><button class="btn btn-outline-danger btn-icon" type="button" data-remove-row aria-label="Bỏ dòng sản phẩm ${rowNumber}" title="Bỏ dòng sản phẩm">${icon('trash-2')}</button>`;
  container.appendChild(row);
  bindQuantitySteppers(row);
  row.querySelector('[name="productId"]').addEventListener('change', () => fillUnits(row, Number(row.querySelector('[name="productId"]').value)));
  row.querySelector('[name="quantity"]').addEventListener('input', () => updatePreview());
  row.querySelector('[data-remove-row]').addEventListener('click', () => { row.remove(); updatePreview(); });
  updatePreview();
}

/**
 * Nạp danh sách ĐVT còn đủ hàng cho dòng đang chọn.
 * Chỉ dùng dữ liệu tồn kho đã tải ở đầu trang, nên không phát sinh thêm request
 * và nhân viên không thấy ĐVT vượt quá số lượng còn bán được.
 */
function fillUnits(row, productId) {
  const select = row.querySelector('[name="unitId"]');
  const quantityInput = row.querySelector('[name="quantity"]');
  row.dataset.currentProductId = productId ? String(productId) : '';
  const item = sellable.find((entry) => entry.productId === productId);

  if (!item) {
    select.innerHTML = '<option value="">Chọn sản phẩm trước</option>';
    quantityInput.removeAttribute('max');
    updatePreview();
    return;
  }

  select.innerHTML = item.productUnits.map((config) => `<option value="${config.unitId}" data-price="${config.price}" data-factor="${config.factor}" data-max="${config.availableInUnit}">${escapeHtml(config.unitName || '')} ×${formatNumber(config.factor)} · ${formatCurrency(config.price)} · còn ${formatNumber(config.availableInUnit)}</option>`).join('');
  select.onchange = () => applyUnitLimit(row);
  applyUnitLimit(row);
}

/** Giới hạn số lượng nhập theo tồn kho của ĐVT đang chọn. */
function applyUnitLimit(row) {
  const select = row.querySelector('[name="unitId"]');
  const quantityInput = row.querySelector('[name="quantity"]');
  const option = select.selectedOptions?.[0];
  const max = Number(option?.dataset?.max || 0);

  if (max > 0) {
    quantityInput.max = String(max);
    quantityInput.title = `Tối đa ${formatNumber(max)} ${option.textContent?.split('×')[0]?.trim() || ''}`.trim();
  } else {
    quantityInput.removeAttribute('max');
    quantityInput.removeAttribute('title');
  }
  updatePreview();
}

// Chỉ là giá trị dự kiến trên UI; backend vẫn tính doanh thu chính thức.
function updatePreview() {
  let total = 0;
  document.querySelectorAll('[data-sale-item]').forEach((row) => {
    const select = row.querySelector('[name="unitId"]');
    const option = select?.selectedOptions?.[0];
    const quantity = Number(row.querySelector('[name="quantity"]')?.value || 0);
    const price = Number(option?.dataset?.price || 0);
    if (Number.isFinite(quantity) && quantity > 0) total += quantity * price;
  });
  document.getElementById('sale-total-preview').textContent = formatCurrency(total);
}

function bindFilters() {
  document.getElementById('sale-search').addEventListener('input', debounce(() => { page = 1; loadSales(); }, 300));
  document.getElementById('sale-status').addEventListener('change', () => { page = 1; loadSales(); });
  document.getElementById('sale-from').addEventListener('change', () => { page = 1; loadSales(); });
  document.getElementById('sale-to').addEventListener('change', () => { page = 1; loadSales(); });
  document.getElementById('sale-created-by')?.addEventListener('change', () => { page = 1; loadSales(); });

  // Đổi cửa hàng thì nạp lại danh sách người bán của cửa hàng đó rồi tải lại phiếu,
  // tránh tình trạng chọn người bán của cửa hàng khác làm bảng trống.
  document.getElementById('sale-store')?.addEventListener('change', async () => {
    page = 1;
    const creatorSelect = document.getElementById('sale-created-by');
    if (creatorSelect) creatorSelect.value = '';
    await loadSellerFilter();
    await loadSales();
  });
}

function statusFilterNotice(status) {
  const selected = document.getElementById('sale-status').value;
  if (!selected || selected === status) return '';
  return `<div class="alert alert-info py-2 small" role="status">Phiếu đã chuyển sang ${escapeHtml(status)} và không còn khớp bộ lọc ${escapeHtml(selected)}. Bộ lọc hiện tại vẫn được giữ.</div>`;
}
