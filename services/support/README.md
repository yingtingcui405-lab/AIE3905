# GD-STAR 商品咨询与人工接待

顾客从统一门户的商品卡点击“咨询这件商品”进入同源 `/support`（默认 `http://localhost:8091/support`），也可独立开发时访问 `http://127.0.0.1:8765/customer` 输入厂家件号、SKU 或 OE 编号。客服后端默认监听 8765，由 8091 主站按白名单代理顾客页面、静态文件和客服 API。人工坐席日常使用统一入口 `http://localhost:8091/staff/support`；独立开发时可访问 `http://127.0.0.1:8765/agent`。旧的 `http://localhost:8091/agent` 会跳转到统一员工入口。

## 统一入口和数据通路

正常使用统一启动器，浏览器只打开 `http://localhost:8091`：

| 公开地址 | 功能 |
|---|---|
| `/support?lang=zh` | 顾客咨询；支持 `zh`、`en`、`ru` |
| `/support?product_id=<商品ID>&lang=ru` | 从当前商品进入咨询，保留真实商品上下文 |
| `/staff/support` | 人工接待：队列、接入、回复、结束咨询 |
| `/staff/support/login` | 客服员工登录 |
| `/staff/support/accounts` | 管理员创建、停用员工和重置密码 |
| `/staff/support/parts` | 管理员与人工坐席的配件检索；管理员可同步当前目录 |
| `/staff/support/knowledge` | 知识检索、模型引用预览；管理员可编辑 |
| `/staff/support/admin` | 历史管理员工作台、AI 连接设置；旧资料不参与网站商品目录 |

通路为：**原有 ERPNext → PIM → Catalog API（内部 8093）→ 客服只读取数 → 同源网关（8091）→ 顾客/员工页面**。人工对话只写客服自己的 SQLite，不把消息当作 ERP 业务单据。页面的商品详情始终返回同源 `/product.html?id=...`。

客服内部端口为 `8765`，不是顾客日常入口。同源网关转发 `/api/support/*`、`/api/support-auth/*`、`/api/support-admin/*`；后两者在内部对应 `/api/auth/*` 和历史 `/api/*`。保留角色检查、会话令牌、CSRF、Host/Origin 校验，不因部署同源而扩大员工权限。

## 启动与私有配置

先按照根目录 README 的统一启动步骤安装 `deployment/requirements.txt` 并启动服务。客服数据位于当前部署私有状态目录中的 `support/`，日志由统一启动器管理。请勿提交运行数据库、初始密码、会话令牌或密钥。

首次启动在客服数据目录生成 `initial-admin.txt`。由部署负责人本机读取初始账号，进入 `/staff/support/login` 登录，再在账号页给实际客服创建 `agent` 角色。订单员工的登录不会自动获得客服管理员权限。不要把初始密码发到公共聊天或提交到 Git。

| 环境变量 | 作用 |
|---|---|
| `CATALOG_BASE_URL` | 客服读取商品的内部根地址，默认 `http://127.0.0.1:8093` |
| `DEEPSEEK_API_KEY` | 仅客服后端读取的私有 AI 密钥，按当前部署实际状态判断 |

本机现已配置 DeepSeek 并通过官方连接测试，密钥只由服务端环境加载。客服配件库同步正式目录，知识库采用有来源的业务说明；没有导入示例商品。其他电脑首次部署不自带密钥或本机账户。人工接待与资料检索不依赖模型正常回复。

独立开发仍可运行：

```sh
python -m pip install -r services/support/requirements.txt
CATALOG_BASE_URL=http://127.0.0.1:8093 python services/support/service.py --port 8765 --data-dir /tmp/gdstar-support-dev
```

独立服务的旧路径 `/customer`、`/agent`、`/login`、`/accounts` 保留，前端会识别直连路径切换内部 API；统一导航与公司/商品链接需要完整网关才可使用。建议日常联调使用统一启动器。

| 环境变量 | 由谁读取 | 用途 |
|---|---|---|
| `CATALOG_BASE_URL` | 客服进程 | Catalog 根地址，默认 `http://127.0.0.1:8093` |
| `DEEPSEEK_API_KEY` | 客服进程 | 在线回复所用的本机密钥；未配置时仍可转人工 |
将环境变量设置在对应进程的启动环境中。运行数据、初始密码和密钥只保存在本机。商品资料来自只读 Catalog，供货和报价以业务人员确认为准。8091 的 `/support` 是统一顾客入口；8765 是服务端口，不需要顾客直接打开。

语言使用 URL `lang`，其次 `localStorage['yx-language']`。新咨询按语言和商品分别恢复，顾客原话与员工原话不自动改写。商品身份保留原始 MPN、包装/颜色后缀；规范化仅用于比较。中文、俄语、英语界面均保持商品原始件号。

已接入商品的全部 API 级 OE、应用、规格、数量、生命周期和来源关系被保存为咨询开始时的快照。模型上下文按当前问题对整行排序，最多 12 行/关系并标注 `shown / total / partial / source_row_indexes`，不会因只送一部分就宣称完整适配。未列车型仍是未确认；目录适配不等于 VIN 核验。商品价格与企业库存未知时仍保持未知。

## 验证

隔离自动回归：

```sh
python -m unittest discover -s services/support/tests -v
```

真实 Catalog 运行后：

```sh
python services/support/tools/verify_catalog_integration.py --report /tmp/support-integration.json
```

后一脚本核对完整主档件号提取、真实 MANN HU 816 x 的规格/OE/应用边界，以及中俄英实际 HTTP 顾客创建、未配 AI 转人工、员工接入回复、顾客读回、重复请求和重启持久化；绝不调用外部模型，临时数据执行完即删除。脚本输出还单独说明 Catalog 是否暴露关系级原始来源，不把数量一致等同于所有证据已公开。

最终仍须在 `8091` 的真实浏览器检查三语页面、手机布局、顾客与员工独立窗口、商品详情回链和全站导航。接口测试不会替代网页验收。

## 配件和知识维护

详见 [客服后台与本机运行](../../docs/客服后台与本机运行.md)。配件同步复用 `sync_erp_parts.py`，全量读完并核对身份后再事务写入；中断或来源失败不清空已有库。知识随包文件位于 `knowledge/gdstar.json`，`tools/import_knowledge.py` 只导入知识，不会开启示例数据。坐席编辑过的条目不会被重复导入静默覆盖。
