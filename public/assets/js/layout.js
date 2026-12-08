/**
 * Dựng khung giao diện chung: sidebar menu lọc theo vai trò, thanh tiêu đề,
 * ô tìm kiếm nhanh, menu người dùng và nút đăng xuất.
 *
 * Menu được khai báo theo nhóm chức năng và mỗi mục gắn danh sách vai trò được thấy.
 */

import { logout, ROLE_LABELS } from './auth.js';
import { hydrateIcons, icon } from './icons.js';
import { escapeHtml, initials } from './ui.js';

const ALL_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER', 'STORE_STAFF'];
// Nhân viên cửa hàng không thấy số liệu tổng hợp và các nghiệp vụ ngoài quầy bán.
const BACK_OFFICE_ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'STORE_MANAGER'];
// Vai trò vận hành quầy: dùng trang bán hàng để tạo đơn tại quầy.
const POS_ROLES = ['STORE_MANAGER', 'STORE_STAFF'];

const NAV_SECTIONS = [
  {
    title: null,
    items: [
      {
        page: 'dashboard',
        href: '/dashboard',
        icon: 'layout-dashboard',
        label: 'Tổng quan',
        roles: BACK_OFFICE_ROLES,
      },
    ],
  },
  {
    title: 'Danh mục',
    items: [
      {
        page: 'catalogs',
        href: '/catalogs',
        icon: 'folder-open',
        label: 'Nhóm hàng & ĐVT',
        roles: ALL_ROLES,
      },
      {
        page: 'products',
        href: '/products',
        icon: 'package',
        label: 'Sản phẩm',
        roles: ALL_ROLES,
      },
      {
        page: 'users',
        href: '/users',
        icon: 'users-round',
        label: 'Người dùng',
        roles: ['ADMIN'],
      },
    ],
  },
  {
    title: 'Nghiệp vụ',
    items: [
      {
        page: 'inventories',
        href: '/inventories',
        icon: 'boxes',
        label: 'Tồn kho',
        roles: ALL_ROLES,
      },
      {
        page: 'stock-imports',
        href: '/stock-imports',
        icon: 'truck-delivery',
        label: 'Nhập kho',
        roles: ['ADMIN', 'WAREHOUSE_MANAGER'],
      },
      {
        page: 'requisitions',
        href: '/requisitions',
        icon: 'clipboard-list',
        label: 'Đề nghị cấp hàng',
        roles: BACK_OFFICE_ROLES,
      },
      {
        page: 'deliveries',
        href: '/deliveries',
        icon: 'file-text',
        label: 'Phiếu xuất kho',
        roles: BACK_OFFICE_ROLES,
      },
      {
        page: 'returns',
        href: '/returns',
        icon: 'undo',
        label: 'Trả hàng',
        roles: BACK_OFFICE_ROLES,
      },
      {
        page: 'sales',
        href: '/sales',
        icon: 'shopping-cart',
        // Cửa hàng dùng trang này để bán tại quầy.
        label: 'Bán hàng',
        roles: POS_ROLES,
      },
    ],
  },
  {
    // Vai trò văn phòng không bán tại quầy nên chỉ tra soát hoá đơn ở nhóm Báo cáo.
    title: 'Báo cáo',
    items: [
      {
        page: 'sales',
        href: '/sales',
        icon: 'receipt',
        label: 'Phiếu bán hàng',
        roles: ['ADMIN', 'WAREHOUSE_MANAGER'],
      },
    ],
  },
];

/**
 * Xác định địa điểm làm việc hiển thị ở chân sidebar theo tài khoản đăng nhập.
 *
 * Tài khoản cửa hàng hiển thị đúng cửa hàng được gán, quản lý kho hiển thị kho
 * trung tâm, quản trị viên không gắn địa điểm nên hiển thị phạm vi toàn hệ thống.
 */
function resolvePlace(profile) {
  const location = profile?.location;

  if (location?.name) {
    const isWarehouse = location.type === 'WAREHOUSE';
    return {
      icon: isWarehouse ? 'warehouse' : 'store',
      name: location.name,
      // Phụ đề nêu mã địa điểm để không lặp lại chính tên đang hiển thị ở trên.
      subtitle: location.code
        ? `Mã địa điểm ${location.code}`
        : isWarehouse
          ? 'Kho trung tâm'
          : 'Cửa hàng trực thuộc',
      status: isWarehouse ? 'Kho đang hoạt động' : 'Cửa hàng đang hoạt động',
    };
  }

  return {
    icon: 'building',
    name: 'Toàn hệ thống',
    subtitle: 'Quản trị viên · không giới hạn địa điểm',
    status: 'Máy chủ trực tuyến',
  };
}

function renderSidebar(profile, currentPage) {
  const place = resolvePlace(profile);
  const sections = NAV_SECTIONS.map((section) => {
    const items = section.items
      .filter((item) => item.roles.includes(profile.role))
      .map((item) => {
        const active = item.page === currentPage ? 'active' : '';
        const disabled = item.soon ? 'disabled' : '';
        const soon = item.soon ? '<span class="erp-nav-soon">Sắp</span>' : '';
        return `
          <a class="erp-nav-link ${active} ${disabled}" href="${item.href}"
             title="${escapeHtml(item.label)}"
             data-tooltip="${escapeHtml(item.label)}"
             ${item.soon ? 'tabindex="-1" aria-disabled="true"' : ''}>
            <span class="erp-nav-icon">${icon(item.icon)}</span>
            <span>${escapeHtml(item.label)}</span>
            ${soon}
          </a>`;
      })
      .join('');

    const heading = section.title
      ? `<div class="erp-nav-section">${escapeHtml(section.title)}</div>`
      : '';
    return `${heading}${items}`;
  }).join('');

  return `
    <div class="erp-sidebar__brand">
      <span class="erp-brand-mark">${icon('warehouse')}</span>
      <div class="erp-sidebar__brand-text">
        ERP Tạp hoá
        <small>Kho &amp; cửa hàng</small>
      </div>
    </div>
    <nav class="erp-sidebar__nav">${sections}</nav>
    <div class="erp-sidebar__footer">
      <div class="erp-sidebar__place">
        <span class="erp-sidebar__place-icon">${icon(place.icon)}</span>
        <div class="erp-sidebar__place-body">
          <strong title="${escapeHtml(place.name)}">${escapeHtml(place.name)}</strong>
          <span>${escapeHtml(place.subtitle)}</span>
        </div>
      </div>
      <div class="erp-sidebar__status">
        <span class="erp-dot"></span>${escapeHtml(place.status)}
      </div>
    </div>`;
}

function renderTopbar(profile, pageMeta) {
  const roleLabel = ROLE_LABELS[profile.role] ?? profile.role;
  const location = profile.location?.name ?? '';
  const displayName = profile.fullName || profile.username;
  const title = pageMeta.title ?? '';
  // Dòng nhỏ trên tiêu đề hiển thị địa điểm đang làm việc (kho hoặc cửa hàng được
  // gán cho tài khoản) để người dùng luôn biết mình đang thao tác ở đâu.
  const placeLabel = pageMeta.place ?? profile?.location?.code ?? 'Hệ thống';
  const breadcrumbHtml = `<span>${escapeHtml(placeLabel)}</span><span>${escapeHtml(title)}</span>`;
  const roleLine = location ? `${roleLabel} · ${location}` : roleLabel;
  const locationLine = location
    ? `
          <div class="d-flex align-items-center gap-2 small text-secondary mt-1">
            ${icon('map-pin', { className: 'erp-icon--sm' })}<span>${escapeHtml(location)}</span>
          </div>`
    : '';

  return `
    <button class="btn btn-icon erp-menu-toggle" id="erp-menu-toggle"
            type="button" aria-label="Mở menu" title="Mở menu"
            aria-controls="erp-sidebar" aria-expanded="false">${icon('menu')}</button>
    <div class="erp-topbar__heading">
      <div class="erp-topbar__breadcrumb">${icon('layout-dashboard')}${breadcrumbHtml}</div>
      <h2 class="erp-topbar__title">${escapeHtml(title)}</h2>
    </div>

    <div class="erp-topbar__actions">
      <div class="erp-user dropdown">
        <button class="erp-user__trigger" type="button" data-bs-toggle="dropdown"
                aria-expanded="false" aria-label="Mở menu tài khoản">
          <span class="erp-avatar">${escapeHtml(initials(displayName))}</span>
          <span class="erp-user-meta">
            <span class="erp-user-meta__name">${escapeHtml(displayName)}</span>
            <span class="erp-topbar__role">${escapeHtml(roleLine)}</span>
          </span>
          ${icon('chevron-down', { className: 'erp-icon--chevron' })}
        </button>
        <div class="dropdown-menu dropdown-menu-end erp-menu">
          <div class="erp-menu__header">
            <span class="erp-avatar">${escapeHtml(initials(displayName))}</span>
            <div class="erp-menu__header-body">
              <div class="erp-menu__name">${escapeHtml(displayName)}</div>
              <div class="erp-menu__sub">@${escapeHtml(profile.username)}</div>
            </div>
          </div>
          <div class="px-2 pb-2">
            <div class="d-flex align-items-center gap-2 small text-secondary">
              ${icon('shield-check', { className: 'erp-icon--sm' })}<span>${escapeHtml(roleLabel)}</span>
            </div>${locationLine}
          </div>
          <div class="dropdown-divider"></div>
          <button class="dropdown-item dropdown-item--danger" id="erp-logout" type="button">
            ${icon('log-out')}<span>Đăng xuất</span>
          </button>
        </div>
      </div>
    </div>`;
}

/**
 * Gắn sidebar + topbar vào trang hiện tại.
 * @param {object} profile hồ sơ người dùng
 * @param {{title?:string, breadcrumb?:string}} pageMeta
 */
export function mountLayout(profile, pageMeta = {}) {
  const currentPage = document.body.dataset.page ?? '';
  document.title = `${pageMeta.title ?? 'ERP Tạp hoá'} · ERP Tạp hoá`;

  hydrateIcons(document);

  const sidebar = document.getElementById('erp-sidebar');
  const topbar = document.getElementById('erp-topbar');
  if (sidebar) sidebar.innerHTML = renderSidebar(profile, currentPage);
  if (topbar) topbar.innerHTML = renderTopbar(profile, pageMeta);

  const toggle = document.getElementById('erp-menu-toggle');
  const backdrop = document.getElementById('erp-backdrop');
  const mobileDrawer = window.matchMedia('(max-width: 1023.98px)');
  const updateToggleState = () => {
    const collapsed = document.body.classList.contains('erp-sidebar-collapsed');
    const open = document.body.classList.contains('erp-sidebar-open');
    const isMobile = mobileDrawer.matches;
    const expanded = isMobile ? open : !collapsed;
    const label = isMobile
      ? expanded
        ? 'Đóng menu'
        : 'Mở menu'
      : expanded
        ? 'Thu gọn thanh điều hướng'
        : 'Mở rộng thanh điều hướng';
    toggle?.setAttribute('aria-expanded', String(expanded));
    toggle?.setAttribute('aria-label', label);
    toggle?.setAttribute('title', label);
  };
  const focusableSidebar = () =>
    [...(sidebar?.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') || [])]
      .filter((element) => !element.hasAttribute('inert'));
  const setDrawerOpen = (open) => {
    document.body.classList.toggle('erp-sidebar-open', open);
    if (mobileDrawer.matches) sidebar?.toggleAttribute('inert', !open);
    else sidebar?.removeAttribute('inert');
    updateToggleState();
  };
  const closeSidebar = (restoreFocus = false) => {
    setDrawerOpen(false);
    if (restoreFocus) toggle?.focus();
  };

  setDrawerOpen(document.body.classList.contains('erp-sidebar-open'));

  // Ghi nhớ trạng thái sidebar trên desktop để lần sau mở trang giữ nguyên bố cục.
  const setCollapsed = (collapsed) => {
    document.body.classList.toggle('erp-sidebar-collapsed', collapsed);
    updateToggleState();
  };

  const savedCollapsed = window.localStorage.getItem('erp-sidebar-collapsed') === '1';
  setCollapsed(savedCollapsed);

  // boot.js đã đặt sẵn trạng thái trên <html> trước khi vẽ trang để tránh nháy
  // layout. Gỡ class tạm sau khi khung đã dựng xong và bật lại transition.
  const root = document.documentElement;
  if (root.classList.contains('erp-boot-collapsed')) {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => root.classList.remove('erp-boot-collapsed'));
    });
  }
  toggle?.addEventListener('click', () => {
    if (!mobileDrawer.matches) {
      const collapsed = !document.body.classList.contains('erp-sidebar-collapsed');
      setCollapsed(collapsed);
      window.localStorage.setItem('erp-sidebar-collapsed', collapsed ? '1' : '0');
      return;
    }

    const open = !document.body.classList.contains('erp-sidebar-open');
    setDrawerOpen(open);
    if (open) focusableSidebar()[0]?.focus();
  });
  backdrop?.addEventListener('click', () => closeSidebar(true));

  mobileDrawer.addEventListener('change', (event) => {
    if (!event.matches) closeSidebar();
    else setDrawerOpen(document.body.classList.contains('erp-sidebar-open'));
    updateToggleState();
  });

  document.addEventListener('keydown', (event) => {
    if (!mobileDrawer.matches || !document.body.classList.contains('erp-sidebar-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSidebar(true);
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = focusableSidebar();
    if (!focusable.length) {
      event.preventDefault();
      toggle?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !sidebar?.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !sidebar?.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });

  document.getElementById('erp-logout')?.addEventListener('click', () => {
    logout();
  });

}

/**
 * Chặn truy cập nếu thiếu quyền, dùng cho trang chỉ dành cho ADMIN.
 */
export function canManage(profile) {
  return profile?.role === 'ADMIN';
}
