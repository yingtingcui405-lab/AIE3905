(() => {
'use strict';
const API = '/api/catalog';
const G=window.GD,{$,$$,t,esc,loc,title,price,stock,value,specLabel}=G;
const detail=!!$('#product-detail'),vehicleKeys=['make','model','year','engine'];
let pendingCatalogAction=null;
const initialParams=new URLSearchParams(location.search);
const requestedAction=initialParams.get('gd_action');
const requestedProductId=initialParams.get('product_id')||'';
const requestedQuantity=initialParams.get('gd_quantity')||'';
if(['favorite','rfq','cart','compare'].includes(requestedAction)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedProductId)){
 pendingCatalogAction={action:requestedAction,productId:requestedProductId,quantity:requestedQuantity};
}
if(initialParams.has('gd_action')){
 initialParams.delete('gd_action');initialParams.delete('product_id');initialParams.delete('gd_quantity');
 const cleanQuery=initialParams.toString();
 history.replaceState(null,'',location.pathname+(cleanQuery?'?'+cleanQuery:'')+location.hash);
}
let state=new URLSearchParams(location.search),optionData={},vehicles=null,data=null,current=null,lastError=null,request=0;
const products=new Map();
function supportURL(productId){
 const url=new URL('/support',location.origin);
 url.searchParams.set('lang',G.lang);
 if(productId)url.searchParams.set('product_id',productId);
 return url.href;
}
if(!detail){
 const link=document.createElement('a');
 link.className='catalog-support-float';
 link.target='_blank';
 link.rel='noopener';
 function updateSupportLink(){
  link.href=supportURL();
  link.textContent=t('onlineSupport');
 }
 updateSupportLink();
 document.body.append(link);
 window.addEventListener('gd:language',updateSupportLink);
}
const M=window.GDCatalogMedia;
function bindImages(){M.bind(document,id=>products.get(id));}
const fit=p=>`<span class="fit-badge ${esc(p.fitment?.status||'unknown')}">${p.fitment?.approval_match?ml('油品规范匹配 · 黏度待确认','Допуск совпадает · уточните вязкость'):t(p.fitment?.status||'unknown')}</span>`;
const badge=p=>`<span class="stock-label ${esc(p.availability.stock_status)}">${esc(stock(p))}</span>`;
const productURL=p=>{const q=new URLSearchParams();vehicleKeys.forEach(k=>{if(state.get(k))q.set(k,state.get(k))});q.set('id',p.product_id);q.set('lang',G.lang);return 'product.html?'+q};
const specs=(p,n=3)=>Object.entries(p.specifications||{}).slice(0,n).map(([k,v])=>`<span>${esc(specLabel(k))} <b>${esc(value(v))}</b></span>`).join('');
function qtyHTML(p){
 return `<div class="quantity-control"><button type="button" data-step="-1" aria-label="${t('quantityDown')}">−</button><label class="quantity-field"><span class="sr-only">${t('quantity')}</span><input data-quantity type="number" min="1" step="1" max="100000" value="1" aria-label="${t('quantity')} ${esc(p.manufacturer_part_number)}"></label><button type="button" data-step="1" aria-label="${t('quantityUp')}">+</button></div>`;
}
function actions(p){
 return `<div class="purchase-actions">${qtyHTML(p)}<div class="purchase-button-group has-cart"><button type="button" class="quote-button" data-add="cart" data-id="${p.product_id}">${t('addCart')}</button><button type="button" class="quote-button" data-add="rfq" data-id="${p.product_id}">${t('addRFQ')}</button></div></div>`;
}
function quantityRows(p){
 const basis=p.quantity_basis||{},unknown=ml('尚未取得','Нет данных');
 const fields=[[ml('询价单位（系统设置）','Единица запроса (настройка системы)'),loc(p.inquiry_unit)]];
 if(basis.net_volume_l!=null)fields.push([ml('单容器净容量','Объём одной упаковки'),basis.net_volume_l+' L']);
 if(basis.packing_unit?.value!=null)fields.push([ml('厂家包装单位（原字段 packing_unit）','Упаковочная единица производителя (packing_unit)'),basis.packing_unit.value]);
 if(basis.qnty_per_unit?.value!=null)fields.push([ml('厂家每单位数量（qnty_per_unit）','Количество в единице (qnty_per_unit)'),basis.qnty_per_unit.value]);
 fields.push([ml('厂家每盒数量','Количество в коробке'),basis.units_per_box??unknown],[ml('厂家每整箱数量','Количество в транспортном коробе'),basis.units_per_carton??unknown]);
 const regional=basis.manufacturer_market_package;
 if(regional?.confirmed_market_record)fields.push([ml('美国厂家单包装数量','Количество в упаковке производителя США'),regional.confirmed_market_record.value]);
 const marketNames={Argentina:ml('阿根廷','Аргентина'),Brazil:ml('巴西','Бразилия')};
 for(const [key,label] of [['manufacturer_minimum_order',ml('厂家地区最小订购量','Региональный минимум производителя')],['manufacturer_order_multiple',ml('厂家地区订购倍数','Региональная кратность производителя')]]){
  const record=basis[key];
  if(record?.value!=null)fields.push([label,[record.value,marketNames[record.market]||record.market].filter(x=>x!=null).join(' · ')]);
 }
 fields.push([ml('粤之星起订量／销售倍数','Минимум / кратность заказа у GD-STAR'),unknown]);
 if(basis.installation_quantity_status==='see_application_rows')fields.push([ml('目录安装用量','Количество при установке'),ml('见下方各应用记录','См. строки применяемости ниже')]);
 return fields.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
}
function specificationSource(p,key){
 const entry=p.spec_details?.[key]?.source;
 if(!entry?.url?.startsWith('https://'))return '';
 const grade=entry.provider||ml('原始资料','Источник');
 const label=entry.page?grade+' · '+ml('第 ','стр. ')+entry.page:grade;
 return `<small class="catalog-source-link"><a href="${esc(entry.url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></small>`;
}
function lifecycleRows(p){
 const lifecycleLabels={denso_eu_phaseout_announced:ml('DENSO 欧洲目录已宣布该件计划退市，供货须另行询问。','DENSO Europe объявила о планируемом снятии артикула с поставки. Наличие уточняется.'),denso_eu_no_longer_deliverable:ml('DENSO 欧洲目录注明厂家已停止供货。','DENSO Europe указывает, что производитель больше не поставляет артикул.')};
 const manufacturerNotice=lifecycleLabels[p.lifecycle_status]?'<p>'+esc(lifecycleLabels[p.lifecycle_status])+'</p>':'';
 const uk=p.lifecycle_status==='superseded_in_uk_catalogue'?'<p>'+ml('英国厂家目录已列出替代件。旧件当前供货情况须询问。','В каталоге Великобритании указан преемник. Наличие прежнего артикула уточняется.')+'</p>':'';
 const items=p.lifecycle_relations||[];
 if(!items.length)return manufacturerNotice+uk;
 const types={replaces:ml('此件接替','Эта деталь заменила'),replaced_by:ml('厂家后续件号','Номер преемника'),supersedes:ml('此件接替','Эта деталь заменила'),superseded_by:ml('厂家后续件号','Номер преемника')};
 return `${manufacturerNotice}${uk}<h3>${ml('厂家件号变更','Изменения артикулов производителя')}</h3><ul>${items.map(r=>`<li>${esc(types[r.relation_type]||r.relation_type||'')} ${esc(r.target_brand||r.brand||'')} ${esc(r.target_mpn||r.mpn||'')}</li>`).join('')}</ul>`;
}
function regionalNumbers(p){
 const forms=p.regional_article_forms||[];
 if(new Set(forms.map(r=>r.mpn)).size<2)return '';
 const markets={ZA:ml('南非','ЮАР'),UK:ml('英国','Великобритания'),GB:ml('英国','Великобритания')};
 return '<h3>'+ml('厂家各市场件号与货号','Региональные артикулы и складские коды производителя')+'</h3><ul>'+forms.map(r=>'<li>'+esc(markets[r.market]||r.market)+' · '+esc(r.mpn)+' · '+esc(r.stock)+'</li>').join('')+'</ul>';
}
function variantRows(p){
 const variants=p.catalogue_variants||[];
 const types={basic_version:ml('基础版','базовый вариант'),activated_carbon_version:ml('活性炭版','с активированным углём'),high_efficiency_carbon_version:ml('高效活性炭版','высокоэффективный с активированным углём')};
 if(!variants.length)return '';
 return '<h3>'+ml('厂家列出的产品版本','Варианты по каталогу производителя')+'</h3><ul>'+variants.map(r=>'<li>'+esc(types[r.variant_type]||r.variant_type)+' · '+esc(r.brand)+' '+esc(r.mpn)+'</li>').join('')+'</ul>';
}
function numberHeading(p){return p.part_class==='Genuine OE Part'?ml('原厂订货号','Оригинальный номер'):t('mpn')}
function oeText(p){return p.part_class==='Genuine OE Part'?ml('使用原厂订货号','См. оригинальный номер'):ml('OE 对照待核实','Сопоставление OE не подтверждено')}
function compareButton(p){return `<button type="button" class="compare-toggle" data-compare="${p.product_id}" aria-pressed="${G.read('compare').includes(p.product_id)}">${t('compare')}</button>`}
function favoriteButton(p){return `<button type="button" class="favorite-toggle" data-favorite="${p.product_id}">${t('favorite')}</button>`}
function promptSignIn(action,productId,quantity){
 const account=new URL('/customer',location.origin);
 account.searchParams.set('intent',action);
 account.searchParams.set('product_id',productId);
 account.searchParams.set('return',location.pathname+location.search+location.hash);
 if(quantity)account.searchParams.set('quantity',quantity);
 location.assign(account.href);
}
function actionFailureMessage(error){
 return error?.message&&/^[A-Z_]+$/.test(error.message)?t(error.message):t('actionFailed');
}
async function runCustomerAction(action,productId,button,requestedQuantity=''){
 const productForQuantity=products.get(productId)||(current?.product_id===productId?current:null);
 const rule=productForQuantity?.inquiry_only?{minimum_order_quantity:1,order_multiple:1}:productForQuantity?.order_rules||{},step=rule.order_multiple||1;
 const minimum=Math.ceil((rule.minimum_order_quantity||1)/step)*step;
 const selectedQuantity=requestedQuantity||button?.closest('[data-product]')?.querySelector('[data-quantity]')?.value||minimum;
 const response=await fetch('/api/session',{headers:{Accept:'application/json'},credentials:'same-origin'});
 const session=await response.json();
 if(!response.ok)throw new Error(session.error||`HTTP ${response.status}`);
 if(!session.authenticated||session.accountType!=='customer'){promptSignIn(action,productId,['rfq','cart'].includes(action)?String(selectedQuantity):'');return;}
 if(action==='favorite'){
  const saved=await fetch('/api/favorites',{
   method:'POST',credentials:'same-origin',
   headers:{Accept:'application/json','Content-Type':'application/json','X-CSRF-Token':session.csrfToken||''},
   body:JSON.stringify({productId})
  });
  const result=await saved.json();
  if(!saved.ok)throw new Error(result.error||`HTTP ${saved.status}`);
  G.toast(t('favoriteAdded'));
  return;
 }
 if(action==='compare'){
  let ids=G.read('compare');
  if(ids.includes(productId))ids=ids.filter(id=>id!==productId);
  else{if(ids.length>=4){G.toast(t('compareLimit'));return;}ids.push(productId);}
  G.write('compare',ids);
  $$('[data-compare]').forEach(item=>item.setAttribute('aria-pressed',String(ids.includes(item.dataset.compare))));
  G.toast(t('compareAdded'));
  return;
 }
 let product=products.get(productId)||(current?.product_id===productId?current:null);
 if(!product){product=(await G.api('/products/'+encodeURIComponent(productId))).data;products.set(productId,product);}
 G.add(action,product,selectedQuantity);
 if(button&&button.dataset.add){button.classList.add('is-added');button.textContent=t(action==='rfq'?'rfqAdded':'cardAdded');}
}
function card(p,relation){
 products.set(p.product_id,p);
 return `<article class="catalog-card browse-card" data-product="${p.product_id}" data-category="${esc(p.category_id)}">${relation?`<div class="relation-label">${t(relation.relation_type)}</div>`:''}${M.card(p,productURL(p),!detail)}<div class="catalog-card-body"><div class="card-heading"><p class="catalog-brand">${esc(p.brand)}</p><span class="card-category">${esc(G.category(p.category_id))}</span></div><h2><a href="${productURL(p)}">${esc(title(p))}</a></h2><p class="part-number">${esc(p.manufacturer_part_number||p.sku)}</p>${vehicleKeys.some(k=>state.get(k))?fit(p):''}<div class="catalog-card-tools">${favoriteButton(p)}${compareButton(p)}</div><div class="catalog-card-bottom has-cart"><button type="button" class="quote-button" data-add="cart" data-id="${p.product_id}">${t('addCart')}</button><button type="button" class="quote-button" data-add="rfq" data-id="${p.product_id}">${t('addRFQ')}</button><a class="catalog-card-link" href="${productURL(p)}">${t('cardOpen')}</a></div></div></article>`;
}
function linkSearch(identifier){const p=new URLSearchParams();p.set('q',identifier);if(detail){location.href='products.html?'+p;return}state=p;push();renderControls();load()}
function options(selector,values,selected,label=x=>x,id=x=>x){const el=$(selector);if(!el)return;el.innerHTML=`<option value="">${t('all')}</option>`+values.map(v=>`<option value="${esc(id(v))}">${esc(label(v))}</option>`).join('');el.value=selected||''}
function renderControls(){
 if(!detail){$('#catalog-q').value=state.get('q')||'';options('#cat-brand',optionData.brands||[],state.get('brand'),x=>x.name+' ('+x.count+')',x=>x.id);options('#cat-category',optionData.categories||[],state.get('category'),x=>G.category(x.id)+' ('+x.count+')',x=>x.id);options('#cat-product-type',['gaskets','brake-pads','brake-disc','spark-plug','glow-plug','wheel-speed-sensor','oil-filter','ignition-coil','shock-absorber','cv-joint','water-pump','mirror','other'],state.get('product_type'),x=>t('type_'+x.replaceAll('-','_')));
 for(const k of ['price_min','price_max','stock_status','condition','position'])$('#cat-'+k.replaceAll('_','-')).value=state.get(k)||'';
 $('#cat-has-alternatives').checked=state.get('has_alternatives')==='true';$('#catalog-sort').value=state.get('sort')||'relevance';$('#catalog-page-size').value=state.get('page_size')||'24';
 $('#catalog-grid').classList.toggle('view-list',state.get('view')==='list');$$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String((state.get('view')||'grid')===b.dataset.view)));
 }
 if(vehicles)for(const [i,k] of vehicleKeys.entries()){const ready=i===0||!!state.get(vehicleKeys[i-1]);options('#cat-'+k,ready?vehicles[{make:'makes',model:'models',year:'years',engine:'engines'}[k]]:[],state.get(k));const select=$('#cat-'+k);if(select){select.disabled=!ready;if(!ready)select.options[0].textContent=t(['','chooseMake','chooseModel','chooseYear'][i]);}}
 const selected=vehicleKeys.map(k=>state.get(k)).filter(Boolean).join(' / ');const panel=$('#selected-vehicle');if(panel){panel.hidden=!selected;panel.innerHTML=`<div><span>${t('selectedVehicle')}</span><strong>${esc(selected||t('noSelection'))}</strong><small>${t('fitmentAuto')}</small></div><button type="button" data-clear-vehicle ${selected?'':'disabled'}>${t('clearVehicle')} ×</button>`;}
 const shortcuts=$('#brand-shortcuts');if(shortcuts){shortcuts.setAttribute('aria-label',t('browseBrands'));shortcuts.innerHTML=['Porsche','MANN-FILTER','BMW','Bosch','Brembo','Mercedes-Benz'].map(name=>(optionData.brands||[]).find(x=>x.name===name)).filter(Boolean).map(b=>`<button type="button" data-brand-shortcut="${esc(b.id)}" aria-pressed="${state.get('brand')===b.id}">${esc(b.name)}</button>`).join('');}
 window.GDCatalogBrowse?.controls(optionData.categories||[],state);
 const active=$('#active-filters');if(active)active.innerHTML=['q','brand','category','product_type','position','condition'].filter(k=>state.get(k)).map(k=>`<button type="button" data-remove-filter="${k}">${esc(k==='category'?G.category(state.get(k)):k==='brand'?(optionData.brands||[]).find(b=>b.id===state.get(k))?.name||state.get(k):state.get(k))}<span aria-hidden="true"> ×</span></button>`).join('');
 const recent=$('#recent-searches');if(recent){const rows=G.read('recent').slice(0,5);recent.innerHTML=rows.length?`<span>${t('recent')}</span>${rows.map(s=>`<button type="button" data-recent="${esc(s)}">${esc(s)}</button>`).join('')}<button type="button" data-clear-recent>${t('clearRecent')}</button>`:''}
}
function rememberViewed(productId){
 const ids=G.read('viewed-products').filter(id=>id!==productId);
 G.write('viewed-products',[productId,...ids].slice(0,8));
}
async function renderRecentlyViewed(){
 const section=$('#recently-viewed');
 if(!section)return;
 const grid=$('#recently-viewed-grid'),status=$('#recently-viewed-status');
 const ids=G.read('viewed-products').slice(0,8);
 section.hidden=!ids.length;
 if(!ids.length){grid.replaceChildren();return;}
 grid.setAttribute('aria-busy','true');
 const results=await Promise.all(ids.map(async id=>{
  let product=products.get(id);
  if(product)return product;
  try{product=(await G.api('/products/'+encodeURIComponent(id))).data;products.set(id,product);return product;}
  catch(error){console.error(`Unable to load recently viewed product ${id}.`,error);return null;}
 }));
 if(ids.join('|')!==G.read('viewed-products').slice(0,8).join('|'))return;
 const available=results.filter(Boolean);
 grid.innerHTML=available.map(product=>card(product)).join('');
 grid.setAttribute('aria-busy','false');
 bindImages();
 status.hidden=available.length===results.length;
 status.textContent=available.length===results.length?'':t('recentViewedUnavailable');
}
function renderRecentlyViewedSafely(){
 renderRecentlyViewed().catch(error=>{
  console.error('Unable to render recently viewed products.',error);
  const status=$('#recently-viewed-status');
  if(status){status.hidden=false;status.textContent=t('recentViewedUnavailable');}
  $('#recently-viewed-grid')?.setAttribute('aria-busy','false');
 });
}
function vehicleParams(){const p=new URLSearchParams();vehicleKeys.forEach(k=>{if(state.get(k))p.set(k,state.get(k))});return p}
function query(){const q=new URLSearchParams(state);q.delete('view');q.delete('id');q.delete('lang');q.set('compact','1');if(!q.has('sort'))q.set('sort','relevance');if(!q.has('page_size'))q.set('page_size','24');return q}
function push(){history.pushState(null,'',location.pathname+'?'+state.toString())}
async function vehicleOptions(){const params=vehicleParams();params.set('options_only','1');vehicles=(await G.api('/vehicles',params)).data;renderControls()}
function bindVehicles(){vehicleKeys.forEach((k,i)=>$('#cat-'+k)?.addEventListener('change',async e=>{e.target.value?state.set(k,e.target.value):state.delete(k);vehicleKeys.slice(i+1).forEach(next=>state.delete(next));state.delete('page');state.delete('fitment_status');push();try{await vehicleOptions();load()}catch(error){showError(error)}}))}
function showError(error){lastError=error;current=null;data=null;const found=error.status===404;$('#catalog-notice').innerHTML=`<div class="catalog-message"><strong>${t(found?'notFound':'unavailable')}</strong><p>${t(found?'notFoundHelp':'unavailableHelp')}</p><button type="button" data-retry>${t('retry')}</button></div>`;if(detail)$('#product-detail').innerHTML='';else{$('#catalog-grid').innerHTML='';$('#catalog-count').textContent='—';$('#catalog-pagination').innerHTML=''} }
function renderList(){if(!data)return;document.title='GD-STAR — '+t('catalog');renderControls();const {items,pagination}=data.data;$('#catalog-count').textContent=pagination.total+' '+t('found');$('#catalog-grid').innerHTML=items.map(p=>card(p)).join('');$('#catalog-grid').setAttribute('aria-busy','false');$('#catalog-grid').classList.toggle('view-list',state.get('view')==='list');$('#catalog-notice').innerHTML=items.length?'':`<div class="catalog-message"><strong>${t('empty')}</strong><p>${t('emptyHelp')}</p></div>`;$('#catalog-pagination').innerHTML=pagination.pages?`<button type="button" data-page="${pagination.page-1}" ${pagination.page===1?'disabled':''}>${t('prev')}</button><form class="page-jump" data-page-jump><label><span class="sr-only">${t('page')}</span><input type="number" name="page" min="1" max="${pagination.pages}" value="${pagination.page}" required aria-label="${t('page')}"></label><span>/ ${pagination.pages}</span><button type="submit">${t('go')}</button></form><button type="button" data-page="${pagination.page+1}" ${pagination.page>=pagination.pages?'disabled':''}>${t('next')}</button>`:'';$('#catalog-updated').textContent=t('updated')+' '+new Date(data.meta.data_updated_at).toLocaleString(G.lang==='zh'?'zh-CN':G.lang==='en'?'en-GB':'ru-RU');bindImages();window.GDCatalogBrowse?.render(items);renderRecentlyViewedSafely();}
const ml=(zh,ru,en)=>G.lang==='zh'?zh:G.lang==='en'?(en||window.GDCatalogLanguages.inline[zh]||''):ru;
function productionPeriod(f){
 const start=f.production_from||f.year_from,end=f.production_to||f.year_to;
 const missing=ml('未列明','не указано');
 const range=start&&end&&start===end?esc(start):esc(start||missing)+'–'+esc(end||missing);
 return f.year_precision==='model_year'?range+' '+ml('车型年款','модельный год'):range;
}
function engineDescription(v,p){
 const specs=[];
 if(v.power_kw!=null||v.power_kw_raw)specs.push((v.power_kw??v.power_kw_raw)+' kW');
 if(v.power_hp!=null)specs.push(v.power_hp+' '+ml('马力','л. с.'));
 if(v.displacement_cc!=null)specs.push(v.displacement_cc+' cm³');
 else if((v.displacement_liters??v.displacement_l)!=null)specs.push((v.displacement_liters??v.displacement_l)+' L');
 if(v.cylinders!=null)specs.push(v.cylinders+' '+ml('缸','цил.'));
 const empty=p.field_status?.engine_selection==='body_or_equipment_in_selected_source'?ml('原表按车身或装备选型','В каталоге подбор по кузову или оснащению'):ml('原表未列发动机代码','Код двигателя в строке не указан');
 return esc(v.engine||empty)+(specs.length?`<small>${specs.map(esc).join(' · ')}</small>`:'');
}
function applicationLabel(f){
 if(f.fitment_basis==='manufacturer_approval')return ml('原厂手册油品规范匹配 · 须按使用温度确认黏度','Допуск соответствует руководству · вязкость выбирается по температуре');
 if(f.selection_evidence==='catalogue_listed_conditions_pending' && f.year_from && !f.year_to)return ml('目录列明，截止年款未给出，须确认生产日期及配置','Указано в каталоге, конечный год не приведён. Уточните дату выпуска и комплектацию');
 if(f.selection_evidence==='catalogue_listed_conditions_pending' && !f.year_from && !f.year_to)return ml('目录列明，未给生产年款，须核对车型配置','Указано в каталоге без дат выпуска. Сверьте исполнение автомобиля');
 if(f.requires_restriction_review)return ml('目录列明，须核对配置','По каталогу, проверьте комплектацию');
 if(f.selection_evidence==='catalogue_listed_conditions_pending')return ml('目录列明，选型条件待核','Указано в каталоге, условия требуют уточнения');
 return t(f.fitment_status);
}

function renderDetail(){
 if(!current)return;
 const p=current,refs=p.oe_references||[],attrs=p.technical_attributes||p.specifications||{},fits=p.fitments||[];
 products.set(p.product_id,p);document.title=title(p)+' — GD-STAR';$('#catalog-notice').innerHTML='';
 const priority=['filter_design','outer_diameter_mm','diameter_mm','height_mm','thickness_mm','length_mm','width_mm','thread_size','thread_diameter_mm','voltage_v','viscosity','colour','color','side','material'];
 const summaryAttrs=Object.entries(attrs).sort(([a],[b])=>{const rank=k=>priority.includes(k)?priority.indexOf(k):100;return rank(a)-rank(b);}).slice(0,4);
 const kind=t(p.part_class==='Genuine OE Part'?'genuine':'aftermarket');
 const specRows=Object.entries(attrs).filter(([,v])=>v!==null&&v!=='').map(([k,v])=>`<tr><th scope="row">${esc(specLabel(k))}</th><td>${esc(value(v))}${specificationSource(p,k)}</td></tr>`).join('');
 const fitRows=fits.map(f=>`<tr><td><strong>${esc(f.vehicle.make)} ${esc(f.vehicle.model)}</strong><small>${[f.vehicle.generation,f.vehicle.production_code,f.vehicle.type_code,f.vehicle.region].filter(Boolean).map(esc).join(' · ')}</small></td><td>${productionPeriod(f)}</td><td>${engineDescription(f.vehicle,p)}</td><td>${esc(value(f.position))}${f.installation_quantity?.value!=null?'<small>'+ml('本应用安装用量 ','Количество при установке: ')+esc(f.installation_quantity.value)+'</small>':''}</td><td><span class="application-status">${applicationLabel(f)}</span><small>${esc(G.lang==='en'?f.qualifiers:loc(f.restriction_labels)||G.qualifier(f.qualifiers))}</small></td></tr>`).join('');
 const source=p.provenance||{},sourceUrl=/^https:\/\//.test(source.source_url||'')?source.source_url:'';
 const coverage=p.application_coverage;
 const coverageText=coverage?(G.lang==='en'?(coverage.scope||'')+' '+(coverage.included_rows!=null?coverage.included_rows+' source rows included. ':'')+'Unlisted vehicles remain unconfirmed.':loc(coverage)):'';
 $('#product-detail').innerHTML=`
 <div class="product-overview">
   ${M.gallery(p)}
   <div class="product-description" data-product="${p.product_id}">
     <div class="product-identity"><p class="catalog-brand">${esc(p.brand)}</p><span class="part-class">${kind}</span></div>
     <h1>${esc(title(p))}</h1>
     <div class="detail-number"><div><span>${numberHeading(p)}</span><strong>${esc(p.manufacturer_part_number||p.sku)}</strong></div><button type="button" class="copy-number" data-copy="${esc(p.manufacturer_part_number||p.sku)}">${t('copy')}</button></div>
     <dl class="overview-specs">${summaryAttrs.map(([k,v])=>`<div><dt>${esc(specLabel(k))}</dt><dd>${esc(value(v))}</dd></div>`).join('')}<div><dt>${t('inquiryUnit')}</dt><dd>${esc(loc(p.inquiry_unit)||t('pending'))}</dd></div></dl>
     <aside class="product-buy-box">
       <p class="catalog-price">${price(p)}</p><p class="business-note">${t('businessNote')}</p>
       ${actions(p)}
       <a class="detail-support-link" href="${esc(supportURL(p.product_id))}" target="_blank" rel="noopener">${t('askAboutPart')}</a>
       <div class="buy-secondary">${favoriteButton(p)}${compareButton(p)}</div>
       <p class="catalog-hint">${t('noReservation')}</p>
     </aside>
     <a class="fitment-shortcut" href="#fitment-section"><span>${t('checkVehicle')}</span><small>${t('noFitmentGuarantee')}</small></a>
   </div>
 </div>
 <nav class="detail-sections" aria-label="${t('details')}"><a href="#spec-section">${t('allSpecifications')}</a><a href="#fitment-section">${t('fitments')}</a><a href="#number-section">${t('numberReferences')}</a><a href="#quantity-section">${t('quantityDetails')}</a><a href="#official-source">${t('sources')}</a></nav>
 <section class="product-section" id="spec-section"><div class="section-heading"><span>01</span><h2>${t('allSpecifications')}</h2></div><table class="product-specs"><tbody><tr><th scope="row">${t('brand')}</th><td>${esc(p.brand)}</td></tr><tr><th scope="row">${t('category')}</th><td>${esc(G.category(p.category_id))}</td></tr><tr><th scope="row">${numberHeading(p)}</th><td>${esc(p.manufacturer_part_number)}</td></tr>${p.gtin?`<tr><th scope="row">GTIN / EAN</th><td>${esc(p.gtin)}</td></tr>`:''}${specRows}</tbody></table></section>
 <section class="product-section detail-vehicle" id="fitment-section"><div class="section-heading"><span>02</span><h2>${t('fitments')}</h2></div><p class="section-intro">${t('fitmentHelp')}</p>
 <form id="detail-vehicle-form" class="vehicle-row">${vehicleKeys.map(k=>`<label><span>${t(k)}</span><select id="cat-${k}"></select></label>`).join('')}<button type="button" data-clear-vehicle>${t('clearVehicle')}</button></form>
 ${vehicleKeys.some(k=>state.get(k))?`<div class="detail-fit-result">${fit(p)}${(p.fitment?.qualifiers||[]).map(q=>`<p>${esc(G.qualifier(q))}</p>`).join('')}</div>`:''}
 ${fits.length?`<div class="fitment-table-wrap" tabindex="0" role="region" aria-label="${t('fitments')}"><table class="fitment-table"><thead><tr>${['model','production','engine','position','limits'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${fitRows}</tbody></table></div>`:`<p>${t('noFitments')}</p>`}
 ${coverageText?`<details class="information-fold"><summary>${t('applicationScope')}</summary><p data-coverage>${esc(coverageText)}</p></details>`:''}
 ${(p.manufacturer_applications||[]).length?`<details class="information-fold source-original"><summary>${t('sourceOriginal')} · ${p.manufacturer_applications.length}</summary><p>${t('vinNote')}</p><ul>${p.manufacturer_applications.map(a=>`<li>${esc(Object.entries(a).map(([k,v])=>`${k}: ${typeof v==='object'?JSON.stringify(v):v}`).join(' · '))}</li>`).join('')}</ul></details>`:''}
 </section>
 <section class="product-section" id="number-section"><div class="section-heading"><span>03</span><h2>${t('numberReferences')}</h2></div><p class="section-intro">${t('oeNote')}</p><div class="reference-grid"><div><h3>${numberHeading(p)}</h3><div class="copy-line"><strong>${esc(p.manufacturer_part_number)}</strong><button type="button" data-copy="${esc(p.manufacturer_part_number)}">${t('copy')}</button></div>${regionalNumbers(p)}</div><div><h3>${t('oeReferences')}</h3><div class="oe-chips">${refs.map(r=>`<div><button type="button" data-catalog-oe="${esc(r.oe_number)}">${esc(r.oe_number)}<small>${esc(r.vehicle_manufacturer||'')}</small></button>${r.restriction_labels?`<small>${esc(G.lang==='en'?r.restriction||'':loc(r.restriction_labels))}</small>`:''}</div>`).join('')||`<p>${oeText(p)}</p>`}</div></div></div>
 ${(p.cross_references||[]).length?`<details class="information-fold"><summary>${t('crossReferences')}</summary><p>${p.cross_references.map(r=>esc([r.brand||r.vehicle_manufacturer,r.number||r.oe_number].filter(Boolean).join(' '))).join(' · ')}</p></details>`:''}</section>
 <section class="product-section" id="quantity-section"><div class="section-heading"><span>04</span><h2>${t('quantityDetails')}</h2></div><p class="section-intro">${t('unitNote')}</p><details class="information-fold"><summary>${t('packaging')}</summary><dl class="order-specs">${quantityRows(p)}</dl></details></section>
 ${M.technical(p)}
 ${(p.alternatives||[]).length||p.catalogue_variants?.length||p.lifecycle_relations?.length||p.lifecycle_status?.startsWith('denso_')||p.lifecycle_status==='superseded_in_uk_catalogue'?`<section class="product-section" id="alternative-section"><h2>${t('alternatives')}</h2>${lifecycleRows(p)}${variantRows(p)}<p>${t('relationRule')}</p><div class="catalog-grid">${(p.alternatives||[]).map(r=>card(r.product,r)).join('')}</div></section>`:''}
 <section class="product-section" id="official-source"><div class="section-heading"><span>05</span><h2>${t('sources')}</h2></div><div class="source-summary"><div><span>${t('verifiedOn')}</span><strong>${esc((p.data_verified_at||'').slice(0,10)||t('pending'))}</strong></div><div><span>${t('sourceStatus')}</span><strong>${p.quality_status==='admitted_category_required_fields_v1'?t('categoryRequired'):t('recorded')}</strong></div>${sourceUrl?`<a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer">${t('sourceLink')}</a>`:''}</div><p class="section-intro">${t('vinNote')}</p><details class="information-fold source-original"><summary>${t('sourceLimit')}</summary><p>${esc(source.source_version||t('noSource'))}</p><p>${t('businessNote')}</p><p>${ml('资料来自厂家目录，商品资料的商业复用范围尚待确认。','Данные взяты из каталогов; права на коммерческое использование данных ещё уточняются.','Data comes from manufacturer catalogues. Commercial reuse permissions for product data remain unconfirmed.')}</p><p>SKU: ${esc(p.sku)}</p></details></section>`;
 renderControls();bindVehicles();bindImages();$('#product-detail').setAttribute('aria-busy','false');
}
const signature=v=>JSON.stringify(v,(k,x)=>k==='updated_at'?undefined:x);
async function load(background=false){const began=performance.now();const seq=++request;if(!background){$('#catalog-notice').innerHTML='';if(!detail){$('#catalog-count').textContent=t('loading');$('#catalog-grid').setAttribute('aria-busy','true')}}try{if(detail){const id=state.get('id');if(!id)throw Object.assign(Error(),{status:404});const result=await G.api('/products/'+encodeURIComponent(id),vehicleParams());if(seq!==request)return;const changed=signature(current)!==signature(result.data);current=result.data;rememberViewed(current.product_id);lastError=null;if(changed||!background)renderDetail()}else{const result=await G.api('/products',query());if(seq!==request)return;const changed=signature(data?.data)!==signature(result.data);data=result;lastError=null;if(changed||!background||!$('.catalog-card'))renderList()}if(!background){const nav=performance.getEntriesByType('navigation')[0];console.info('GD_METRIC '+JSON.stringify({page:detail?'detail':'list',api_and_render_ms:Math.round(performance.now()-began),document_to_products_ms:Math.round(performance.now()),dom_content_loaded_ms:Math.round(nav?.domContentLoadedEventEnd||0),fcp_ms:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),resource_transfer_bytes:performance.getEntriesByType('resource').reduce((a,x)=>a+x.transferSize,0)}))}}catch(error){if(seq===request)showError(error)}}
document.addEventListener('submit',async e=>{if(!e.target.matches('[data-page-jump]'))return;e.preventDefault();const input=e.target.elements.page;if(!input.reportValidity())return;state.set('page',input.value);push();await load();$('#catalog-count')?.scrollIntoView({behavior:'smooth',block:'start'});});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.step){const input=b.closest('.quantity-control').querySelector('[data-quantity]');const currentValue=Number(input.value)||Number(input.min)||1;input.value=Math.max(Number(input.min)||1,Math.min(Number(input.max)||100000,currentValue+Number(b.dataset.step)));input.dispatchEvent(new Event('change',{bubbles:true}));return;}
 if(b.dataset.categoryShortcut){state.get('category')===b.dataset.categoryShortcut?state.delete('category'):state.set('category',b.dataset.categoryShortcut);state.delete('page');push();renderControls();await load();$('#catalog-count')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});return;}
 if(b.dataset.brandShortcut){state.set('brand',b.dataset.brandShortcut);state.delete('page');push();renderControls();load();return;}
 if(b.dataset.removeFilter){state.delete(b.dataset.removeFilter);state.delete('page');push();renderControls();load();return;}
 if(b.hasAttribute('data-retry')){load();return}
 if(b.hasAttribute('data-clear-vehicle')){vehicleKeys.forEach(k=>state.delete(k));state.delete('page');push();await vehicleOptions();load();return}
 if(b.hasAttribute('data-clear-recent')){G.write('recent',[]);renderControls();return}
 if(b.hasAttribute('data-clear-viewed')){G.write('viewed-products',[]);renderRecentlyViewed();return}
 if(b.dataset.recent){linkSearch(b.dataset.recent);return}
 if(b.dataset.catalogOe){linkSearch(b.dataset.catalogOe);return}
 if(b.dataset.page){state.set('page',b.dataset.page);push();await load();$('#catalog-count')?.scrollIntoView({behavior:'smooth',block:'start'});return}
 if(b.dataset.view){state.set('view',b.dataset.view);push();renderControls();return}
 if(b.dataset.compare){runCustomerAction('compare',b.dataset.compare,b).catch(error=>{console.error('Unable to compare this product.',error);G.toast(t('actionFailed'))});return}
 if(b.dataset.favorite){runCustomerAction('favorite',b.dataset.favorite,b).catch(error=>{console.error('Unable to save this favourite.',error);G.toast(t('actionFailed'))});return}
 if(b.dataset.add){runCustomerAction(b.dataset.add,b.dataset.id,b).catch(error=>{console.error(`Unable to add this product to ${b.dataset.add}.`,error);G.toast(actionFailureMessage(error))});return}
 if(b.dataset.copy){try{await navigator.clipboard.writeText(b.dataset.copy);G.toast(t('copied'))}catch(_){G.toast(t('copyFallback'))}return}
 if(b.hasAttribute('data-gallery-thumb')){M.select(current,b);return}
 if(b.hasAttribute('data-zoom')){let dlg=$('#product-zoom');if(!dlg){dlg=document.createElement('dialog');dlg.id='product-zoom';dlg.className='product-zoom';document.body.append(dlg)}if(M.zoom(current,dlg,$('#product-main-image')))dlg.showModal();return}
 if(b.hasAttribute('data-toggle-zoom')){const enlarged=$('.zoom-canvas').classList.toggle('is-enlarged');b.setAttribute('aria-pressed',String(enlarged));b.textContent=enlarged?ml('适应屏幕','По размеру экрана'):ml('放大细节','Увеличить детали');return}
 if(b.hasAttribute('data-close-zoom'))$('#product-zoom').close();
});
if(!detail){if(matchMedia('(max-width:750px)').matches)$('.catalog-filter-panel').open=false;$('#catalog-search').addEventListener('submit',e=>{e.preventDefault();const q=$('#catalog-q').value.trim();q?state.set('q',q):state.delete('q');state.delete('page');if(q)G.write('recent',[q,...G.read('recent').filter(x=>x!==q)].slice(0,5));push();renderControls();load()});$('#catalog-filters').addEventListener('submit',e=>{e.preventDefault();for(const key of ['category','brand','price_min','price_max','stock_status','condition','position','product_type']){const v=$('#cat-'+key.replaceAll('_','-')).value;v?state.set(key,v):state.delete(key)}$('#cat-has-alternatives').checked?state.set('has_alternatives','true'):state.delete('has_alternatives');state.delete('page');push();load()});$('#catalog-page-size').addEventListener('change',e=>{state.set('page_size',e.target.value);state.delete('page');push();load()});$('#catalog-sort').addEventListener('change',e=>{state.set('sort',e.target.value);state.delete('page');push();load()});$('#catalog-reset').addEventListener('click',()=>{state=new URLSearchParams();push();renderControls();vehicleOptions().catch(showError);load()});bindVehicles();}
window.addEventListener('gd:language',()=>{const searchDraft=$('#catalog-q')?.value;const quantities=new Map($$('[data-product]').map(el=>[el.dataset.product,el.querySelector('[data-quantity]')?.value]));G.translate();renderControls();if(lastError)showError(lastError);else if(detail)renderDetail();else renderList();if(searchDraft!=null&&$('#catalog-q'))$('#catalog-q').value=searchDraft;for(const el of $$('[data-product]')){const qty=quantities.get(el.dataset.product),input=el.querySelector('[data-quantity]');if(input&&qty!=null)input.value=qty;}});window.addEventListener('popstate',()=>{state=new URLSearchParams(location.search);renderControls();vehicleOptions().catch(showError);load()});
window.addEventListener('pageshow',()=>{if(!detail)renderRecentlyViewedSafely()});
const vehicleOptionsRequest=vehicleParams();vehicleOptionsRequest.set('options_only','1');
Promise.all([G.api('/categories'),G.api('/brands'),G.api('/vehicles',vehicleOptionsRequest)]).then(([a,b,c])=>{optionData={categories:a.data,brands:b.data};vehicles=c.data;renderControls()}).catch(showError);load().then(()=>{if(!pendingCatalogAction)return;const action=pendingCatalogAction;pendingCatalogAction=null;runCustomerAction(action.action,action.productId,null,action.quantity).catch(error=>{console.error('Unable to complete the product action after sign-in.',error);G.toast(actionFailureMessage(error))})});setInterval(()=>{if(document.visibilityState==='visible'&&!document.activeElement?.matches('input,select,textarea')&&!$('dialog[open]'))load(true)},60000);
})();
