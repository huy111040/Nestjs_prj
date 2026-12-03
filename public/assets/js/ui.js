/**
 * Bộ hàm hiển thị dùng chung cho các trang.
 *
 * Định dạng tiền/số/ngày theo vi-VN, badge trạng thái và vai trò, toast, modal,
 * hộp thoại xác nhận, phân trang, debounce và các hàm đọc form.
 */

import { icon } from './icons.js';

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'decimal',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 2,
});
const quantityFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 3,
});

export function formatCurrency(value) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return '0 ₫';
  return `${currencyFormatter.format(number)} ₫`;
}

export function formatNumber(value, suffix = '') {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return `0${suffix}`;
  return `${numberFormatter.format(number)}${suffix}`;
}

export function formatQuantity(value) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return '0';
  return quantityFormatter.format(number);
}

/** Gắn nút tăng giảm một đơn vị cho các ô số lượng. */
export function bindQuantitySteppers(container) {
  const controls = [];
  if (container.matches?.('.erp-quantity-control')) controls.push(container);
  controls.push(...container.querySelectorAll('.erp-quantity-control'));

  controls.forEach((control) => {
    if (control.dataset.quantityStepperBound === 'true') return;
    control.dataset.quantityStepperBound = 'true';

    const input = control.querySelector('input[type="number"]');
    if (!input) return;
    const buttons = [...control.querySelectorAll('[data-quantity-adjust]')];

    const updateButtons = () => {
      const current = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
      const min = input.hasAttribute('min') ? Number(input.min) : -Infinity;
      const max = input.hasAttribute('max') ? Number(input.max) : Infinity;
      buttons.forEach((button) => {
        const next = current + Number(button.dataset.quantityAdjust);
        button.disabled = input.disabled || next < min || next > max;
      });
    };

    const adjust = (amount) => {
      const current = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
      const min = input.hasAttribute('min') ? Number(input.min) : -Infinity;
      const max = input.hasAttribute('max') ? Number(input.max) : Infinity;
      const step = input.getAttribute('step') || '1';
      const decimals = step.includes('.') ? step.split('.')[1].length : 0;
      const precision = 10 ** Math.min(decimals, 6);
      const next = current + amount;
      if (next < min || next > max) return;
      input.value = String(Math.round((next + Number.EPSILON) * precision) / precision);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    buttons.forEach((button) => {
      button.addEventListener('click', () => adjust(Number(button.dataset.quantityAdjust)));
    });
    input.addEventListener('input', updateButtons);
    input.addEventListener('change', updateButtons);
    control.closest('.erp-unit-row')?.addEventListener('change', updateButtons);
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      adjust(event.key === 'ArrowUp' ? 1 : -1);
    });
    updateButtons();
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('vi-VN');
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayISO() {
  return new Date().toLocaleDateString('en-CA');
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function initials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/* ------------------------------------------------------------------ */
/* Trạng thái                                                          */
/* ------------------------------------------------------------------ */

const STATUS_MAP = {
  PENDING: { label: 'Chờ duyệt', tone: 'amber' },
  APPROVED: { label: 'Đã duyệt', tone: 'blue' },
  DELIVERY_CREATED: { label: 'Đã tạo phiếu xuất', tone: 'teal' },
  PARTIALLY_RECEIVED: { label: 'Nhận thiếu', tone: 'amber' },
  RECEIVED: { label: 'Đã nhận', tone: 'green' },
  REJECTED: { label: 'Từ chối', tone: 'red' },
  CANCELLED: { label: 'Đã huỷ', tone: 'gray' },
  IN_TRANSIT: { label: 'Đang giao', tone: 'blue' },
  PARTIALLY_FULFILLED: { label: 'Nhận thiếu', tone: 'amber' },
  SUPPLEMENT_PENDING: { label: 'Đang bổ sung', tone: 'teal' },
  FULFILLED: { label: 'Đã cấp đủ', tone: 'green' },
  RECORDED: { label: 'Đã ghi nhận', tone: 'green' },
};

export function statusBadge(status) {
  const info = STATUS_MAP[status] ?? { label: status ?? '—', tone: 'gray' };
  return `<span class="erp-badge erp-badge--${info.tone}"><span class="erp-dot"></span>${escapeHtml(
    info.label,
  )}</span>`;
}

export function statusLabel(status) {
  return STATUS_MAP[status]?.label ?? status ?? '—';
}

const ROLE_MAP = {
  ADMIN: { label: 'Quản trị viên', tone: 'red' },
  WAREHOUSE_MANAGER: { label: 'Quản lý kho', tone: 'blue' },
  STORE_MANAGER: { label: 'Quản lý cửa hàng', tone: 'teal' },
  STORE_STAFF: { label: 'Nhân viên cửa hàng', tone: 'green' },
};

export function roleBadge(role) {
  const info = ROLE_MAP[role] ?? { label: role ?? '—', tone: 'gray' };
  return `<span class="erp-badge erp-badge--${info.tone}">${escapeHtml(
    info.label,
  )}</span>`;
}

export function activeBadge(isActive) {
  return isActive
    ? '<span class="erp-badge erp-badge--green"><span class="erp-dot"></span>Hoạt động</span>'
    : '<span class="erp-badge erp-badge--gray"><span class="erp-dot"></span>Ngừng</span>';
}

/* ------------------------------------------------------------------ */
/* Toast                                                               */
/* ------------------------------------------------------------------ */

function toastContainer() {
  let container = document.querySelector('.erp-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'erp-toast-container';
    document.body.appendChild(container);
  }
  return container;
}

const TOAST_ICONS = {
  success: 'check',
  error: 'x',
  warning: 'alert-triangle',
  info: 'info',
};

export function toast(message, type = 'info', timeout = 3500) {
  const container = toastContainer();
  const element = document.createElement('div');
  element.className = `erp-toast erp-toast--${type}`;
  element.setAttribute('role', 'status');
  element.innerHTML = `
    <span class="erp-toast__icon">${icon(TOAST_ICONS[type] ?? 'info')}</span>
    <span class="erp-toast__body">${escapeHtml(message)}</span>
    <button type="button" class="erp-toast__close" aria-label="Đóng">${icon('x', {
      className: 'erp-icon--sm',
    })}</button>`;
  container.appendChild(element);

  const remove = () => element.remove();
  element.querySelector('.erp-toast__close').addEventListener('click', remove);
  window.setTimeout(remove, timeout);
}

/* ------------------------------------------------------------------ */
/* Modal & hộp thoại xác nhận                                          */
/* ------------------------------------------------------------------ */

export function openModal(elementOrId) {
  const element =
    typeof elementOrId === 'string'
      ? document.getElementById(elementOrId)
      : elementOrId;
  if (!element) return null;
  const modal = bootstrap.Modal.getOrCreateInstance(element);
  modal.show();
  return modal;
}

export function closeModal(elementOrId) {
  const element =
    typeof elementOrId === 'string'
      ? document.getElementById(elementOrId)
      : elementOrId;
  if (!element) return;
  bootstrap.Modal.getOrCreateInstance(element).hide();
}

export function switchModal(currentId, openNext) {
  const current = document.getElementById(currentId);
  const hide = () => closeModal(current);
  current.addEventListener('shown.bs.modal', hide, { once: true });
  current.addEventListener('hidden.bs.modal', () => {
    current.removeEventListener('shown.bs.modal', hide);
    openNext();
  }, { once: true });
  hide();
}

/**
 * Hộp thoại xác nhận dạng Promise.
 * @returns {Promise<boolean>}
 */
let confirmDialogSequence = 0;

export function confirmDialog({
  title = 'Xác nhận',
  message = 'Bạn có chắc chắn?',
  confirmText = 'Đồng ý',
  cancelText = 'Huỷ',
  variant = 'primary',
} = {}) {
  return new Promise((resolve) => {
    const tone =
      variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : '';
    const glyph =
      variant === 'danger'
        ? 'alert-triangle'
        : variant === 'warning'
          ? 'alert-triangle'
          : 'shield-check';

    const wrapper = document.createElement('div');
    const titleId = `erp-confirm-title-${++confirmDialogSequence}`;
    const messageId = `erp-confirm-message-${confirmDialogSequence}`;
    wrapper.className = 'modal fade';
    wrapper.tabIndex = -1;
    wrapper.setAttribute('aria-labelledby', titleId);
    wrapper.setAttribute('aria-describedby', messageId);
    wrapper.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content border-0">
          <div class="modal-body p-4">
            <div class="erp-confirm">
              <span class="confirm__icon ${tone ? `confirm__icon--${tone}` : ''}">${icon(glyph)}</span>
              <div>
                <h5 class="confirm__title" id="${titleId}">${escapeHtml(title)}</h5>
                <p class="confirm__message" id="${messageId}">${escapeHtml(message)}</p>
              </div>
            </div>
          </div>
          <div class="modal-footer border-0 pt-0 px-4 pb-4">
            <button type="button" class="btn btn-light" data-bs-dismiss="modal">${escapeHtml(
              cancelText,
            )}</button>
            <button type="button" class="btn btn-${variant}" data-erp-confirm>${escapeHtml(
              confirmText,
            )}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrapper);

    const modal = new bootstrap.Modal(wrapper);
    let confirmed = false;

    wrapper
      .querySelector('[data-erp-confirm]')
      .addEventListener('click', () => {
        confirmed = true;
        modal.hide();
      });

    wrapper.addEventListener('hidden.bs.modal', () => {
      modal.dispose();
      wrapper.remove();
      resolve(confirmed);
    });

    modal.show();
  });
}

/* ------------------------------------------------------------------ */
/* Phân trang                                                          */
/* ------------------------------------------------------------------ */

/**
 * Render thanh phân trang vào container.
 * @param {HTMLElement} container
 * @param {{page:number, limit:number, total:number, totalPages:number}} meta
 * @param {(page:number)=>void} onChange
 */
export function renderPagination(container, meta, onChange) {
  if (!container) return;
  const page = Number(meta?.page ?? 1);
  const totalPages = Math.max(Number(meta?.totalPages ?? 1), 1);
  const total = Number(meta?.total ?? 0);

  if (total === 0) {
    container.innerHTML = '';
    return;
  }

  const pages = [];
  const push = (value) => {
    if (!pages.includes(value)) pages.push(value);
  };
  push(1);
  for (let p = page - 1; p <= page + 1; p += 1) {
    if (p > 1 && p < totalPages) push(p);
  }
  push(totalPages);

  const items = [];
  items.push(`
    <li class="page-item ${page <= 1 ? 'disabled' : ''}">
      <button class="page-link" data-page="${page - 1}" type="button" aria-label="Trang trước">${icon(
        'chevron-left',
        { className: 'erp-icon--sm' },
      )}</button>
    </li>`);

  let previous = 0;
  for (const p of pages.sort((a, b) => a - b)) {
    if (previous && p - previous > 1) {
      items.push('<li class="page-item disabled"><span class="page-link">…</span></li>');
    }
    items.push(`
      <li class="page-item ${p === page ? 'active' : ''}">
        <button class="page-link" data-page="${p}" type="button">${p}</button>
      </li>`);
    previous = p;
  }

  items.push(`
    <li class="page-item ${page >= totalPages ? 'disabled' : ''}">
      <button class="page-link" data-page="${page + 1}" type="button" aria-label="Trang sau">${icon(
        'chevron-right',
        { className: 'erp-icon--sm' },
      )}</button>
    </li>`);

  container.innerHTML = `
    <span>Tổng <strong>${formatNumber(total)}</strong> bản ghi · trang ${page}/${totalPages}</span>
    <ul class="pagination">${items.join('')}</ul>`;

  container.querySelectorAll('[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = Number(button.dataset.page);
      if (target >= 1 && target <= totalPages && target !== page) {
        onChange(target);
      }
    });
  });
}

export function highlightListRow(selector) {
  const row = document.querySelector(selector)?.closest('tr');
  if (!row) return false;
  row.classList.add('table-warning');
  window.setTimeout(() => {
    if (row.isConnected) row.classList.remove('table-warning');
  }, 3000);
  return true;
}

/* ------------------------------------------------------------------ */
/* Khác                                                                */
/* ------------------------------------------------------------------ */

export function debounce(fn, delay = 350) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

export function showLoading(container, message = 'Đang tải dữ liệu…') {
  if (!container) return;
  container.innerHTML = `
    <div class="erp-loading">
      <div class="spinner-border" role="status" aria-hidden="true"></div>
      <span>${escapeHtml(message)}</span>
    </div>`;
}

export function emptyRow(colspan, message = 'Không có dữ liệu') {
  return `<tr><td colspan="${colspan}"><div class="erp-table-empty">
    <span class="erp-table-empty__icon">${icon('database')}</span>
    <strong>Chưa có dữ liệu</strong>
    <div>${escapeHtml(message)}</div>
  </div></td></tr>`;
}

/**
 * Đọc giá trị form, trả về object theo tên field.
 */
export function readForm(form) {
  const data = {};
  new FormData(form).forEach((value, key) => {
    data[key] = typeof value === 'string' ? value.trim() : value;
  });
  return data;
}

export function queryFromForm(form) {
  const data = {};
  new FormData(form).forEach((value, key) => {
    const text = typeof value === 'string' ? value.trim() : value;
    if (text !== '') data[key] = text;
  });
  return data;
}

/**
 * Khoá toàn bộ nút trong form trong suốt một lần submit. Hàm trả về callback
 * mở khoá để handler gọi trong finally sau khi API hoàn tất.
 */
export function lockSubmitForm(container, action) {
  if (container.dataset.submitting === '1') return null;
  container.dataset.submitting = '1';
  container.setAttribute('aria-busy', 'true');
  const previous = [...container.querySelectorAll('button')].map((button) => ({
    button,
    disabled: button.disabled,
    content: button === action || button.type === 'submit' || button.hasAttribute('data-submit-lock')
      ? [...button.childNodes]
      : null,
  }));
  previous.forEach(({ button, content }) => {
    button.disabled = true;
    if (content) button.textContent = 'Đang lưu...';
  });

  return () => {
    delete container.dataset.submitting;
    container.removeAttribute('aria-busy');
    previous.forEach(({ button, disabled, content }) => {
      button.disabled = disabled;
      if (content) button.replaceChildren(...content);
    });
  };
}
