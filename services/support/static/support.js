'use strict';
const UI=window.SupportUI, {lang}=UI;
const $ = id => document.getElementById(id);
const agent = document.body.dataset.mode === 'agent';
const t = value => agent ? UI.t(value) : customerText(value);
const language = () => agent ? 'zh-CN' : customerLanguage;
const productId = new URLSearchParams(location.search).get('product_id');
const storageKey = () => 'gdstar-support:'+language().split('-')[0]+':'+(productId||'general');
const states = {bot:'机器人接待中',waiting:'等待人工接入',human:'人工接待中',closed:'咨询已结束'};
let configured=false;
let csrf='', token='', sid='', current=null, busy=false, polling=false, pending=null;
let items=[];
async function api(path, body) {
  const response = await fetch(UI.api('/api/support/'+path), {method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,Authorization:'Bearer '+token},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();
  if(response.status===401&&agent)location.href=UI.url('login');
  if(!response.ok) throw new Error(agent ? UI.failure(data) : t(data.error || '请求失败，请重试或联系工作人员。'));
  return data;
}
function endpoint(action=''){return (agent?'agent/':'customer/')+sid+(action?'/'+action:'');}
function error(e){
  const message=e.message||String(e);
  $('error').textContent=t(message);
  if(!agent && language()!=='zh-CN' && (/[㐀-鿿]/.test($('error').textContent)||e instanceof TypeError)) $('error').textContent=t('连接失败，请重试。');
}
function showProduct(panel, product){
  panel.replaceChildren();
  if(product.error){panel.textContent=product.product_id+' · '+t(product.error==='catalog_not_found'?'目录中未找到此商品。':'商品目录暂不可用，请稍后重试或转人工。');return;}
  const name=document.createElement('strong');
  name.textContent=product.names?.[language() === 'zh-CN' ? 'zh' : language()] || product.name;
  const number=document.createElement('div');
  number.textContent=t('厂家件号')+' '+(product.manufacturer_part_number||t('待核对'));
  if(product.manufacturer_part_number){
    const copy=document.createElement('button');
    copy.type='button';copy.textContent=t('复制件号');
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(product.manufacturer_part_number);copy.textContent=t('已复制');}
      catch{error(new Error('请选中厂家件号并复制。'));}
    };
    number.append(copy);
  }
  const sku=document.createElement('small');
  sku.textContent='SKU '+product.sku+'　';
  panel.append(name,number,sku);
  if(product.detail_url){
    const link=document.createElement('a');
    const target=new URL(product.detail_url,location.origin);target.searchParams.set('lang',language().split('-')[0]);link.href=target.pathname+target.search;link.target='_blank';link.rel='noopener';link.textContent=t('商品详情 ↗');
    panel.append(link);
  }
}
function renderQuick(thread){
  const panel=$('quick');
  panel.hidden=busy||thread.status!=='bot'||thread.messages.some(m=>m.role==='customer');
  if(panel.hidden)return;
  const kind=language()+(thread.product?'product':'general');
  if(panel.dataset.kind===kind)return;
  panel.dataset.kind=kind;panel.replaceChildren();
  const prompts=thread.product?['厂家件号是什么？','这件适合我的车吗？','价格和库存能确认吗？']:['我有一个件号'];
  for(const original of prompts){
    const prompt=t(original);
    const button=document.createElement('button');
    button.type='button';button.textContent=t(prompt);
    button.onclick=()=>{
      if(!thread.product){$('content').focus();$('content').placeholder=t('请输入完整厂家件号、SKU 或 OE 号');return;}
      $('content').value=t(prompt);$('compose').requestSubmit();
    };
    panel.append(button);
  }
}
function renderSummary(thread){
  const panel=$('summary');
  const messages=thread.messages.filter(m=>m.role==='customer');
  const remarks=messages.map(m=>m.content).filter(s=>!['人工','转人工'].includes(s.trim()));
  const text=remarks.join('\n');
  const topics=[];
  if(/价格|报价|多少钱|price|quote|цен/i.test(text))topics.push('价格');
  if(/库存|有货|现货|stock|availability|налич|остат/i.test(text))topics.push('库存');
  if(/适配|适合|能装|fit|compatib|примен|подойд/i.test(text))topics.push('适配');
  if(/件号|编号|SKU|OE|part number|артикул/i.test(text))topics.push('编号');
  const lines=[t('咨询事项')+': '+(topics.map(t).join(' / ')||t('见顾客原话'))];
  for(const remark of remarks.slice(-3))lines.push(t('顾客原话')+': '+remark);
  const p=thread.product;
  if(topics.includes('价格') && p?.price?.amount==null)lines.push(t('待核实：报价'));
  if(topics.includes('库存') && p?.availability?.quantity_available==null)lines.push(t('待核实：库存数量'));
  if(topics.includes('适配'))lines.push(t('需核对车型及厂家适用条件'));
  if(thread.reason)lines.push(t('接待原因')+': '+UI.system(thread.reason));
  if(panel.dataset.thread!==thread.id){panel.open=true;panel.dataset.thread=thread.id;}
  panel.hidden=false;
  $('summaryText').textContent=lines.join('\n');
}
function render(thread){
  if(thread.id!==sid) return;
  current=thread;
  const product=thread.product;
  const panel=$('product');
  panel.hidden=!product;
  if(product && panel.dataset.product!==thread.id+product.product_id+language()){
    panel.dataset.product=thread.id+product.product_id+language();
    showProduct(panel,product);
  }
  if(agent)renderSummary(thread);else renderQuick(thread);
  $('status').textContent=t(states[thread.status])+(agent&&thread.reason?' · '+thread.reason:'');
  if(agent) $('title').textContent='咨询 #'+sid.slice(0,8);
  const log=$('messages'), old=log.dataset.signature;
  const signature=sid+language()+':'+thread.messages.map(m=>m.id).join(',');
  if(old!==signature){
    const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<100;
    log.replaceChildren();
    for(const m of thread.messages){
      const box=document.createElement('div');box.className='message '+m.role;
      if(m.role!=='system'){
        const label=document.createElement('small');
        label.textContent=t(({customer:agent?'顾客':'您',bot:'智能客服',human:'人工客服'})[m.role])+' · '+new Date(m.created_at).toLocaleTimeString(language(),{hour:'2-digit',minute:'2-digit'});
        box.append(label);
      }
      const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=m.role==='system'?UI.system(m.content,language()):m.content;box.append(bubble);if(agent && m.role==='bot') box.append(answerEvidence(m.evidence));log.append(box);
    }
    log.dataset.signature=signature;
    if(nearBottom||!old||!old.startsWith(sid)) log.scrollTop=log.scrollHeight;
  }
  const writable=thread.status!=='closed'&&(!agent||thread.status==='human');
  $('content').disabled=!writable||busy;$('send').disabled=!writable||busy;
  $('send').textContent=t(busy?'发送中…':(agent?'发送回复 ↗':'发送消息 ↗'));
  if(agent){
    $('openAnswers').disabled = !writable || busy;
    if (!writable && $('answers').open) $('answers').close();
    $('claim').disabled=thread.status==='closed'||thread.status==='human';
    $('resume').disabled=thread.status==='closed'||thread.status==='bot';
    $('close').disabled=thread.status==='closed';
  }else $('handoff').disabled=thread.status!=='bot';
}
function renderList(){
  $('counts').textContent=t('待接入')+' '+items.filter(row=>row.status==='waiting').length+' · '+t('最近会话')+' '+items.length;
  const list=$('threads');list.replaceChildren();
  const visible=items.filter(t=>!$('filter').value||t.status===$('filter').value);
  if(!visible.length){list.textContent=t('暂无此类咨询');return;}
  for(const row of visible){
    const button=document.createElement('button');button.className='thread'+(sid===row.id?' active':'');
    const title=document.createElement('strong');title.textContent=row.title||t('尚未提问的咨询');
    const state=document.createElement('small');state.textContent=t(states[row.status])+' · #'+row.id.slice(0,8);
    button.append(title,state);button.onclick=async()=>{
      if(busy)return;
      sid=row.id;pending=null;$('content').value='';$('error').textContent='';renderList();
      try{render(await api(endpoint()));}catch(e){error(e);}
    };list.append(button);
  }
}
async function refresh(){
  if(polling||(!agent&&!token))return;
  polling=true;
  try{
    if(agent){items=(await api('agent')).items;renderList();}
    if(sid){const path=endpoint();render(await api(path));}
  }catch(e){error(e);}finally{polling=false;}
}
async function newChat(){
  if(busy)return;
  const data=await api('customer',{language:language(),...(productId===null?{}:{product_id:productId})});token=data.token;sid=data.thread.id;pending=null;
  localStorage.setItem(storageKey(),JSON.stringify({token,sid}));$('content').value='';$('error').textContent='';render(data.thread);
}
$('compose').onsubmit=async event=>{
  event.preventDefault();if(busy||!sid)return;
  const content=$('content').value.trim();if(!content)return;
  if(!pending||pending.content!==content||pending.sid!==sid)pending={content,request_id:crypto.randomUUID(),sid};
  busy=true;$('error').textContent='';render(current);
  try{render(await api(endpoint('message'),agent?pending:{...pending,language:language()}));$('content').value='';pending=null;}
  catch(e){error(e);}
  finally{busy=false;render(current);}
};
$('content').onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();$('compose').requestSubmit();}};
for(const action of (agent?['claim','resume','close']:['handoff'])){
  $(action).onclick=async()=>{if(!sid)return;try{$('error').textContent='';render(await api(endpoint(action),{}));await refresh();}catch(e){error(e);}};
}
function setupAnswerPicker() {
  const dialog = $('answers'), excerpt = $('excerpt'), draft = $('content');
  const label = dialog.querySelector('label[for="excerpt"]');
  let articles = [], generation = 0, target;
  function updateInsert() {
    const length = draft.value.length + (draft.value ? 2 : 0) + excerpt.value.trim().length;
    $('insertAnswer').disabled = !excerpt.value.trim() || length > draft.maxLength;
    if (!excerpt.hidden) $('answerStatus').textContent = length > draft.maxLength
      ? '回复超过 4000 字，请缩短引用内容。' : '可编辑引用内容，再加入草稿。';
  }
  function results() {
    excerpt.value = '';
    excerpt.hidden = label.hidden = true;
    updateInsert();
    const matches = matchKnowledge(articles, $('answerQuery').value);
    $('answerList').replaceChildren();
    $('answerStatus').textContent = matches.length ? '找到 ' + matches.length + ' 条' :
      (articles.length ? '没有匹配的条目。' : '知识库暂无条目。');
    for (const item of matches) {
      const button = document.createElement('button');
      button.className = 'thread';
      button.textContent = item.title;
      button.onclick = () => {
        excerpt.hidden = label.hidden = false;
        excerpt.value = item.content;
        updateInsert();
        excerpt.focus();
      };
      $('answerList').append(button);
    }
  }
  $('openAnswers').onclick = async () => {
    if (busy || current?.id !== sid || current.status !== 'human') return;
    target = sid;
    const revision = ++generation;
    articles = [];
    $('answerQuery').value = '';
    $('answerQuery').disabled = true;
    results();
    $('answerStatus').textContent = '正在加载条目…';
    dialog.showModal();
    try {
      const response = await fetch(UI.api('/api/knowledge'));
      if (response.status === 401) { location.assign(UI.url('login')); return; }
      if (!response.ok) throw new Error('知识库加载失败，请关闭后重试。');
      const data = await response.json();
      if (!dialog.open || revision !== generation) return;
      articles = data.items;
      results();
      $('answerQuery').disabled = false;
      $('answerQuery').focus();
    } catch (err) {
      if (dialog.open && revision === generation) $('answerStatus').textContent = err.message;
    }
  };
  $('answerQuery').oninput = results;
  excerpt.oninput = updateInsert;
  $('dismissAnswers').onclick = () => dialog.close();
  $('insertAnswer').onclick = () => {
    if (target !== sid || current?.status !== 'human' || draft.disabled) { dialog.close(); return; }
    updateInsert();
    if ($('insertAnswer').disabled) return;
    draft.value += (draft.value ? '\n\n' : '') + excerpt.value.trim();
    dialog.close();
    draft.focus();
    draft.setSelectionRange(draft.value.length, draft.value.length);
  };
}
async function staffApi(path,body){
  const response=await fetch(UI.api('/api/auth/'+path),{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();if(!response.ok)throw new Error(UI.failure(data));return data;
}
async function init(){
  if(!agent){
    const elements=[...document.querySelectorAll('title,.brand b,header>span,.customer-site-nav a,.intro h1,.intro p,.intro .guide b,.chat-head h2,#new,#handoff,label[for="content"],#hint,#send')];
    const originals=elements.map(node=>node.innerHTML);
    const strings=elements.map(node=>node.textContent);
    const placeholder=$('content').placeholder;
    function applyLanguage(){
      document.documentElement.lang=language();
      $('language').value=language();
      elements.forEach((node,i)=>{
        if(language()==='zh-CN')node.innerHTML=originals[i];
        else node.textContent=t(strings[i]);
      });
      document.querySelectorAll('.customer-site-nav a, .customer-site-header [data-route]').forEach(link=>{const target=new URL(link.href,location.origin);target.searchParams.set('lang',language().split('-')[0]);link.href=target.pathname+target.search;});
      $('content').placeholder=t(placeholder);
      $('error').textContent='';
      if(current)render(current);else $('status').textContent=t('正在连接…');
    }
    $('language').onchange=()=>{
      customerLanguage=$('language').value;
      localStorage.setItem('parts-language',customerLanguage);
      localStorage.setItem('yx-language',customerLanguage.split('-')[0]);
      localStorage.setItem('gd-lang',customerLanguage.split('-')[0]);
      if(token&&sid)localStorage.setItem(storageKey(),JSON.stringify({token,sid}));
      const url=new URL(location.href);
      url.searchParams.set('lang',customerLanguage.split('-')[0]);history.replaceState(null,'',url);
      applyLanguage();
    };
    applyLanguage();
  }
  csrf=(await api('bootstrap')).csrf_token;
  if(agent){
    setupAnswerPicker();
    $('filter').onchange=renderList;
    const info=await staffApi('bootstrap');
    if(!info.user){location.href=UI.url('login');return;}
    csrf=info.csrf_token;
    $('staffName').textContent=info.user.username;
    $('adminLink').hidden=info.user.role!=='admin';
    $('accountsLink').hidden=info.user.role!=='admin';
    $('logout').onclick=async()=>{if(busy)return;try{await staffApi('logout',{});location.href=UI.url('login');}catch(e){error(e);}};
    $('passwordButton').onclick=()=>$('passwordDialog').showModal();
    $('cancelPassword').onclick=()=>$('passwordDialog').close();
    $('passwordDialog').onclose=()=>{$('passwordForm').reset();$('passwordError').textContent='';};
    $('passwordForm').onsubmit=async e=>{e.preventDefault();try{await staffApi('password',{old_password:$('oldPassword').value,password:$('newPassword').value});location.href=UI.url('login');}catch(err){$('passwordError').textContent=err.message;}};
    await refresh();
  }else{
    $('new').onclick=()=>newChat().catch(error);
    try{const saved=JSON.parse(localStorage.getItem(storageKey()));if(saved){token=saved.token;sid=saved.sid;}}catch{}
    if(sid){try{render(await api(endpoint()));}catch(e){error(e);$('status').textContent=t('连接失败，可重试或新建咨询');}}
    else await newChat();
  }
  setInterval(refresh,2000);
}
init().catch(error);
