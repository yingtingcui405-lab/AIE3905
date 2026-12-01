'use strict';
const byId=id=>document.getElementById(id);
let csrf='',me=null;
async function call(path,body){
 const res=await fetch('/api/auth/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await res.json();
 if(res.status===401&&path!=='login')location.href='/login';
 if(!res.ok)throw new Error(data.error||'请求失败');
 return data;
}
function notice(message){byId('notice').textContent=message;}
async function loadUsers(){
 const data=await call('users');byId('users').replaceChildren();
 for(const user of data.items){
  const row=document.createElement('div');row.className='account-row';
  const name=document.createElement('p');name.textContent=user.username+' · '+(user.role==='admin'?'管理员':'客服')+' · '+(user.active?'已启用':'已停用');row.append(name);
  const toggle=document.createElement('button');toggle.textContent=user.active?'停用账号':'启用账号';toggle.disabled=user.id===me.id;
  toggle.onclick=async()=>{try{await call('users/'+user.id,{active:!user.active});await loadUsers();notice('账号状态已更新，旧登录已失效。');}catch(e){notice(e.message);}};
  row.append(toggle);
  const form=document.createElement('form');const input=document.createElement('input');input.type='password';input.placeholder='设置新密码（至少 12 个字符）';input.setAttribute('aria-label','重置 '+user.username+' 的密码');input.minLength=12;input.maxLength=256;input.required=true;input.autocomplete='new-password';
  const button=document.createElement('button');button.textContent='重置密码';form.append(input,button);
  form.onsubmit=async e=>{e.preventDefault();button.disabled=true;try{await call('users/'+user.id,{password:input.value});input.value='';if(user.id===me.id){location.href='/login';return;}notice('密码已重置，该账号的旧登录已失效。');}catch(err){notice(err.message);}finally{button.disabled=false;}};
  row.append(form);byId('users').append(row);
 }
}
async function init(){
 const data=await call('bootstrap');csrf=data.csrf_token;me=data.user;
 if(document.body.dataset.page==='login'){
  byId('loginForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;
   try{const result=await call('login',{username:byId('username').value.trim(),password:byId('password').value});byId('password').value='';location.href=result.user.role==='admin'?'/':'/agent';}catch(err){notice(err.message);}finally{button.disabled=false;}
  };
 }else{
  if(!me){location.href='/login';return;}
  byId('logout').onclick=async()=>{try{await call('logout',{});location.href='/login';}catch(e){notice(e.message);}};
  byId('createForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{await call('users',{username:byId('username').value.trim(),password:byId('password').value,role:byId('role').value});e.target.reset();await loadUsers();notice('账号已创建。');}catch(err){notice(err.message);}finally{button.disabled=false;}};
  await loadUsers();
 }
}
init().catch(e=>notice(e.message));
