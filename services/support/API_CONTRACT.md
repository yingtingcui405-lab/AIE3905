# Local API contract
All JSON POST requests need Content-Type: application/json and X-CSRF-Token from GET /api/bootstrap. Errors HTTP 4xx/5xx {error,code,details?}; show as system status, never assistant messages.
GET /api/bootstrap -> {csrf_token,settings,session,sessions,product_count,pending_count}.
settings={configured:boolean,model:'deepseek-flash'|'deepseek-v4-pro',key_source:'saved'|'environment'|'none',endpoint:'https://api.deepseek.com/chat/completions'}.
POST /api/settings {api_key?:string,model:string,clear_key?:boolean} -> settings. Empty api_key preserves key. Never return key. POST /api/settings/test {} -> {ok:true,message} after real official API response (never persisted as conversation).
Product fields: sku,name,category,brand,oe_numbers (array of strings),vehicle_models (string),years (string),engine (string),fitment_status ('unverified'|'verified'),fitment_source (string),specs (string),position (string),pack_qty (positive integer),description (string),price (number|null),stock (integer|null),install_notes (string),is_example (boolean). Required sku,name,category; defaults for optional fields. verified requires oe_numbers, vehicle_models, years, engine, fitment_source. All example products unverified.
GET /api/products?q=&category=&page=1 -> {items,total,page,page_size:20,pages,categories}. Search name or SKU substring, category exact. GET /api/products/<encoded sku> -> product.
GET /api/import-template -> downloadable JSON {products:[...]}. POST /api/products/import body {products:[...]} -> {created,updated,total}; atomic full-file validation, no partial writes. errors details is string[] with row/field.
Session: {id,title,selected_sku:null|string,created_at,messages:[]}. Message: {id,role:'user'|'assistant',content,status:'done'|'failed'|'pending',error:null|string,created_at,request_id,context_skus:[],model?:string}. GET /api/sessions -> {items:[session summaries]}; GET /api/sessions/<id> -> session. POST /api/sessions {} -> new session and sets active; POST /api/sessions/<id>/activate {} -> session; POST /api/sessions/<id>/select {sku:null|string} -> session; GET /api/sessions/<id>/export -> downloadable Markdown.
POST /api/chat {session_id,content,request_id} -> {session}; POST /api/chat/retry {session_id,request_id} -> {session}. request_id=crypto.randomUUID() for new user message; reuse on retry. Errors may include {session}. No key produces failed user message, no assistant response. A successful duplicate request_id returns original without extra API call. Busy session returns 409. Failed turn may only be retried if latest user turn. Context: selected product plus explicit exact SKU/name text matches (max 3 products). At most 12 prior successful turns within budget; no semantic search or automatic fitment engine.
GET /api/issues -> {items:[{id,title,details,status:'open'|'closed',session_id:null|string,created_at,updated_at}]}. POST /api/issues {title,details,session_id?} -> issue. POST /api/issues/<id> {status:'open'|'closed'} -> issue.
Static files: static/index.html, static/app.js, static/styles.css. No inline JS or external dependencies/CDN. Use textContent for untrusted values. Frontend owns only these 3 files/assets.

## 员工认证（统一权限更新）

公开入口：`GET /api/auth/bootstrap` 返回当前员工（或 null）和 CSRF 令牌；`POST /api/auth/login` 接收 `username,password`，设置 HttpOnly/SameSite=Strict Cookie，返回用户及本登录的 `csrf_token`。

登录后：`POST /api/auth/logout` 撤销本次登录；`POST /api/auth/password` 接收 `old_password,password`，修改本人密码并撤销全部登录。

仅管理员：`GET /api/auth/users` 返回不含密码哈希的账号列表；`POST /api/auth/users` 接收 `username,password,role`（admin/agent）；`POST /api/auth/users/{id}` 接收 `active` 布尔值或新 `password`，并撤销目标账号的全部登录。

原 `/api/bootstrap`、设置、商品导入、会话/导出、聊天和待办接口统一要求管理员登录。`GET /api/products` 与 `GET /api/products/{sku}` 允许管理员和客服读取。`/api/support/agent...` 要求管理员或客服 Cookie 登录，旧 Bearer 接待口令不再接受。

顾客接口保持匿名创建会话和 Bearer 会话令牌访问，不能用自己的令牌读取其他咨询，也不能用员工 Cookie 绕过顾客令牌校验。员工需要使用人工接待接口访问顾客会话。

所有 POST 仍要求 JSON 和 `X-CSRF-Token`。有有效员工 Cookie 时必须使用该员工登录的 CSRF 令牌；无员工身份时使用公开 bootstrap 的匿名令牌。所有权限判断在后端执行。

## ASGI 服务层

商品咨询入口为 `/customer?product_id=<Catalog 商品 ID>`。顾客页按商品分别恢复会话。创建会话时，`POST /api/support/customer` 接受可选的 `product_id`。服务端通过 `CATALOG_BASE_URL`（默认 `http://127.0.0.1:8093`）读取 Catalog 商品详情，保存咨询开始时的资料快照。顾客与员工获取的会话均带 `product`，普通咨询和旧会话为 null。商品不存在或目录不可用时返回带商品 ID、错误说明的会话并进入人工队列，恢复目录后可新建咨询重查。

现有 HTTP 接口保持兼容，由 FastAPI + Uvicorn 提供。新增公开 `GET /healthz`，返回 `status: ok`、`service: autoparts-desk`、`runtime: fastapi-uvicorn`，不包含账号或业务数据。默认关闭 `/docs`、`/redoc` 和 `/openapi.json`。

POST 请求必须为 JSON，最大 32 MB；无 Content-Length 的分块请求也按实际读取大小限制。错误响应仍使用 `error` / `code` 格式。Host/Origin 保持本机限制，默认不信任代理转发头。部署入口为 `service.py`，只运行一个进程。

## 统一独立站整合（2026-12-02）

浏览器公开路径使用 `/support`、`/staff/support`、`/staff/support/login`、`/staff/support/accounts`、`/staff/support/admin` 和 `/staff/support/knowledge`。网关映射到上述原内部页面，不给顾客暴露 8765/8093。`/api/support-auth/*` 内部映射 `/api/auth/*`；`/api/support-admin/*` 内部映射旧 `/api/*`。静态资源为 `/assets/modules/support/` 白名单，包含所有客服页面资源。旧员工链接 `/agent`、`/login`、`/accounts`、`/knowledge` 会重定向到统一入口。直连开发保留旧入口与自动路径识别。

`GET /api/support/bootstrap` → `{csrf_token,ai_configured,languages:["zh","en","ru"]}`。如果顾客浏览器已有有效客服员工 Cookie，返回该员工 CSRF，避免同源模式下令牌冲突；顾客会话读取仍要求自己的 Bearer 令牌。

`POST /api/support/customer` 接受 `{product_id?: string, language?: "zh"|"en"|"ru"}`，返回 `{thread,token}`。线程保存语言（旧线程迁移为 zh）、实际 API 级完整商品上下文、系统通知与会话版本。顾客前端按语言和商品分别持久化会话访问令牌。未配置模型时 bootstrap 如实返回 `ai_configured:false`，欢迎提示说明缺口；目录件号查询可直接返回已取得的事实，其余问题进入人工队列，不能产生模拟模型回复。

内部 Catalog 默认根地址改为 `http://127.0.0.1:8093`。商品上下文保留全部 API 关系、来源、专业规格、询价数量和采集状态；`detail_url` 为相对 `/product.html?id=...`。给模型的上下文另外做问题相关整行选择，每种关系提供 `*_scope:{shown,total,source_row_indexes,partial,rule}`。这些范围字段不能视为适配确认；不得遗漏限制后作肯定适配承诺。

新创建实例默认 `seed=False`，不自动创建示例配件。既存管理员工作台的旧资料不删除，但只留在独立客服数据库中，既不写 ERP/PIM，也不参与正式网站搜索。
