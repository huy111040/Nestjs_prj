/** Read and update list-page filters without creating a new history entry. */
export function readListPage(key = 'page') {
  const value = Number(new URLSearchParams(window.location.search).get(key));
  return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

export function readDetailId() {
  const params = new URLSearchParams(window.location.search);
  const value = Number(params.get('detailId') || params.get('id'));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function restoreQueryFilters(filters) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, selector] of Object.entries(filters)) {
    const element = document.querySelector(selector);
    if (element && params.has(key)) element.value = params.get(key);
  }
}

export function syncListUrl({ filters = {}, page = 1, detailId, extra = {} } = {}) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, selector] of Object.entries(filters)) {
    const value = document.querySelector(selector)?.value?.trim() || '';
    if (value) params.set(key, value);
    else params.delete(key);
  }

  if (page > 1) params.set('page', String(page));
  else params.delete('page');

  if (detailId === null) {
    params.delete('detailId');
    params.delete('id');
  } else if (detailId !== undefined) {
    params.set('detailId', String(detailId));
    params.delete('id');
  }

  for (const [key, value] of Object.entries(extra)) {
    if (value === undefined || value === null || value === '') params.delete(key);
    else params.set(key, String(value));
  }

  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  window.history.replaceState(window.history.state, '', url);
}
