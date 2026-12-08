/**
 * Kết nối SSE tới /api/events để nhận thông báo và đồng bộ bảng dữ liệu theo
 * thời gian thực mà không cần tải lại trang.
 */

import { refreshSession } from './api.js';

const RECONNECT_DELAYS_MS = [1500, 3000, 6000, 15000, 30000];
const FLUSH_DEBOUNCE_MS = 180;

let activeSource = null;
let reconnectTimer = null;
let flushTimer = null;
let stopped = false;

export function stopDomainEvents() {
  stopped = true;
  if (reconnectTimer) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (flushTimer) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (activeSource) {
    activeSource.close();
    activeSource = null;
  }
}

export function formatDomainEventMessage(event) {
  const store = event.storeName || 'Cửa hàng';
  const code = event.code || '';

  switch (event.module) {
    case 'requisitions':
      if (event.action === 'created') return `${store} vừa tạo đề nghị mới ${code}`;
      if (event.action === 'approved') return `Đề nghị ${code} (${store}) đã được duyệt`;
      if (event.action === 'rejected') return `Đề nghị ${code} (${store}) đã bị từ chối`;
      if (event.action === 'cancelled') return `${store} đã huỷ đề nghị ${code}`;
      break;
    case 'deliveries':
      if (event.action === 'created') return `Đã tạo phiếu xuất mới ${code} cho ${store}`;
      if (event.action === 'approved') return `Phiếu xuất ${code} (${store}) đã duyệt xuất kho`;
      if (event.action === 'confirmed') return `${store} đã xác nhận nhận hàng phiếu ${code}`;
      if (event.action === 'supplemented') return `Đã tạo phiếu bổ sung ${code} cho ${store}`;
      if (event.action === 'cancelled') return `Phiếu xuất ${code} (${store}) đã bị huỷ`;
      break;
    case 'returns':
      if (event.action === 'created') return `${store} vừa tạo phiếu trả hàng ${code}`;
      if (event.action === 'approved') return `Phiếu trả ${code} (${store}) đã được duyệt`;
      if (event.action === 'rejected') return `Phiếu trả ${code} (${store}) đã bị từ chối`;
      if (event.action === 'confirmed') return `Kho đã xác nhận nhận hàng trả phiếu ${code}`;
      if (event.action === 'cancelled') return `${store} đã huỷ phiếu trả ${code}`;
      break;
    case 'sales':
      if (event.action === 'created') return `${store} vừa ghi nhận đơn bán mới ${code}`;
      if (event.action === 'cancelled') return `Phiếu bán ${code} (${store}) đã bị huỷ`;
      break;
    case 'stock-imports':
      if (event.action === 'created') return `Kho vừa tạo phiếu nhập mới ${code}`;
      break;
    default:
      break;
  }
  return `Có cập nhật mới ${code}`.trim();
}

/**
 * Đăng ký lắng nghe sự kiện SSE theo danh sách module cần thiết cho trang hiện tại.
 * @param {{
 *   modules?: string[],
 *   onEvents?: (events: Array<object>) => void | Promise<void>
 * }} options
 */
export function subscribeDomainEvents({ modules = [], onEvents } = {}) {
  if (typeof window.EventSource !== 'function') return () => {};

  stopDomainEvents();
  stopped = false;

  let reconnectAttempt = 0;
  let connecting = false;
  let queued = [];

  const flush = async () => {
    flushTimer = null;
    if (!queued.length || stopped) return;
    const batch = queued;
    queued = [];
    try {
      await onEvents?.(batch);
    } catch {
      // Giữ luồng SSE tiếp tục hoạt động kể cả khi một lần reload tạm lỗi.
    }
  };

  const scheduleReconnect = async () => {
    if (stopped || reconnectTimer) return;
    const attempt = reconnectAttempt;
    reconnectAttempt += 1;

    if (attempt === 0) {
      const refreshed = await refreshSession();
      if (stopped) return;
      if (refreshed) {
        reconnectAttempt = 0;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 600);
        return;
      }
    }

    const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
    reconnectTimer = window.setTimeout(async () => {
      reconnectTimer = null;
      if (stopped) return;
      const refreshed = await refreshSession();
      if (stopped) return;
      if (!refreshed) {
        try {
          const probe = await fetch('/api/auth/profile', { credentials: 'include' });
          if (probe.status === 401 || probe.status === 403) {
            stopDomainEvents();
            return;
          }
        } catch {
          // Server đang khởi động lại: thử kết nối lại ở chu kỳ kế tiếp.
        }
      }
      if (!stopped && reconnectAttempt <= 8) connect();
      else stopDomainEvents();
    }, delay);
  };

  const connect = () => {
    if (stopped || connecting) return;
    connecting = true;
    if (activeSource) {
      activeSource.close();
      activeSource = null;
    }

    const source = new EventSource('/api/events', { withCredentials: true });
    activeSource = source;
    connecting = false;

    source.addEventListener('open', () => {
      reconnectAttempt = 0;
    });

    source.addEventListener('heartbeat', () => {
      reconnectAttempt = 0;
    });

    source.addEventListener('domain-event', (message) => {
      reconnectAttempt = 0;
      let event;
      try {
        event = JSON.parse(message.data);
      } catch {
        return;
      }
      if (modules.length && !modules.includes(event.module)) return;
      queued.push(event);
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flush, FLUSH_DEBOUNCE_MS);
    });

    source.onerror = () => {
      if (activeSource === source) {
        source.close();
        activeSource = null;
      }
      scheduleReconnect();
    };
  };

  window.addEventListener('pagehide', stopDomainEvents, { once: true });
  connect();
  return stopDomainEvents;
}
