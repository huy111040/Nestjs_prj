/**
 * Trang tổng quan: tải số liệu tổng hợp, doanh thu theo cửa hàng, cơ cấu nhóm hàng
 * và top sản phẩm để vẽ thẻ số liệu và bảng xếp hạng.
 */

import { requireAuth } from '../auth.js';
import { mountLayout } from '../layout.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import {
  emptyRow,
  escapeHtml,
  formatCurrency,
  formatNumber,
  showLoading,
  toast,
} from '../ui.js';

const content = document.getElementById('dashboard-content');
const monthInput = document.getElementById('dashboard-month');
const warehouseSelect = document.getElementById('dashboard-warehouse');
const storeSelect = document.getElementById('dashboard-store');
const exportBtn = document.getElementById('btn-export-word');
let profile;

// Bảng màu cho biểu đồ cơ cấu nhóm hàng.
const CHART_COLORS = ['#0d9488', '#2563eb', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2'];

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthRange(month) {
  const value = /^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')
    ? month
    : currentMonthValue();
  const [yearStr, monthStr] = value.split('-');
  const lastDay = new Date(Number(yearStr), Number(monthStr), 0).getDate();
  return {
    month: value,
    from: `${yearStr}-${monthStr}-01`,
    to: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

function currentFilters() {
  const { month, from, to } = monthRange(monthInput?.value);
  const canPickStore =
    profile?.role === 'ADMIN' || profile?.role === 'WAREHOUSE_MANAGER';
  const storeId = canPickStore && storeSelect?.value ? Number(storeSelect.value) : undefined;
  // Quản lý kho luôn bị ép về kho của mình ở backend nên không cần gửi;
  // ADMIN chọn kho từ dropdown (đề phòng chọn cả kho lẫn cửa hàng thì
  // backend sẽ ưu tiên cửa hàng).
  const warehouseId =
    profile?.role === 'ADMIN' && warehouseSelect?.value
      ? Number(warehouseSelect.value)
      : undefined;
  return { month, from, to, storeId, warehouseId };
}

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, {
    title: 'Tổng quan',
    breadcrumb: 'Trang chủ',
  });

  if (monthInput) monthInput.value = currentMonthValue();
  await initWarehouseFilter();
  await initStoreFilter();
  bindDashboardActions();
  await loadDashboard();
  subscribeDashboardEvents();

  if (new URLSearchParams(window.location.search).get('forbidden') === '1') {
    toast('Bạn không có quyền truy cập trang đó', 'warning');
  }
} catch (error) {
  if (error.message !== 'FORBIDDEN' && error.message !== 'UNAUTHENTICATED') {
    toast(error.message || 'Không thể tải dashboard', 'error');
  }
}

/**
 * Dropdown lọc theo kho (STEP 9, đa kho): ADMIN chọn được; WAREHOUSE_MANAGER
 * chỉ xem được số liệu của kho mình nên dropdown bị khoá vào đúng kho đó.
 */
async function initWarehouseFilter() {
  if (!warehouseSelect) return;
  const canPickWarehouse = profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';
  if (!canPickWarehouse) {
    warehouseSelect.hidden = true;
    warehouseSelect.value = '';
    return;
  }

  warehouseSelect.hidden = false;
  try {
    const locations = await api.get('/locations', {
      limit: 100,
      type: 'WAREHOUSE',
      isActive: 'true',
    });
    const warehouses = locations.items || [];
    warehouseSelect.innerHTML = [
      '<option value="">Tất cả kho</option>',
      ...warehouses.map(
        (warehouse) =>
          `<option value="${warehouse.id}">${escapeHtml(warehouse.code)} — ${escapeHtml(warehouse.name)}</option>`,
      ),
    ].join('');

    if (profile.role === 'WAREHOUSE_MANAGER') {
      // Kho của quản lý kho là bắt buộc (backend cũng ép lại), nên khoá dropdown.
      warehouseSelect.value = profile.locationId ? String(profile.locationId) : '';
      warehouseSelect.disabled = true;
    }
  } catch (error) {
    toast(error.message || 'Không thể tải danh sách kho', 'warning');
  }
}

async function initStoreFilter() {
  if (!storeSelect) return;
  const canPickStore =
    profile.role === 'ADMIN' || profile.role === 'WAREHOUSE_MANAGER';
  if (!canPickStore) {
    storeSelect.hidden = true;
    storeSelect.value = '';
    return;
  }

  storeSelect.hidden = false;
  try {
    const locations = await api.get('/locations', { limit: 100 });
    const stores = (locations.items || []).filter((item) => item.type === 'STORE');
    storeSelect.innerHTML = [
      '<option value="">Tất cả cửa hàng</option>',
      ...stores.map(
        (store) =>
          `<option value="${store.id}">${escapeHtml(store.code)} — ${escapeHtml(store.name)}</option>`,
      ),
    ].join('');
  } catch (error) {
    toast(error.message || 'Không thể tải danh sách cửa hàng', 'warning');
  }
}

function bindDashboardActions() {
  monthInput?.addEventListener('change', () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthInput.value)) {
      monthInput.value = currentMonthValue();
    }
    loadDashboard();
  });

  warehouseSelect?.addEventListener('change', () => {
    loadDashboard();
  });

  storeSelect?.addEventListener('change', () => {
    loadDashboard();
  });

  exportBtn?.addEventListener('click', exportWordReport);
}

async function exportWordReport() {
  if (!exportBtn) return;
  const { month, storeId, warehouseId } = currentFilters();
  const originalHtml = exportBtn.innerHTML;
  exportBtn.disabled = true;
  exportBtn.textContent = 'Đang xuất file…';

  try {
    const { blob, filename } = await api.download(
      '/dashboard/export-word',
      {
        month,
        ...(storeId ? { storeId } : {}),
        ...(warehouseId ? { warehouseId } : {}),
      },
      `bao-cao-thong-ke-${month}.docx`,
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast(`Đã xuất báo cáo ${filename}`, 'success');
  } catch (error) {
    toast(error.message || 'Không thể xuất báo cáo Word', 'error');
  } finally {
    exportBtn.disabled = false;
    exportBtn.innerHTML = originalHtml;
  }
}

function subscribeDashboardEvents() {
  subscribeDomainEvents({
    modules: ['requisitions', 'deliveries', 'returns', 'sales', 'stock-imports'],
    onEvents: async (events) => {
      const notice = [...events].reverse().find((event) => event.actorId !== profile.id);
      if (notice) toast(formatDomainEventMessage(notice), 'info', 5000);
      await loadDashboard({ silent: true });
    },
  });
}

async function loadDashboard({ silent = false } = {}) {
  if (!silent) showLoading(content, 'Đang tải dữ liệu tổng quan…');

  const { from, to, storeId, warehouseId } = currentFilters();
  const params = {
    from,
    to,
    ...(storeId ? { storeId } : {}),
    ...(warehouseId ? { warehouseId } : {}),
  };

  try {
    const [summary, revenueByStore, topProducts, categoryStructure] =
      await Promise.all([
        api.get('/dashboard/summary', params),
        api.get('/dashboard/revenue-by-store', params),
        api.get('/dashboard/top-products', { ...params, limit: 5, orderBy: 'revenue' }),
        api.get('/dashboard/category-structure', params),
      ]);

    renderSummary(summary);
    renderTopStores(revenueByStore);
    renderTopProducts(topProducts);
    renderCategoryStructure(categoryStructure);
  } catch (error) {
    if (silent) return;
    content.innerHTML = `
      <div class="alert alert-danger d-flex gap-2 align-items-start">
        ${icon('alert-triangle')}
        <div>
          <strong>Không thể tải dashboard.</strong>
          <div class="small mt-1">${escapeHtml(error.message || '')}</div>
        </div>
      </div>`;
  }
}

/**
 * Thẻ số liệu: icon màu, nhãn nhỏ in hoa và giá trị lớn căn tabular.
 */
function statCard({ label, value, hint, tone = '', glyph = 'chart-column' }) {
  return `
    <div class="erp-stat ${tone}">
      <div class="erp-stat__head">
        <span class="erp-stat__icon">${icon(glyph)}</span>
        <span class="erp-stat__label">${escapeHtml(label)}</span>
      </div>
      <div class="erp-stat__value">${value}</div>
      ${hint ? `<div class="erp-stat__hint">${hint}</div>` : ''}
    </div>`;
}

function renderSummary(summary) {
  content.innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-12 col-sm-6 col-xl-3">
        ${statCard({
          label: 'Doanh thu',
          value: formatCurrency(summary.revenue),
          hint: `${icon('receipt', { className: 'erp-icon--sm' })}Phiếu bán đã ghi nhận`,
          tone: 'erp-stat--blue',
          glyph: 'wallet',
        })}
      </div>
      <div class="col-12 col-sm-6 col-xl-3">
        ${statCard({
          label: 'Phiếu bán',
          value: formatNumber(summary.salesCount),
          hint: `${icon('package', { className: 'erp-icon--sm' })}Đã bán ${formatNumber(
            summary.soldQuantity,
          )} ĐVT cơ bản`,
          tone: 'erp-stat--green',
          glyph: 'shopping-cart',
        })}
      </div>
      <div class="col-12 col-sm-6 col-xl-3">
        ${statCard({
          label: 'Chờ xử lý',
          value: formatNumber(
            summary.pendingRequisitions + summary.pendingDeliveries + summary.pendingReturns,
          ),
          hint: `${icon('clock', { className: 'erp-icon--sm' })}Đề nghị · xuất kho · trả hàng`,
          tone: 'erp-stat--amber',
          glyph: 'clock',
        })}
      </div>
      <div class="col-12 col-sm-6 col-xl-3">
        ${statCard({
          label: 'Tồn thấp',
          value: formatNumber(summary.lowStockCount),
          hint: `${icon(
            'alert-triangle',
            { className: 'erp-icon--sm' },
          )}Dưới ${formatNumber(summary.lowStockThreshold)} ĐVT cơ bản`,
          tone: 'erp-stat--red',
          glyph: 'boxes',
        })}
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-xl-7">
        <div class="erp-card h-100">
          <div class="card-header">
            ${icon('trending-up')}
            <span>Doanh thu theo cửa hàng</span>
            <span class="erp-badge erp-badge--teal ms-auto">Mới cập nhật</span>
          </div>
          <div class="erp-card__body" id="store-revenue-table"></div>
        </div>
      </div>
      <div class="col-12 col-xl-5">
        <div class="erp-card h-100">
          <div class="card-header">${icon('pie-chart')}<span>Cơ cấu nhóm hàng đã xuất</span></div>
          <div class="erp-card__body" id="category-structure"></div>
        </div>
      </div>
    </div>

    <div class="erp-card">
      <div class="card-header">
        ${icon('sparkles')}
        <span>Top sản phẩm theo doanh thu</span>
        <span class="erp-card__subtitle ms-auto">5 sản phẩm dẫn đầu</span>
      </div>
      <div class="erp-table-wrap">
        <table class="table align-middle">
          <thead><tr>
            <th style="width:56px">#</th><th>Mã SKU</th><th>Sản phẩm</th>
            <th class="erp-num">Số lượng bán</th><th class="erp-num">Doanh thu</th>
          </tr></thead>
          <tbody id="top-product-rows"></tbody>
        </table>
      </div>
    </div>`;
}

function renderTopStores(rows) {
  const target = document.getElementById('store-revenue-table');
  if (!rows.length) {
    target.innerHTML = `<div class="erp-table-empty">
      <span class="erp-table-empty__icon">${icon('database')}</span>
      <strong>Chưa có doanh thu</strong>
      <div>Doanh thu sẽ hiển thị sau khi ghi nhận phiếu bán.</div>
    </div>`;
    return;
  }

  const total = rows.reduce((sum, row) => sum + Number(row.revenue || 0), 0);
  const max = Math.max(...rows.map((row) => Number(row.revenue || 0)), 1);
  target.innerHTML = rows
    .map((row) => {
      const revenue = Number(row.revenue || 0);
      const percent = Math.round((revenue / max) * 100);
      const share = total > 0 ? ((revenue / total) * 100).toFixed(1) : '0';
      return `
        <div class="erp-rank-row">
          <div class="erp-rank-row__head">
            <span class="erp-rank-row__name">${escapeHtml(row.storeName || row.storeCode || '')}</span>
            <span class="erp-rank-row__code">${escapeHtml(row.storeCode || '')}</span>
            <span class="erp-rank-row__value">${formatCurrency(revenue)}</span>
          </div>
          <div class="erp-progress" title="${percent}%">
            <span style="width:${percent}%"></span>
          </div>
          <div class="small erp-muted">Chiếm ${share}% tổng doanh thu</div>
        </div>`;
    })
    .join('');
}

function renderTopProducts(rows) {
  const target = document.getElementById('top-product-rows');
  if (!rows.length) {
    target.innerHTML = emptyRow(5, 'Chưa có sản phẩm bán ra');
    return;
  }
  target.innerHTML = rows
    .map(
      (row, index) => `
      <tr>
        <td><span class="erp-badge erp-badge--gray">${index + 1}</span></td>
        <td><code>${escapeHtml(row.sku)}</code></td>
        <td>
          <div class="erp-cell-strong">${escapeHtml(row.name)}</div>
          <div class="erp-cell-sub">ĐVT cơ bản: ${escapeHtml(row.baseUnit || '—')}</div>
        </td>
        <td class="erp-num">${formatNumber(row.quantity)}</td>
        <td class="erp-num erp-money">${formatCurrency(row.revenue)}</td>
      </tr>`,
    )
    .join('');
}

function renderCategoryStructure(rows) {
  const target = document.getElementById('category-structure');
  if (!rows.length) {
    target.innerHTML = `<div class="erp-table-empty">
      <span class="erp-table-empty__icon">${icon('database')}</span>
      <strong>Chưa có dữ liệu xuất kho</strong>
    </div>`;
    return;
  }

  target.innerHTML = rows
    .map((row, index) => {
      const color = CHART_COLORS[index % CHART_COLORS.length];
      return `
      <div class="d-flex align-items-start gap-2 mb-3">
        <span class="erp-dot mt-2" style="width:9px;height:9px;background:${color}"></span>
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between mb-1">
            <span class="erp-cell-strong">${escapeHtml(row.categoryName)}</span>
            <strong style="font-variant-numeric:tabular-nums">${Number(row.percentage).toFixed(2)}%</strong>
          </div>
          <div class="erp-progress">
            <span style="width:${row.percentage}%;background:${color}"></span>
          </div>
          <div class="small erp-muted mt-1">
            ${formatNumber(row.quantity)} ĐVT · ${formatCurrency(row.value)}
          </div>
        </div>
      </div>`;
    })
    .join('');
}
