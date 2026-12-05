'use strict';
(() => {
  const UI=window.SupportUI, $=id=>document.getElementById(id);
  let page=1,pages=1,query='',category='',csrf='',active='',request=0,first=true;
  const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
  const labels={enterprise_minimum_order:'企业最小订购量',enterprise_order_multiple:'企业订购倍数',manufacturer_minimum_order:'厂家最小订购量',manufacturer_order_multiple:'厂家订购倍数',installation_quantity_status:'安装用量状态',net_volume_l:'净容量（L）',units_per_box:'每盒数量',units_per_carton:'整箱数量',height_mm:'高度（mm）',outer_diameter_mm:'外径（mm）',inner_diameter_mm:'内径（mm）',diameter_mm:'直径（mm）',thickness_mm:'厚度（mm）',length_mm:'长度（mm）',width_mm:'宽度（mm）',not_obtained:'尚未取得',not_applicable:'不适用',unknown:'未知',pending_verification:'待核实',catalogue_listed:'厂家目录列出',project_configuration:'系统配置','Aftermarket Branded Part':'品牌售后件','Genuine OE Part':'汽车品牌原厂件'};
  function text(value){
    if(value===null||value===undefined||value==='')return '尚未取得';
    if(typeof value==='boolean')return value?'是':'否';
    if(Array.isArray(value))return value.length?value.map(text).join('；'):'无已记录条目';
    if(typeof value==='object'){
      if(value.zh)return value.zh+(value.basis==='project_configuration'?'（系统询价单位）':'');
      return Object.entries(value).map(([k,v])=>(labels[k]||k)+'：'+text(v)).join('\n');
    }
    return labels[value]||String(value);
  }
  async function api(path,body){
    const response=await fetch(UI.api(path),{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
    const data=await response.json();
    if(response.status===401){location.href=UI.url('login');throw Error('请登录客服员工账号。');}
    if(!response.ok)throw Error(data.error||data.message||'资料读取失败，请重试。');
    return data;
  }
  function facts(rows){const dl=node('dl');for(const [label,value] of rows){dl.append(node('dt',labels[label]||label),node('dd',text(value)));}return dl;}
  function showProduct(p){
    active=p.sku;
    document.querySelectorAll('.parts-result').forEach(b=>b.classList.toggle('active',b.dataset.sku===active));
    const box=$('partsDetail');box.className='';box.replaceChildren(node('small',p.brand||''),node('h2',p.name),node('p',p.manufacturer_part_number||p.sku,'parts-ident'));
    const actions=node('div',undefined,'parts-actions'),copy=node('button','复制厂家件号');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(p.manufacturer_part_number||p.sku);copy.textContent='已复制';}catch{copy.textContent='请选中件号复制';}};actions.append(copy);
    if(/^[a-f0-9-]{36}$/i.test(p.product_id||'')){const a=node('a','打开完整商品详情 ↗');a.href='/product.html?id='+encodeURIComponent(p.product_id)+'&lang='+UI.lang;a.target='_blank';a.rel='noopener';actions.append(a);}box.append(actions);
    box.append(node('p','厂家目录适用范围不等于实车或 VIN 核验。请逐行核对发动机、生产月份、装备、安装位置及限制；未列出的车型仅表示尚未确认。','note'));
    box.append(facts([['SKU',p.sku],['厂家件号 / 原厂订货号',p.manufacturer_part_number],['配件品牌',p.brand],['品类',p.category],['身份类型',p.part_class],['安装位置',p.position],['询价单位',p.inquiry_unit],['厂家包装数量',p.pack_qty],['数量口径',p.quantity_basis],['企业售价',p.price==null?'未知，需员工报价':p.price+' CNY（资料报价，需确认）'],['企业库存',p.stock==null?'未知，需员工确认':p.stock+'（资料数量，非供货承诺）']]));
    box.append(node('h3','技术规格'));const specifications=p.technical_attributes||{};box.append(Object.keys(specifications).length?facts(Object.entries(specifications)):node('p',p.specs||'尚未取得'));
    box.append(node('h3','主档 OE 对照'));box.append(node('p',(p.oe_numbers||[]).join(' · ')||'无已记录的 OE 对照；原厂件请使用自身完整订货号。'));
    const rows=p.fitments||[];box.append(node('h3','厂家应用与限制 · '+rows.length+' 条'));
    if(rows.length){
      const wrap=node('div',undefined,'parts-table-wrap'),table=node('table'),head=node('tr');['车型 / 市场','发动机','生产月份 / 年份','位置 / 限制'].forEach(t=>head.append(node('th',t)));const thead=node('thead');thead.append(head);table.append(thead);const body=node('tbody');
      for(const r of rows){const v=r.vehicle||{},tr=node('tr');const range=(r.production_from||r.year_from||v.year_from||'起始未知')+' — '+(r.production_to||r.year_to||v.year_to||'原目录未给结束');const restriction=[r.position,r.qualifiers,r.selection_evidence,r.requires_restriction_review?'存在待核条件':''].filter(Boolean).map(text).join('\n');
        [[v.make,v.series||v.generation,v.model,v.region||v.market].filter(Boolean).join(' · '),v.engine||v.engine_code,range,restriction].forEach(t=>tr.append(node('td',text(t))));body.append(tr);
      }table.append(body);wrap.append(table);box.append(wrap);
    }else box.append(node('p','无车型行；请按商品本身的选型方式及来源核对，不能据此承诺通用。'));
    box.append(node('h3','资料来源'));box.append(facts([['主档版本 / 定位',p.fitment_source],['核验日期',p.data_verified_at],['采集范围',p.application_coverage],['同步更新时间',p.updated_at]]));
    const sources=node('ul');for(const s of p.source_records||[]){const li=node('li'),label=[s.provider,s.title,s.locator,s.page].filter(Boolean).join(' · ')||s.url||'原始资料';if(/^https?:\/\//i.test(s.url||'')){const a=node('a',label);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}else li.textContent=label;sources.append(li);}box.append(sources);
  }
  async function select(sku){try{showProduct(await api('/api/products/'+encodeURIComponent(sku)));}catch(e){$('partsDetail').textContent=e.message;}}
  async function load(){
    const turn=++request;$('partsStatus').textContent='正在读取…';
    try{const d=await api('/api/products?'+new URLSearchParams({q:query,category,page:String(page)}));if(turn!==request)return;page=d.page;pages=d.pages;$('partsStatus').textContent='共 '+d.total.toLocaleString('zh-CN')+' 件已同步配件';$('partsStatus').className='';
      if(first){for(const c of d.categories){const option=node('option',c);option.value=c;$('partsCategory').append(option);}first=false;}
      const results=$('partsResults');results.replaceChildren();for(const p of d.items){const button=node('button',undefined,'parts-result');button.type='button';button.dataset.sku=p.sku;button.classList.toggle('active',p.sku===active);button.append(node('strong',p.name),node('small',[p.brand,p.manufacturer_part_number||p.sku].filter(Boolean).join(' · ')));button.onclick=()=>select(p.sku);results.append(button);}
      if(!d.items.length)results.append(node('p','没有匹配结果。若库尚未同步，请由管理员执行“同步已发布目录”。','note'));
      $('partsPage').textContent=page+' / '+pages;$('partsPrevious').disabled=page<=1;$('partsNext').disabled=page>=pages;
    }catch(e){if(turn!==request)return;$('partsStatus').textContent=e.message;$('partsStatus').className='parts-error';}
  }
  $('partsSearch').onsubmit=e=>{e.preventDefault();query=$('partsQuery').value.trim();page=1;load();};$('partsCategory').onchange=e=>{category=e.target.value;page=1;load();};$('partsPrevious').onclick=()=>{page--;load();};$('partsNext').onclick=()=>{page++;load();};
  $('partsSync').onclick=async()=>{const button=$('partsSync');button.disabled=true;$('partsSyncStatus').textContent='正在核对并同步完整目录，请稍候…';try{const d=await api('/api/erp-sync',{});$('partsSyncStatus').textContent=`新增 ${d.created} · 更新 ${d.updated} · 未变 ${d.unchanged} · 保留人工备注 ${d.preserved}`;first=true;$('partsCategory').replaceChildren(node('option','全部品类'));$('partsCategory').firstChild.value='';page=1;category='';await load();}catch(e){$('partsSyncStatus').textContent=e.message+'；可到管理工作台查看同步记录。';}finally{button.disabled=false;}};
  (async()=>{try{const auth=await api('/api/auth/bootstrap');if(!auth.user){location.href=UI.url('login');return;}csrf=auth.csrf_token;$('partsStaff').textContent=auth.user.username;const admin=auth.user.role==='admin';$('partsAdmin').hidden=!admin;$('partsSyncPanel').hidden=!admin;await load();}catch(e){$('partsStatus').textContent=e.message;}})();
})();
