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
let profile;

// Bảng màu cho biểu đồ cơ cấu nhóm hàng.
const CHART_COLORS = ['#0d9488', '#2563eb', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2'];

try {
  profile = await requireAuth(['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER']);
  mountLayout(profile, {
    title: 'Tổng quan',
    breadcrumb: 'Trang chủ',
  });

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

  try {
    const [summary, revenueByStore, topProducts, categoryStructure] =
      await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/dashboard/revenue-by-store'),
        api.get('/dashboard/top-products', { limit: 5, orderBy: 'revenue' }),
        api.get('/dashboard/category-structure'),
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
