/**
 * Lớp gọi API dùng chung cho toàn bộ giao diện.
 *
 * Dựng URL kèm query, parse body và trả lỗi thống nhất; khi gặp 401 thì tự làm
 * mới phiên bằng refresh cookie một lần cho các request đồng thời, hết hạn thì
 * chuyển về trang đăng nhập.
 */

const API_BASE = '/api';

let refreshPromise = null;

function createIdempotencyKey() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function buildUrl(path, query) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, value);
    }
  }
  return url.pathname + url.search;
}

function extractMessage(body, fallback) {
  if (!body) return fallback;
  if (Array.isArray(body.message)) return body.message.join('; ');
  if (typeof body.message === 'string') return body.message;
  return fallback;
}

async function parseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Làm mới access token một lần cho các request đồng thời.
 */
/**
 * Thử làm mới phiên bằng refresh cookie khi request API nhận 401.
 * Chỉ một promise refresh được chia sẻ cho các request đồng thời để tránh
 * gọi refresh token nhiều lần và logout nhầm một phiên vẫn còn hiệu lực.
 */
export async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function fetchWithRefresh(path, options = {}, allowRetry = true) {
  const { method = 'GET', body, query, headers, ...rest } = options;

  // Mọi thao tác ghi có thể bị gửi lại khi người dùng double-click hoặc khi
  // phiên được refresh. Giữ cùng một khoá trong lần retry 401 để backend xử lý
  // request theo cùng một idempotency key.
  const requestHeaders = { ...(headers || {}) };
  if (method !== 'GET' && !path.startsWith('/auth/') && !requestHeaders['Idempotency-Key']) {
    requestHeaders['Idempotency-Key'] = createIdempotencyKey();
  }

  const init = {
    method,
    credentials: 'include',
    headers: requestHeaders,
    ...rest,
  };

  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const response = await fetch(buildUrl(path, query), init);

  if (response.status === 401 && allowRetry && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return fetchWithRefresh(path, { ...options, headers: requestHeaders }, false);
    }
    redirectToLogin();
    throw Object.assign(new Error('Phiên đăng nhập đã hết hạn'), {
      status: 401,
    });
  }

  if (!response.ok) {
    const payload = await parseBody(response);
    const error = new Error(
      extractMessage(payload, `Yêu cầu thất bại (${response.status})`),
    );
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return response;
}

async function request(path, options = {}) {
  const response = await fetchWithRefresh(path, options);
  const payload = await parseBody(response);
  return payload?.data ?? payload;
}

function parseFilename(header, fallback) {
  if (!header) return fallback;
  const utfMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch) return decodeURIComponent(utfMatch[1]);
  const match = header.match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
}

async function download(path, query, fallbackFilename = 'bao-cao.docx') {
  const response = await fetchWithRefresh(path, { method: 'GET', query });
  const blob = await response.blob();
  const filename = parseFilename(
    response.headers.get('Content-Disposition'),
    fallbackFilename,
  );
  return { blob, filename };
}

export function redirectToLogin() {
  if (!window.location.pathname.endsWith('/login')) {
    const next = encodeURIComponent(
      window.location.pathname + window.location.search,
    );
    window.location.replace(`/login?next=${next}`);
  }
}

export const api = {
  get: (path, query) => request(path, { method: 'GET', query }),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  download,
};
