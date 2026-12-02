'use strict';
const UI=window.SupportUI, {t,lang}=UI;
const $ = id => document.getElementById(id);
const agent = document.body.dataset.mode === 'agent';
const productId = new URLSearchParams(location.search).get('product_id');
const storageKey = 'gdstar-support:'+lang+':'+(productId||'general');
const states = {bot:t('机器人接待中'),waiting:t('等待人工接入'),human:t('人工接待中'),closed:t('咨询已结束')};
let configured=false;
let csrf='', token='', sid='', current=null, busy=false, polling=false, pending=null;
let items=[];
async function api(path, body) {
  const response = await fetch(UI.api('/api/support/'+path), {method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,Authorization:'Bearer '+token},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();
  if(response.status===401&&agent)location.href=UI.url('login');
  if(!response.ok) throw new Error(UI.failure(data));
  return data;
}
function endpoint(action=''){return (agent?'agent/':'customer/')+sid+(action?'/'+action:'');}
function error(e){$('error').textContent=lang!=='zh'&&/[\u3400-\u9fff]/.test(e.message||'')?t('请求失败，请重试或联系工作人员。'):(e.message||t('请求失败，请重试或联系工作人员。'));}
function showProduct(panel, product){
  panel.replaceChildren();
  if(product.error){panel.textContent=product.product_id+' · '+t(product.error==='catalog_not_found'?'目录中未找到此商品。':'商品目录暂不可用，请稍后重试或转人工。');return;}
  const name=document.createElement('strong');
  name.textContent=UI.productName(product);
  const number=document.createElement('div');
  number.textContent=t('厂家件号')+' '+(product.manufacturer_part_number||t('待核对'));
  if(product.manufacturer_part_number){
    const copy=document.createElement('button');
    copy.type='button';copy.textContent=t('复制件号');
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(product.manufacturer_part_number);copy.textContent=t('已复制');}
      catch{error(new Error(t('请选中厂家件号并复制。')));}
    };
    number.append(copy);
  }
  const sku=document.createElement('small');
  sku.textContent='SKU '+product.sku+'　';
  panel.append(name,number,sku);
  if(product.detail_url){
    const link=document.createElement('a');
    link.href='/product.html?'+new URLSearchParams({id:product.product_id,lang});link.target='_blank';link.rel='noopener';link.textContent=t('商品详情 ↗');
    panel.append(link);
  }
}
function renderQuick(thread){
  const panel=$('quick');
  panel.hidden=busy||thread.status!=='bot'||thread.messages.some(m=>m.role==='customer');
  if(panel.hidden)return;
  const kind=thread.product?'product':'general';
  if(panel.dataset.kind===kind)return;
  panel.dataset.kind=kind;panel.replaceChildren();
  const prompts=thread.product?['厂家件号是什么？','这件适合我的车吗？','价格和库存能确认吗？']:['我有一个件号'];
  for(const original of prompts){
    const prompt=t(original);
    const button=document.createElement('button');
    button.type='button';button.textContent=prompt;
    button.onclick=()=>{
      if(!thread.product){$('content').focus();$('content').placeholder=t('请输入完整厂家件号、SKU 或 OE 号');return;}
      $('content').value=prompt;$('compose').requestSubmit();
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
  if(product && panel.dataset.product!==thread.id+product.product_id){
    panel.dataset.product=thread.id+product.product_id;
    showProduct(panel,product);
  }
  if(agent)renderSummary(thread);else renderQuick(thread);
  $('status').textContent=states[thread.status]+(agent&&thread.reason?' · '+UI.system(thread.reason):'');
  if(agent) $('title').textContent=t('咨询')+' #'+sid.slice(0,8);
  const log=$('messages'), old=log.dataset.signature;
  const signature=sid+':'+thread.messages.map(m=>m.id).join(',');
  if(old!==signature){
    const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<100;
    log.replaceChildren();
    for(const m of thread.messages){
      const box=document.createElement('div');box.className='message '+m.role;
      if(m.role!=='system'){
        const label=document.createElement('small');
        label.textContent=({customer:agent?t('顾客'):t('您'),bot:t(configured?'智能客服':'目录查询'),human:t('人工客服')})[m.role]+' · '+new Date(m.created_at).toLocaleTimeString({zh:'zh-CN',en:'en-GB',ru:'ru-RU'}[lang],{hour:'2-digit',minute:'2-digit'});
        box.append(label);
      }
      const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=m.role==='system'?UI.system(m.content):m.content;box.append(bubble);log.append(box);
    }
    log.dataset.signature=signature;
    if(nearBottom||!old||!old.startsWith(sid)) log.scrollTop=log.scrollHeight;
  }
  const writable=thread.status!=='closed'&&(!agent||thread.status==='human');
  $('content').disabled=!writable||busy;$('send').disabled=!writable||busy;
  $('send').textContent=busy?t('发送中…'):(agent?t('发送回复 ↗'):t('发送消息 ↗'));
  if(agent){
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
    const state=document.createElement('small');state.textContent=states[row.status]+' · #'+row.id.slice(0,8);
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
  const data=await api('customer',{language:lang,...(productId===null?{}:{product_id:productId})});token=data.token;sid=data.thread.id;pending=null;
  localStorage.setItem(storageKey,JSON.stringify({token,sid}));$('content').value='';$('error').textContent='';render(data.thread);
}
$('compose').onsubmit=async event=>{
  event.preventDefault();if(busy||!sid)return;
  const content=$('content').value.trim();if(!content)return;
  if(!pending||pending.content!==content||pending.sid!==sid)pending={content,request_id:crypto.randomUUID(),sid};
  busy=true;$('error').textContent='';render(current);
  try{render(await api(endpoint('message'),pending));$('content').value='';pending=null;}
  catch(e){error(e);}
  finally{busy=false;render(current);}
};
$('content').onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();$('compose').requestSubmit();}};
for(const action of (agent?['claim','resume','close']:['handoff'])){
  $(action).onclick=async()=>{if(!sid)return;try{$('error').textContent='';render(await api(endpoint(action),{}));await refresh();}catch(e){error(e);}};
}
async function staffApi(path,body){
  const response=await fetch(UI.api('/api/auth/'+path),{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();if(!response.ok)throw new Error(UI.failure(data));return data;
}
async function init(){
  const bootstrap=await api('bootstrap');csrf=bootstrap.csrf_token;configured=bootstrap.ai_configured;
  if(!configured){states.bot=t('目录查询');const option=document.querySelector('#filter option[value="bot"]');if(option)option.textContent=states.bot;if($('resume'))$('resume').textContent=t('恢复目录查询');}
  $('ai-state').textContent=t(configured?'AI 已配置':'AI 尚未配置 · 可查询件号或转人工');
  if(agent){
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
    try{const saved=JSON.parse(localStorage.getItem(storageKey));if(saved){token=saved.token;sid=saved.sid;}}catch{}
    if(sid){try{render(await api(endpoint()));}catch(e){error(e);$('status').textContent=t('连接失败，可重试或新建咨询');}}
    else await newChat();
  }
  setInterval(refresh,2000);
}
init().catch(error);
