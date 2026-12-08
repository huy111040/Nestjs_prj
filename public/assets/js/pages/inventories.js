/**
 * Trang tồn kho: xem số tồn theo địa điểm và tab lịch sử giao dịch (thẻ kho).
 *
 * Tab lịch sử bị ẩn với nhân viên bán hàng vì đây là số liệu vận hành.
 */

import { requireAuth, isStoreSide } from '../auth.js';
import { mountLayout } from '../layout.js';
import { api } from '../api.js';
import { formatDomainEventMessage, subscribeDomainEvents } from '../events.js';
import { activeBadge, debounce, emptyRow, escapeHtml, formatDateTime, formatNumber, renderPagination, showLoading, toast } from '../ui.js';
import { readListPage, restoreQueryFilters, syncListUrl } from '../url-state.js';

// Bảng nhãn loại giao dịch. Phải khai báo trước khối await ở đầu tệp vì
// loadHistory() dùng tới nó ngay khi trang vừa nạp.
const HISTORY_TYPE_LABELS = {
  IMPORT: 'Nhập kho',
  DELIVERY_OUT: 'Xuất kho',
  DELIVERY_IN: 'Nhận hàng',
  RETURN_OUT: 'Trả hàng',
  RETURN_IN: 'Kho nhận hàng trả',
  SALE: 'Bán hàng',
};

function historyTypeLabel(type) {
  return `<span class="erp-badge erp-badge--gray">${escapeHtml(HISTORY_TYPE_LABELS[type] || type || '—')}</span>`;
}

let profile;
let inventoryPage = readListPage('inventoryPage');
let historyPage = readListPage('historyPage');
const requestedPage = readListPage();
const requestedTab = new URLSearchParams(window.location.search).get('tab') === 'history' ? 'history' : 'inventory';
const inventoryUrlFilters = {
  search: '#inventory-search',
  store: '#inventory-location',
  low: '#inventory-low',
  historySearch: '#history-search',
  historyStore: '#history-location',
  type: '#history-type',
};

try {
  profile = await requireAuth();
  mountLayout(profile, { title: 'Tồn kho', breadcrumb: 'Kho / Tồn kho' });
  await loadLocationFilters(profile);
  restoreQueryFilters(inventoryUrlFilters);
  // Nhân viên bán hàng không có quyền xem lịch sử giao dịch kho.
  const canSeeHistory = profile.role !== 'STORE_STAFF';
  if (canSeeHistory && requestedTab === 'history') historyPage = requestedPage;
  else inventoryPage = requestedPage;
  if (canSeeHistory && requestedTab === 'history') {
    bootstrap.Tab.getOrCreateInstance(document.getElementById('history-tab-toggle')).show();
  }
  if (canSeeHistory) await loadHistory();
  else hideHistoryTab();
  await loadInventories();
  bindFilters(canSeeHistory);
  bindTabState(canSeeHistory);
  subscribeInventoryEvents(canSeeHistory);
} catch (error) {
  toast(error.message || 'Không thể tải tồn kho', 'error');
}

function subscribeInventoryEvents(canSeeHistory) {
  const stockActions = new Set([
    'stock-imports:created',
    'deliveries:approved',
    'deliveries:confirmed',
    'returns:approved',
    'returns:confirmed',
    'sales:created',
    'sales:cancelled',
  ]);
  subscribeDomainEvents({
    modules: ['stock-imports', 'deliveries', 'returns', 'sales'],
    onEvents: async (events) => {
      const relevant = events.filter((event) => stockActions.has(`${event.module}:${event.action}`));
      if (!relevant.length) return;
      const notice = [...relevant].reverse().find((event) => event.actorId !== profile.id);
      if (notice) toast(formatDomainEventMessage(notice), 'info', 4500);
      await loadInventories({ silent: true });
      if (canSeeHistory) await loadHistory({ silent: true });
    },
  });
}

/** Ẩn hoàn toàn tab lịch sử giao dịch với nhân viên bán hàng. */
function hideHistoryTab() {
  document.querySelector('[data-bs-target="#history-tab"]')?.closest('li')?.remove();
  document.getElementById('history-tab')?.remove();
  document.querySelector('[data-bs-target="#inventory-tab"]')?.classList.add('active');
  document.getElementById('inventory-tab')?.classList.add('show', 'active');
}

async function loadLocationFilters(profile) {
  const locations = await api.get('/locations', { limit: 100 });
  // Quản lý cửa hàng và nhân viên bán hàng chỉ thấy tồn kho của cửa hàng mình.
  const items = isStoreSide(profile)
    ? (locations.items || []).filter((item) => item.id === profile.locationId)
    : locations.items || [];
  fillLocationSelects(items);
}

function fillLocationSelects(locations) {
  for (const id of ['inventory-location', 'history-location']) {
    const select = document.getElementById(id);
    if (!select) continue;
    select.insertAdjacentHTML('beforeend', locations.map((item) =>
      `<option value="${item.id}">${escapeHtml(item.code)} — ${escapeHtml(item.name)}</option>`).join(''));
  }
}

async function loadInventories({ silent = false } = {}) {
  syncInventoryUrl();
  const rows = document.getElementById('inventory-rows');
  if (!silent) showLoading(rows, 'Đang tải số tồn…');
  const search = document.getElementById('inventory-search').value.trim();
  const locationId = document.getElementById('inventory-location').value;
  const low = document.getElementById('inventory-low').value;

  try {
    const result = await api.get('/inventories', {
      page: inventoryPage,
      limit: 20,
      ...(search ? { search } : {}),
      ...(locationId ? { locationId } : {}),
    });
    let items = result.items || [];
    if (low) items = items.filter((item) => Number(item.quantity) < 20);

    if (!items.length) {
      rows.innerHTML = emptyRow(6, 'Chưa có dữ liệu tồn kho');
    } else {
      rows.innerHTML = items.map((item) => `<tr>
        <td>${escapeHtml(item.location?.name || '')}</td>
        <td><code>${escapeHtml(item.product?.sku || '')}</code></td>
        <td><strong>${escapeHtml(item.product?.name || '')}</strong></td>
        <td class="erp-num erp-money">${formatNumber(item.quantity)}</td>
        <td>${escapeHtml(item.product?.baseUnit?.name || '')}</td>
        <td>${Number(item.quantity) < 20 ? '<span class="erp-badge erp-badge--amber">Tồn thấp</span>' : activeBadge(true)}</td>
      </tr>`).join('');
    }

    renderPagination(document.getElementById('inventory-pagination'), result.meta, (target) => {
      inventoryPage = target;
      loadInventories();
    });
  } catch (error) {
    if (!silent) rows.innerHTML = emptyRow(6, error.message);
  }
}

async function loadHistory({ silent = false } = {}) {
  syncInventoryUrl();
  const rows = document.getElementById('history-rows');
  if (!rows) return;
  if (!silent) showLoading(rows, 'Đang tải lịch sử…');
  const search = document.getElementById('history-search').value.trim();
  const locationId = document.getElementById('history-location').value;
  const type = document.getElementById('history-type').value;

  try {
    const result = await api.get('/inventories/history', {
      page: historyPage,
      limit: 20,
      ...(search ? { search } : {}),
      ...(locationId ? { locationId } : {}),
      ...(type ? { type } : {}),
    });

    if (!result.items?.length) {
      rows.innerHTML = emptyRow(7, 'Chưa có giao dịch kho');
    } else {
      rows.innerHTML = result.items.map((item) => `<tr>
        <td class="text-secondary small">${formatDateTime(item.createdAt)}</td>
        <td>${escapeHtml(item.location?.name || '')}</td>
        <td><strong>${escapeHtml(item.product?.name || '')}</strong><div class="small text-secondary">${escapeHtml(item.product?.sku || '')}</div></td>
        <td>${historyTypeLabel(item.type)}</td>
        <td class="erp-num ${Number(item.quantityChange) < 0 ? 'text-danger' : 'text-success'}">${Number(item.quantityChange) > 0 ? '+' : ''}${formatNumber(item.quantityChange)}</td>
        <td>${escapeHtml(item.product?.baseUnit?.name || '—')}</td>
        <td class="text-secondary small">${escapeHtml(item.note || '—')}</td>
      </tr>`).join('');
    }

    renderPagination(document.getElementById('history-pagination'), result.meta, (target) => {
      historyPage = target;
      loadHistory();
    });
  } catch (error) {
    if (!silent) rows.innerHTML = emptyRow(7, error.message);
  }
}

function bindFilters(canSeeHistory = true) {
  document.getElementById('inventory-search').addEventListener('input', debounce(() => { inventoryPage = 1; loadInventories(); }, 300));
  document.getElementById('inventory-location').addEventListener('change', () => { inventoryPage = 1; loadInventories(); });
  document.getElementById('inventory-low').addEventListener('change', () => { inventoryPage = 1; loadInventories(); });

  if (!canSeeHistory) return;
  document.getElementById('history-search')?.addEventListener('input', debounce(() => { historyPage = 1; loadHistory(); }, 300));
  document.getElementById('history-location')?.addEventListener('change', () => { historyPage = 1; loadHistory(); });
  document.getElementById('history-type')?.addEventListener('change', () => { historyPage = 1; loadHistory(); });
}

function bindTabState(canSeeHistory) {
  document.getElementById('inventory-tab-toggle')?.addEventListener('shown.bs.tab', syncInventoryUrl);
  document.getElementById('history-tab-toggle')?.addEventListener('shown.bs.tab', syncInventoryUrl);
  if (!canSeeHistory) return;
}

function syncInventoryUrl() {
  const activeHistory = document.getElementById('history-tab')?.classList.contains('active') || false;
  syncListUrl({
    filters: inventoryUrlFilters,
    page: activeHistory ? historyPage : inventoryPage,
    extra: {
      tab: activeHistory ? 'history' : 'inventory',
      inventoryPage,
      historyPage,
    },
  });
}
