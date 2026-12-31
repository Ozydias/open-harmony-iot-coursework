const $ = selector => document.querySelector(selector);
let busy = false, timer, queryCount = 0;
const statusText = { online: '在线', offline: '离线', maintenance: '维护中' };
async function api(action, body) {
  const response = await fetch('/api/' + action, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
async function act(action, body) {
  if (busy) return;
  busy = true; $('#save').disabled = true;
  try { render(await api(action, body)); }
  catch (error) { $('#error').textContent = error.message + '；保留最后一次成功数据，可能已过期'; }
  finally { busy = false; $('#save').disabled = false; }
}
function render(state) {
  $('#keyword').value = state.keyword; $('#filter').value = state.filter;
  $('#preference').textContent = state.preferences.last_keyword || '空';
  $('#count').textContent = `${state.items.length} / ${state.total} 台`;
  $('#message').textContent = state.evidence;
  $('#error').textContent = state.errorMessage;
  $('#retry').hidden = !state.stale;
  $('#empty').hidden = state.items.length > 0;
  $('#confirmation').hidden = !state.pendingDeleteId;
  $('#confirm-text').textContent = `确定删除设备 ${state.pendingDeleteId} 吗？取消会保留原记录。`;
  $('#cards').replaceChildren();
  for (const item of state.items) {
    const card = document.createElement('article'); card.className = 'card';
    const image = document.createElement('img'); image.alt = '农业大棚示意图';
    image.src = item.imageUri.startsWith('$r(') ? '/greenhouse.svg' : item.imageUri;
    image.referrerPolicy = 'no-referrer'; image.onerror = () => { image.onerror = null; image.src = '/greenhouse.svg'; };
    const info = document.createElement('div');
    for (const [tag, text] of [['h3', item.name], ['p', `${item.id} · ${item.location}`], ['p', `状态：${statusText[item.status]}　电量：${item.battery}%`], ['p', `最后成功更新时间：${item.updatedAt}`]]) {
      const element = document.createElement(tag); element.textContent = text; info.append(element);
    }
    if (item.warning) { const warning = document.createElement('p'); warning.className = 'warning'; warning.textContent = item.warning; info.append(warning); }
    const actions = document.createElement('div'); actions.className = 'actions';
    for (const [text, action, body] of [['设为维护', 'status', { id: item.id, status: 'maintenance' }], ['删除', 'delete-request', { id: item.id }], ['验证回滚', 'rollback', { id: item.id }], ['模拟更新失败', 'failure', { id: item.id }]]) {
      const button = document.createElement('button'); button.textContent = text; button.className = 'secondary'; button.onclick = () => act(action, body); actions.append(button);
    }
    card.append(image, info, actions); $('#cards').append(card);
  }
}
$('#form').onsubmit = event => { event.preventDefault(); act('save', Object.fromEntries(new FormData(event.target))); };
function search() { queryCount++; return act('search', { keyword: $('#keyword').value, filter: $('#filter').value }); }
$('#keyword').oninput = () => { clearTimeout(timer); timer = setTimeout(search, 300); };
$('#filter').onchange = () => { clearTimeout(timer); search(); };
$('#restore').onclick = () => act('restore', {});
$('#retry').onclick = () => act('retry', {});
$('#confirm-delete').onclick = () => act('delete-confirm', {});
$('#cancel-delete').onclick = () => act('delete-cancel', {});
window.addEventListener('pagehide', () => clearTimeout(timer));
window.getQueryCount = () => queryCount;
act('state');
