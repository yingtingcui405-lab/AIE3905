'use strict';
const $ = (id) => document.getElementById(id);
const state = { csrf: '', settings: null, session: null, sessions: [], product: null, busy: false, page: 1, query: '', category: '', pages: 1, libraryRequest: 0, issues: [], pendingPoll: null };
let toastTimer;
function el(tag, className, value) { const node = document.createElement(tag); if (className) node.className = className; if (value !== undefined) node.textContent = value; return node; }
function icon(name, className = '') { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (className) svg.setAttribute('class', className); const use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', '#' + name); svg.append(use); return svg; }
function showToast(message, error = false) { clearTimeout(toastTimer); $('toast').textContent = message; $('toast').classList.toggle('error', error); $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; }, error ? 8000 : 4500); }
function notice(target, text, error = false) { const node = $(target); node.textContent = text; node.classList.toggle('error', error); node.hidden = !text; }
function dateTime(value) { if (!value) return ''; const dt = new Date(value); return Number.isNaN(dt.getTime()) ? String(value) : dt.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }); }
async function api(path, body) {
  let response;
  try { response = await fetch(SupportUI.api(path), { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store', headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': state.csrf }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch (_) { const err = new Error('无法连接本地服务，请确认程序仍在运行。若请求已发送，请刷新查看处理状态，避免重复发送。'); err.code = 'NETWORK_ERROR'; throw err; }
  let result;
  try { result = await response.json(); } catch (_) { throw new Error('本地服务返回了无效响应，请检查服务窗口。'); }
  if(response.status===401){location.href=SupportUI.url('login');}
  if (!response.ok) { const err = new Error(result.error || '请求失败，请稍后重试。'); err.code = result.code; err.details = result.details; err.session = result.session; throw err; }
  return result;
}
function closeMobile() { $('sidebar').classList.remove('open'); $('mobileScrim').classList.remove('visible'); }
function openDialog(id) { closeMobile(); const d = $(id); if (!d.open) d.showModal(); }
function closeDialog(id) { $(id).close(); }
function setBusy(value) {
  state.busy = value;
  $('thinking').hidden = !value;
  $('sendButton').disabled = value || !state.session;
  $('messageInput').disabled = value || !state.session;
  $('newChat').disabled = value;
  $('chooseContext').disabled = value;
  $('changeProduct').disabled = value;
  document.querySelectorAll('.quick-card,.session-btn,.retry-button,.table-select').forEach((b) => { b.disabled = value; });
  $('sendButton').querySelector('span').textContent = value ? '请求中' : '发送';
}
function renderSettings() {
  const s = state.settings;
  if (!s) return;
  const configured = s.configured;
  $('connectionText').textContent = configured ? 'DeepSeek 已配置' : '尚未配置 DeepSeek 密钥';
  $('connectionModel').textContent = configured ? s.model : '配置后开始咨询';
  $('connectionDot').classList.toggle('ready', configured);
  $('settingsDot').classList.toggle('ready', configured);
  $('keyStatusDot').classList.toggle('ready', configured);
  $('keyStatus').textContent = configured ? (s.key_source === 'environment' ? '已配置 · 使用后端环境变量' : '已配置 · 密钥保存在本机后端') : '未配置 · 请在下方添加 API 密钥';
  $('modelSelect').value = s.model || 'deepseek-flash';
  $('clearKey').disabled = s.key_source !== 'saved';
}
function renderSessions() {
  const list = $('sessionList'); list.replaceChildren();
  state.sessions.forEach((session) => { const btn = el('button', 'session-btn' + (session.id === state.session?.id ? ' current' : '')); btn.type = 'button'; btn.title = session.title || '新咨询'; btn.append(el('span', '', session.title || '新咨询')); btn.disabled = state.busy; btn.addEventListener('click', () => activateSession(session.id)); list.append(btn); });
}
async function refreshMeta() {
  const b = await api('/api/bootstrap'); state.sessions = b.sessions || []; state.settings = b.settings; state.csrf = b.csrf_token;
  $('productCount').textContent = String(b.product_count ?? 0); $('issueCount').textContent = String(b.pending_count ?? 0);
  renderSettings(); renderSessions();
}
function renderMessages() {
  const list = $('messages'); list.replaceChildren();
  const msgs = state.session?.messages || [];
  $('welcome').hidden = msgs.length > 0;
  const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
  msgs.forEach((m) => {
    const article = el('article', 'message ' + m.role); article.dataset.messageId = m.id || m.request_id;
    const avatar = el('div', 'message-avatar', m.role === 'assistant' ? 'AI' : '您');
    const body = el('div', 'message-body'); const meta = el('div', 'message-meta');
    meta.append(el('strong', '', m.role === 'assistant' ? 'DeepSeek' : '我的咨询'), el('span', '', dateTime(m.created_at)));
    if (m.role === 'assistant' && m.model) meta.append(el('span', '', m.model));
    body.append(meta, el('p', 'message-content', m.content));
    if (m.role === 'assistant') body.append(answerEvidence(m.evidence));
    if (m.context_skus?.length) body.append(el('div', 'message-context', '参考配件：' + m.context_skus.join('、')));
    if (m.role === 'user' && m.status === 'failed') {
      const err = el('div', 'message-error'); err.append(el('strong', '', '系统提示 · 本次未生成客服回复'), el('div', '', m.error || 'DeepSeek 调用失败。'));
      if (lastUser?.request_id === m.request_id) { const retry = el('button', 'retry-button', '重试此条咨询'); retry.type = 'button'; retry.disabled = state.busy; retry.addEventListener('click', () => sendChat(null, m.request_id)); err.append(retry); }
      else err.append(el('div', '', '这条咨询后已有新消息。如需继续，请重新提问。'));
      body.append(err);
    } else if (m.role === 'user' && m.status === 'pending' && !state.busy) {
      body.append(el('div', 'message-context', '系统状态：请求处理中，正在恢复结果…'));
    }
    article.append(avatar, body); list.append(article);
  });
  const title = state.session?.title || '销售咨询'; $('sessionTitle').textContent = title === '新咨询' ? '销售咨询' : title;
  if (state.session) $('exportChat').href = SupportUI.api('/api/sessions/' + encodeURIComponent(state.session.id) + '/export');
}
function scrollBottom() { requestAnimationFrame(() => { $('conversationScroll').scrollTop = $('conversationScroll').scrollHeight; }); }
function field(dl, name, value) { const row = el('div', 'detail-field'); row.append(el('dt', '', name), el('dd', '', value === null || value === undefined || value === '' ? '未提供' : String(value))); dl.append(row); }
function detailSection(title, rows) { const section = el('section', 'detail-section'); section.append(el('h4', '', title)); const dl = el('dl'); rows.forEach(([n,v]) => field(dl,n,v)); section.append(dl); return section; }
function renderProduct() {
  const box = $('productDetail'); box.replaceChildren(); const p = state.product;
  $('contextLabel').textContent = p ? p.name + ' · ' + p.sku : '选择参考配件'; $('changeProduct').textContent = p ? '更换配件 ↗' : '选择配件 ↗';
  if (!p) {
    const empty = el('div', 'detail-empty'); empty.append(icon('part-disc', 'disc-illustration'), el('h3', '', '先选一件参考配件'), el('p', '', '从资料库中选择当前咨询的配件，规格、编号与适配依据将在这里展示。'));
    const btn = el('button', 'secondary', '打开配件资料库'); btn.addEventListener('click', openLibrary); empty.append(btn);
    const checklist = el('div', 'reference-checklist'); checklist.append(el('h4', '', '核验适配前，请准备')); ['品牌、车型及年款', '排量或发动机型号', '经过核实的原厂 OE 编号'].forEach((t) => checklist.append(el('p', '', t))); empty.append(checklist); box.append(empty); return;
  }
  const visual = el('div', 'product-visual'); visual.append(icon('part-disc', 'disc-illustration'), el('small', '', '机械示意 · 非商品实拍')); box.append(visual, el('h3', 'product-title', p.name), el('p', 'sku-line', 'SKU  ' + p.sku));
  const badges = el('div'); badges.append(el('span', 'badge ' + (p.fitment_status === 'verified' ? 'good' : 'warning'), p.fitment_status === 'verified' ? '资料标记已核实' : '适配未核实')); if (p.is_example) badges.append(el('span', 'badge example', '示例资料')); box.append(badges);
  box.append(el('div', 'fitment-box', p.is_example ? '当前为示例配件，适配信息未核实。价格、库存和规格不可据此作销售承诺。' : p.fitment_status === 'verified' ? '适配状态来自您录入的资料。请核对具体车辆信息及原厂编号，不能仅凭配件名称判断。' : '尚无可靠适配结论。请补充车辆信息及核实依据，不能承诺通用或一定能装。'));
  box.append(detailSection('配件识别', [['原厂 OE',(p.oe_numbers || []).join('、')],['配件品牌',p.brand],['分类',p.category],['安装位置',p.position],['规格尺寸',p.specs],['包装数量',p.pack_qty ? p.pack_qty + ' 件 / 包' : null]]));
  box.append(detailSection('适配与依据', [['适配车型',p.vehicle_models],['年款',p.years],['排量 / 发动机',p.engine],['核实依据',p.fitment_source]]));
  const ps = el('div', 'price-stock'); [['资料价格',p.price === null ? '待确认' : '¥ ' + Number(p.price).toFixed(2)],['资料库存',p.stock === null ? '待确认' : p.stock + ' 件']].forEach(([label,value]) => { const div = el('div'); div.append(el('small','',label),el('strong', value === '待确认' ? 'unknown' : '',value)); ps.append(div); }); box.append(ps, el('p','detail-description','以上为本地录入资料，未连接实时库存或报价系统。'));
  if (p.updated_at) box.append(el('p','detail-description','资料更新于 ' + new Date(p.updated_at).toLocaleString('zh-CN')));
  if (p.description) { const section = el('section','detail-section'); section.append(el('h4','','商品说明'),el('p','detail-description',p.description)); box.append(section); }
  if (p.install_notes) { const section = el('section','detail-section'); section.append(el('h4','','安装注意事项'),el('p','detail-description',p.install_notes)); box.append(section); }
  const clear = el('button','text-btn clear-context','取消当前参考配件'); clear.disabled = state.busy; clear.addEventListener('click', () => selectProduct(null)); box.append(clear);
}
async function loadSelectedProduct() {
  const sku = state.session?.selected_sku; state.product = null;
  if (sku) { try { state.product = await api('/api/products/' + encodeURIComponent(sku)); } catch (e) { showToast(e.message,true); } }
  renderProduct();
}
async function useSession(session) { state.session = session; renderMessages(); renderSessions(); await loadSelectedProduct(); setBusy(false); schedulePendingPoll(); }
async function activateSession(id) {
  if (state.busy) return;
  try { closeMobile(); await useSession(await api('/api/sessions/' + encodeURIComponent(id) + '/activate', {})); scrollBottom(); }
  catch (e) { showToast(e.message,true); }
}
async function createSession() {
  if (state.busy) return;
  try { closeMobile(); await useSession(await api('/api/sessions', {})); await refreshMeta(); $('messageInput').value = ''; $('messageInput').focus(); }
  catch(e) { showToast(e.message,true); }
}
function schedulePendingPoll() {
  clearTimeout(state.pendingPoll);
  if (!state.session?.messages?.some((m) => m.status === 'pending')) return;
  const id = state.session.id;
  state.pendingPoll = setTimeout(async () => { try { if (state.session?.id !== id || state.busy) return; const session = await api('/api/sessions/' + encodeURIComponent(id)); if (state.session?.id === id) { state.session = session; renderMessages(); schedulePendingPoll(); } } catch(e) { showToast(e.message,true); } }, 3000);
}
async function sendChat(text, retryId) {
  if (state.busy || !state.session) return;
  const content = (text ?? $('messageInput').value).trim();
  if (!retryId && !content) { $('messageInput').focus(); return; }
  if (!retryId && content.length > 4000) { showToast('咨询内容不能超过 4000 字。',true); return; }
  const requestId = retryId || crypto.randomUUID(); const sessionId = state.session.id;
  setBusy(true);
  if (!retryId) { $('messageInput').value = ''; state.session.messages.push({ id:requestId, request_id:requestId,role:'user',content,status:'pending',created_at:new Date().toISOString(),context_skus:[] }); }
  renderMessages(); scrollBottom();
  try {
    const result = await api(retryId ? '/api/chat/retry' : '/api/chat', retryId ? {session_id:sessionId,request_id:requestId} : {session_id:sessionId,content,request_id:requestId});
    state.session = result.session;
  } catch(e) {
    if (e.session) state.session = e.session;
    else { try { state.session = await api('/api/sessions/' + encodeURIComponent(sessionId)); } catch(_) { /* The local request remains visible until state can be recovered. */ } }
    showToast(e.message,true);
  } finally {
    setBusy(false); renderMessages(); scrollBottom(); schedulePendingPoll();
    try { await refreshMeta(); } catch(_) { /* Keep the visible service error; do not replace it with a second toast. */ }
    $('messageInput').focus();
  }
}
async function syncHistory() {
  const data = await api('/api/erp-sync');
  const list = $('erpHistory');
  list.replaceChildren();
  for (const run of data.items) {
    const result = run.status === 'done'
      ? '新增 ' + run.created + '，更新 ' + run.updated + '，未变 ' + run.unchanged + '，保留人工字段的商品 ' + run.preserved
      : run.status === 'running' ? '同步中' : '失败 · ' + run.error;
    list.append(el('li','',new Date(run.started).toLocaleString('zh-CN') + ' · ' + result));
  }
}
async function openLibrary() { openDialog('libraryDialog'); await loadProducts(); }
async function loadProducts() {
  const request = ++state.libraryRequest; const params = new URLSearchParams({ q:state.query, category:state.category, page:String(state.page) });
  $('pageSummary').textContent = '正在读取配件资料…'; $('previousPage').disabled = true; $('nextPage').disabled = true;
  try {
    const result = await api('/api/products?' + params);
    if (request !== state.libraryRequest) return;
    state.page = result.page; state.pages = result.pages || 1;
    const categories = $('categoryFilter'); const chosen = state.category; categories.replaceChildren(new Option('全部分类','')); result.categories.forEach((c) => categories.add(new Option(c,c))); categories.value = chosen;
    const rows = $('productRows'); rows.replaceChildren();
    if (!result.items.length) { const row = el('tr'); const td = el('td','table-empty','没有找到配件，请调整搜索条件或导入资料。'); td.colSpan = 5; row.append(td); rows.append(row); }
    result.items.forEach((p) => {
      const tr = el('tr'); const name = el('td'); name.append(el('strong','',p.name),el('small','sku',p.sku)); if (p.is_example) name.append(el('span','badge example','示例资料'));
      const cat = el('td'); cat.append(el('div','',p.category),el('small','',p.brand || '品牌未提供'));
      const fit = el('td'); fit.append(el('span','badge ' + (p.fitment_status === 'verified' ? 'good' : 'warning'),p.fitment_status === 'verified' ? '资料标记已核实' : '适配未核实'));
      const price = el('td'); price.append(el('div','',p.price === null ? '价格待确认' : '¥ ' + Number(p.price).toFixed(2)),el('small','',p.stock === null ? '库存待确认' : '资料库存 ' + p.stock));
      const action = el('td'); const selected = state.session?.selected_sku === p.sku; const btn = el('button','secondary table-select' + (selected ? ' selected' : ''),selected ? '当前参考' : '选择配件'); btn.disabled = state.busy; btn.addEventListener('click',()=>selectProduct(p.sku)); action.append(btn); tr.append(name,cat,fit,price,action); rows.append(tr);
    });
    $('pageSummary').textContent = '共 ' + result.total.toLocaleString('zh-CN') + ' 件配件 · 每页 ' + result.page_size + ' 件'; $('pageNumber').textContent = state.page + ' / ' + state.pages; $('previousPage').disabled = state.page <= 1; $('nextPage').disabled = state.page >= state.pages;
  } catch(e) { if (request !== state.libraryRequest) return; $('pageSummary').textContent = '配件读取失败'; notice('importNotice',e.message,true); }
}
async function selectProduct(sku) {
  if (state.busy || !state.session) return;
  try { state.session = await api('/api/sessions/' + encodeURIComponent(state.session.id) + '/select', {sku}); await loadSelectedProduct(); closeDialog('libraryDialog'); if (sku) showToast('已设为当前咨询参考配件。'); else showToast('已取消当前参考配件。'); }
  catch(e) { showToast(e.message,true); }
}
async function importProducts() {
  const file = $('importFile').files[0]; if (!file) return;
  $('importButton').disabled = true; notice('importNotice','正在校验导入文件…');
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error('文件过大，请将 JSON 控制在 20 MB 以内。');
    let data; try { data = JSON.parse((await file.text()).replace(/^\uFEFF/,'')); } catch(_) { throw new Error('JSON 格式无效。请使用下载的模板，检查引号、逗号和数组格式。'); }
    const result = await api('/api/products/import',data);
    notice('importNotice','导入成功：新增 ' + result.created + ' 件，更新 ' + result.updated + ' 件。未包含的商品已保留。');
    state.page = 1; await loadProducts(); await refreshMeta(); await loadSelectedProduct();
  } catch(e) { let message = e.message; if (Array.isArray(e.details) && e.details.length) message += '\n' + e.details.join('\n'); notice('importNotice',message,true); }
  finally { $('importButton').disabled = false; $('importFile').value = ''; }
}
function settingsOpen() { $('apiKey').value = ''; notice('settingsNotice',''); renderSettings(); openDialog('settingsDialog'); }
function settingsBusy(busy) { ['saveSettings','testConnection','apiKey','modelSelect','clearKey'].forEach((id) => { $(id).disabled = busy; }); if (!busy) renderSettings(); }
async function persistSettings() { const data = { model:$('modelSelect').value }; if ($('apiKey').value.trim()) data.api_key = $('apiKey').value.trim(); try { state.settings = await api('/api/settings',data); } finally { $('apiKey').value = ''; } renderSettings(); }
async function saveSettings(event) {
  event.preventDefault(); settingsBusy(true); notice('settingsNotice','正在保存设置…');
  try { await persistSettings(); notice('settingsNotice','设置已保存。可以测试连接或返回工作台开始咨询。'); }
  catch(e) { notice('settingsNotice',e.message,true); }
  finally { settingsBusy(false); }
}
async function testConnection() {
  const apiKey = $('apiKey').value.trim();
  settingsBusy(true); notice('settingsNotice','正在请求 DeepSeek 官方 API…');
  try { if ($('modelSelect').value !== state.settings?.model) state.settings = await api('/api/settings',{model:$('modelSelect').value}); const result = await api('/api/settings/test',apiKey ? {api_key:apiKey} : {}); notice('settingsNotice',result.message || 'DeepSeek 官方 API 连接成功。'); }
  catch(e) { notice('settingsNotice',e.message,true); }
  finally { $('apiKey').value = ''; settingsBusy(false); }
}
async function clearKey() {
  settingsBusy(true);
  try { state.settings = await api('/api/settings',{model:$('modelSelect').value,clear_key:true}); $('apiKey').value = ''; renderSettings(); notice('settingsNotice',state.settings.configured ? '已清除本机保存的密钥，后端环境变量密钥仍然有效。' : '已清除本机保存的 API 密钥。'); }
  catch(e) { notice('settingsNotice',e.message,true); }
  finally { settingsBusy(false); }
}
async function openIssues(prefill=false) {
  if (prefill && !$('issueDetails').value) { const last = [...(state.session?.messages || [])].reverse().find((m) => m.role === 'user'); if (last) { $('issueTitle').value = last.content.slice(0,60); $('issueDetails').value = last.content; } }
  notice('issueNotice',''); openDialog('issuesDialog');
  try { state.issues = (await api('/api/issues')).items; renderIssues(); } catch(e) { notice('issueNotice',e.message,true); }
}
function renderIssues() {
  const list = $('issueList'); list.replaceChildren(); const filter = $('issueFilter').value; const items = state.issues.filter((i)=>filter === 'all' || i.status === filter);
  if (!items.length) { list.append(el('div','list-empty',filter === 'closed' ? '暂无已处理记录' : '暂无问题记录\n需要核实的事项，可在这里保存。')); return; }
  items.forEach((issue)=>{
    const card = el('article','issue-card'); const head = el('div','issue-card-head'); head.append(el('h4','',issue.title),el('span','badge '+(issue.status === 'open' ? 'warning' : 'good'),issue.status === 'open' ? '待处理' : '已处理')); card.append(head,el('p','',issue.details));
    const foot = el('div','issue-card-foot'); foot.append(el('small','',dateTime(issue.created_at))); const actions = el('div','issue-card-actions');
    if (issue.session_id) { const link=el('button','','查看咨询'); link.addEventListener('click',()=>{ closeDialog('issuesDialog'); activateSession(issue.session_id); }); actions.append(link); }
    const toggle=el('button','',issue.status === 'open' ? '标记已处理' : '重新打开'); toggle.addEventListener('click',async()=>{toggle.disabled=true;try{await api('/api/issues/'+encodeURIComponent(issue.id),{status:issue.status === 'open' ? 'closed' : 'open'});state.issues=(await api('/api/issues')).items;renderIssues();await refreshMeta();}catch(e){showToast(e.message,true);toggle.disabled=false;}}); actions.append(toggle); foot.append(actions); card.append(foot); list.append(card);
  });
}
async function saveIssue(event) {
  event.preventDefault(); $('saveIssueButton').disabled=true;
  try { await api('/api/issues',{title:$('issueTitle').value.trim(),details:$('issueDetails').value.trim(),session_id:$('linkIssueSession').checked ? state.session?.id : null}); $('issueTitle').value='';$('issueDetails').value='';notice('issueNotice','已保存到本机待处理事项。未通知或转接人工。');$('issueFilter').value='open';state.issues=(await api('/api/issues')).items;renderIssues();await refreshMeta(); }
  catch(e){notice('issueNotice',e.message,true);} finally{$('saveIssueButton').disabled=false;}
}
function bind() {
  $('newChat').addEventListener('click',createSession); $('navChat').addEventListener('click',closeMobile);
  $('erpPanel').ontoggle = () => {
    if ($('erpPanel').open) syncHistory().catch(e => { $('erpNotice').textContent = e.message; });
  };
  $('erpSync').onclick = async () => {
    $('erpSync').disabled = true;
    $('erpNotice').textContent = '正在读取并核对 ERP 目录…';
    try {
      await api('/api/erp-sync', {});
      $('erpNotice').textContent = '同步完成。';
      await Promise.all([loadProducts(), refreshMeta(), loadSelectedProduct()]);
    } catch (e) { $('erpNotice').textContent = e.message; }
    finally {
      $('erpSync').disabled = false;
      try { await syncHistory(); } catch (e) { $('erpNotice').textContent = e.message; }
    }
  };
  ['openLibrary','chooseContext','changeProduct'].forEach((id)=>$(id).addEventListener('click',openLibrary));
  ['openSettings','connectionSettings'].forEach((id)=>$(id).addEventListener('click',settingsOpen));
  $('openIssues').addEventListener('click',()=>openIssues()); $('saveIssue').addEventListener('click',()=>openIssues(true));
  $('chatForm').addEventListener('submit',(e)=>{e.preventDefault();sendChat();});
  $('messageInput').addEventListener('keydown',(e)=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendChat();}});
  document.querySelectorAll('.quick-card').forEach((btn)=>btn.addEventListener('click',()=>sendChat(btn.dataset.prompt)));
  document.querySelectorAll('[data-close]').forEach((btn)=>btn.addEventListener('click',()=>closeDialog(btn.dataset.close)));
  document.querySelectorAll('dialog').forEach((d)=>{d.addEventListener('click',(e)=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});});
  $('settingsDialog').addEventListener('close',()=>{$('apiKey').value='';});
  $('menuToggle').addEventListener('click',()=>{$('sidebar').classList.toggle('open');$('mobileScrim').classList.toggle('visible');}); $('mobileScrim').addEventListener('click',closeMobile);
  $('detailToggle').addEventListener('click',()=>{$('detailPanel').classList.toggle('open');});$('closeDetail').addEventListener('click',()=>{$('detailPanel').classList.remove('open');});
  let debounce; $('productSearch').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{state.query=$('productSearch').value.trim();state.page=1;loadProducts();},220);});
  $('categoryFilter').addEventListener('change',()=>{state.category=$('categoryFilter').value;state.page=1;loadProducts();});
  $('previousPage').addEventListener('click',()=>{if(state.page>1){state.page--;loadProducts();}});$('nextPage').addEventListener('click',()=>{if(state.page<state.pages){state.page++;loadProducts();}});
  $('importButton').addEventListener('click',()=>{$('importFile').click();});$('importFile').addEventListener('change',importProducts);
  $('settingsForm').addEventListener('submit',saveSettings);$('testConnection').addEventListener('click',testConnection);$('clearKey').addEventListener('click',clearKey);
  $('issueForm').addEventListener('submit',saveIssue);$('issueFilter').addEventListener('change',renderIssues);
}
async function start() {
  $('staffLogout').onclick=async()=>{try{await api('/api/auth/logout',{});location.href=SupportUI.url('login');}catch(e){showToast(e.message,true);}};
  bind(); renderProduct(); setBusy(false);
  try { const b=await api('/api/bootstrap');state.csrf=b.csrf_token;state.settings=b.settings;state.sessions=b.sessions||[];$('productCount').textContent=String(b.product_count??0);$('issueCount').textContent=String(b.pending_count??0);renderSettings();await useSession(b.session);scrollBottom(); }
  catch(e){$('connectionText').textContent='本地服务连接失败';showToast(e.message,true);}
}
start();
