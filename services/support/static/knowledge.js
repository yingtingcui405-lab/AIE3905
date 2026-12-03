'use strict';
function answerEvidence(record) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '回答依据';
  details.append(summary);
  function line(text) {
    const p = document.createElement('p');
    p.textContent = text;
    details.append(p);
  }
  if (!record) {
    line('此历史回复未记录依据。');
    return details;
  }
  const decisions = {answer:'业务相关', clarify:'需要澄清', off_topic:'超出服务范围', part_number:'直接查询厂家件号', workbench:'管理工作台咨询'};
  line([record.model, decisions[record.decision]].filter(Boolean).join(' · '));
  line('参考 SKU：' + (record.products.join('、') || '无'));
  if (!record.articles.length) line('本次未使用知识条目。');
  for (const article of record.articles) line(article.title + ' · 版本 ' + article.version + '\n' + article.excerpt);
  return details;
}

function matchKnowledge(articles, text) {
  const query = text.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  return articles.map(article => {
    const title = article.title.toLowerCase();
    const content = article.content.toLowerCase();
    const matches = terms.every(term => title.includes(term) || content.includes(term));
    const rank = terms.filter(term => title.includes(term)).length + (title === query ? terms.length + 1 : 0);
    return {article, matches, rank};
  }).filter(row => row.matches).sort((a,b) => b.rank - a.rank).map(row => row.article);
}

if (document.getElementById('editor')) {
const el = id => document.getElementById(id);
let csrf, canEdit, selected, editing, articles = [], saving = false;

async function request(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf},
    body: JSON.stringify(body)
  };
  const response = await fetch(SupportUI.api(path), options);
  if (response.status === 401) location.assign(SupportUI.url('login'));
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || '请求失败。'), {status: response.status});
  return data;
}

function read(article) {
  selected = article;
  el('editor').hidden = true;
  el('reader').hidden = false;
  el('heading').textContent = article?.title || '条目详情';
  el('article').textContent = article?.content || '从列表选择条目查看正文。';
  el('modelStatus').hidden = !article;
  el('modelStatus').textContent = article?.model_enabled ? 'DeepSeek 可引用' : '仅供员工查阅';
  el('copy').hidden = !article;
  for (const button of el('results').children) button.classList.toggle('active', button.dataset.id === article?.id);
  el('edit').hidden = !canEdit || !article;
}

async function refresh() {
  articles = (await request('/api/knowledge')).items;
  search();
}

function search() {
  const query = el('query').value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  const items = matchKnowledge(articles, query);
  el('results').replaceChildren();
  for (const article of items) {
    const button = document.createElement('button');
    button.className = 'thread';
    button.dataset.id = article.id;
    button.classList.toggle('active', selected?.id === article.id);
    const title = document.createElement('strong');
    title.textContent = article.title;
    const preview = document.createElement('small');
    const match = terms.map(term => article.content.toLowerCase().indexOf(term)).find(index => index >= 0);
    const start = Math.max(0, (match || 0) - 12);
    preview.textContent = (start ? '…' : '') + article.content.slice(start,start + 68) + (article.content.length > start + 68 ? '…' : '');
    button.append(title, preview);
    button.onclick = () => { if (canLeaveEditor()) read(article); };
    el('results').append(button);
  }
  el('notice').textContent = items.length ? '共 ' + items.length + ' 条' :
    query ? '没有找到匹配条目。' : '知识库暂无条目。';
}

function edit(article) {
  editing = article;
  el('reader').hidden = true;
  el('editor').hidden = false;
  el('editorHeading').textContent = article ? '编辑条目' : '新建条目';
  el('title').value = article?.title || '';
  el('content').value = article?.content || '';
  el('modelEnabled').checked = Boolean(article?.model_enabled);
  el('title').focus();
}

function dirty() {
  return !el('editor').hidden && (el('title').value !== (editing?.title || '') || el('content').value !== (editing?.content || '') || el('modelEnabled').checked !== Boolean(editing?.model_enabled));
}
function canLeaveEditor() {
  return !saving && (!dirty() || window.confirm('放弃尚未保存的修改？'));
}
window.addEventListener('beforeunload', event => {
  if (dirty()) { event.preventDefault(); event.returnValue = ''; }
});
function report(error) { el('notice').textContent = error.message; }
async function init() {
  const auth = await request('/api/auth/bootstrap');
  if (!auth.user) { location.assign('/login'); return; }
  csrf = auth.csrf_token;
  canEdit = auth.user.role === 'admin';
  el('preview').hidden = el('admin').hidden = el('create').hidden = !canEdit;
  el('previewForm').onsubmit = async event => {
    event.preventDefault();
    const question = el('question').value.trim();
    el('runPreview').disabled = true;
    el('previewResults').replaceChildren();
    el('previewStatus').textContent = '正在检索…';
    try {
      const {items} = await request('/api/knowledge/preview', {question});
      el('previewStatus').textContent = items.length ? '可供模型参考的片段（' + items.length + '）' : '此问题未匹配到可引用条目。';
      for (const item of items) {
        const title = document.createElement('strong');
        const excerpt = document.createElement('p');
        title.textContent = item.title;
        excerpt.textContent = item.excerpt;
        excerpt.className = 'bubble';
        el('previewResults').append(title, excerpt);
      }
    } catch (error) { el('previewStatus').textContent = error.message; }
    finally { el('runPreview').disabled = false; }
  };
  el('search').onsubmit = event => { event.preventDefault(); search(); };
  el('query').oninput = search;
  el('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(selected.content); el('notice').textContent = '正文已复制。'; }
    catch {
      const range = document.createRange();
      range.selectNodeContents(el('article'));
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(range);
      el('notice').textContent = '已选中正文，请使用系统复制命令。';
    }
  };
  el('create').onclick = () => { if (canLeaveEditor()) edit(null); };
  el('edit').onclick = () => edit(selected);
  el('cancel').onclick = () => { if (canLeaveEditor()) read(selected); };
  el('editor').onsubmit = async event => {
    event.preventDefault();
    if (saving) return;
    saving = el('save').disabled = true;
    try {
      const body = {title: el('title').value, content: el('content').value, version: editing?.version, model_enabled: el('modelEnabled').checked};
      const article = await request('/api/knowledge' + (editing ? '/' + editing.id : ''), body);
      read(article);
      await refresh();
      el('notice').textContent = '条目已保存。';
    } catch (error) {
      if (error.status === 409) {
        try { await refresh(); } catch (refreshError) { report(refreshError); return; }
        el('notice').textContent = '其他人已更新此条目。你的草稿仍在编辑框中，请先复制需要保留的内容，再从列表打开最新版本。';
      } else report(error);
    }
    finally { saving = el('save').disabled = false; }
  };
  await refresh();
}
init().catch(report);
}
