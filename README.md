# GD-STAR · 统一网站运行与团队整合说明

这个项目把公司介绍、真实商品目录、独立图库、顾客询价、岗位审核和人工客服接到同一个本机网站。**统一入口是 `http://localhost:8091/`**。顾客不再分别打开 8092、8765；这两个端口仅供内部服务运行。

商品交付基线为 **5,350 个唯一 SKU**，沿用已有 SKU、网页 `product_id`、来源档案及图库。当前数量以实际 Catalog API 读回为准。企业尚未提供真实售价、采购成本、库存和供货能力，未知值继续保持未知；提交询价不代表成交、支付、库存锁定或实际发货。

**协作边界：ERP、商品主档、PIM、独立图库、Catalog API、公司主页与动画由崔映庭维护。其他成员在自己的模块内继续开发，通过现有接口接入，不替换核心系统、不恢复演示商品。**

## 1. 先看这些文件

| 需要了解什么 | 文件 |
|---|---|
| 一次看懂运行和入口 | 本 README |
| ERP、图库、订单与客服之间的真实数据通路 | [docs/系统架构.md](docs/系统架构.md) |
| 统一入口、请求路由、会话和询价交接 | [docs/统一网站整合.md](docs/统一网站整合.md) |
| 成员分工、后续开发边界 | [docs/团队整合指南.md](docs/团队整合指南.md) |
| 每类代码和数据文件的职责 | [docs/文件说明.md](docs/文件说明.md) |
| 安装、复用原 ERP、开关服务及本机配置 | [deployment/README.md](deployment/README.md) |
| 商品及图库的受控发布、备份和回滚 | [maintenance/README.md](maintenance/README.md) |
| 大文件清单与校验值 | [deployment/data-manifest.json](deployment/data-manifest.json) |
| 第三方素材的使用说明 | [NOTICE.md](NOTICE.md) |
| 本轮实际验收结果与未接入范围 | [docs/整合验收.md](docs/整合验收.md) |

`real_parts/phase*/` 中保留的是活动商品正在引用的来源原件，并非可以删除的旧报告。主档使用这些路径和校验值追溯字段、适配与图片依据。

## 2. 下载完整项目

代码在 Git 仓库，较大的主档、图库、PIM 种子与来源原件在同一仓库的 Release 数据资产。

```sh
git clone https://github.com/yingtingcui405-lab/AIE3905.git
cd AIE3905
python3 deployment/fetch_data.py
python3 deployment/fetch_data.py --check
```

Code → Download ZIP 不包含 Release 数据，也要运行下载脚本。收到完整文件夹时可先执行 `--check`。脚本补缺失文件；本地文件与清单冲突会停止，不强行覆盖已维护的数据。网络中断可续跑，离线分包使用：

```sh
python3 deployment/fetch_data.py --from-dir /path/to/downloaded-assets
```

## 3. 环境与启动

使用 **Python 3.11–3.13**。首次新建 ERP 需要 Docker Desktop / Docker Engine + Compose，建议为 Docker 分配至少 8 GB 内存。Windows 使用 WSL2。Node.js 用于静态检查，不是网站运行服务。

先在项目根目录准备环境：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r deployment/requirements.txt
.venv/bin/python deployment/fetch_data.py --check
```

### 新电脑：安装自己的 ERP

```sh
.venv/bin/python deployment/manage.py install
```

安装器创建本机 ERPNext 站点，导入现行商品身份，并启动网站、Catalog、订单和客服。不会复制原作者管理员口令。首次下载镜像、初始化站点和导入商品需要等待；再次执行会复用本次部署，不重新清空数据库。

### 已有正确 ERP：只读接入，不重新导入

```sh
.venv/bin/python deployment/manage.py attach --existing-config /原项目/real_parts/config/catalog.json
```

把路径替换成已有项目的真实配置文件。`attach` 只适用于尚未配置的当前 `deployment/state/`，复用原 ERP 的只读连接，复制必要的本机运行快照，不修改原 ERP 商品；已配置项目直接 `start`。原 ERP 必须保持运行，其生命周期由原部署管理。

### 日常开关

```sh
.venv/bin/python deployment/manage.py start
.venv/bin/python deployment/manage.py status
.venv/bin/python deployment/manage.py stop
```

也可在环境准备后使用根目录启动器。`stop` 保留数据库；不要删除 state 或运行 `docker compose down -v` 当作日常修复。不要使用 `file://`、Live Server 或普通静态文件服务器代替正式入口，它们不提供账户、Catalog 和客服接口。

端口、首次岗位账号设置、PIM 打开方式、已有部署迁移和密钥配置详见 [部署说明](deployment/README.md)。所有本机密码、会话、客户资料、聊天与运行数据库均留在被忽略的私有运行目录，不上传 GitHub。

## 4. 现在从哪里进入

以下地址使用默认 8091；若部署时更改网站入口端口，请一致替换。

| 入口 | 地址 / 方式 | 功能 |
|---|---|---|
| 公司介绍 | `http://localhost:8091/index.html` | 原公司资料与动画 |
| 商品目录 | `http://localhost:8091/products.html` | 分页、品牌/品类、件号/OE与车型筛选 |
| 商品详情 | `/product.html?id=<product_id>` | 原商品 ID、规格、应用、来源、照片与参考标识 |
| 询价清单 | `/procurement.html?view=rfq` | 原目录选品、预检，再交给顾客账户提交 |
| 顾客账户 | `/account` | 登录、地址簿、收藏、询价记录和处理状态 |
| 顾客物流工具 | `/account/logistics` | 仓点与路线辅助；不是承运商实时承诺 |
| 公司物流介绍 | `/logistics.html` | 保留原物流展示页面 |
| 在线客服 | `/support` | 游客可咨询、商品上下文、人工接待 |
| 员工统一入口 | `/staff` | 进入订单或客服工作台 |
| 订单员工 | `/staff/orders` | 询价、采购、物流、主管各自岗位操作 |
| 客服员工 | `/staff/support` | 客服接待；使用客服自己的员工账号 |
| 客服账号管理 | `/staff/support/accounts` | 仅客服管理员权限 |
| ERPNext | 默认 `http://localhost:8082` | 查看原商品身份，独立管理员身份 |
| PIM | `.venv/bin/python deployment/manage.py pim` | 本机媒体管理入口，不分发管理密钥 |
| 全站服务健康 | `/api/site/health` | Catalog、订单、客服进程状态；不是全业务验收结论 |

所有公开页面支持 `?lang=zh`、`?lang=ru`、`?lang=en`。主站公共导航提供账户、询价、客服、员工入口，登录状态来自 `/api/orders/session`。浏览器统一使用同一个主机名（推荐 `localhost`），不要在 `localhost` 与 `127.0.0.1` 间来回切换，否则浏览器 Cookie 不共享。

## 5. 实际架构

```mermaid
flowchart TD
  E[ERPNext 商品身份/单位/发布状态] --> R[RealERPAdapter 只读核对]
  M[专业主档 master.sqlite] --> R
  R --> C[Catalog 运行快照 + PIM]
  G[独立实拍图库/参考与技术资料] --> S[CatalogService]
  C --> S
  S --> W[统一网站 8091 / 商品目录与详情]
  W --> Q[询价清单 → 顾客账户提交]
  Q --> O[订单服务 / 岗位审核 / 人工物流状态]
  W --> H[商品咨询 → 客服服务 → 人工接待]
  K[DeepSeek Key 配好后] -.-> H
  O --> D[独立订单运行库]
  H --> T[独立客服运行库]
```

对外只有一个网站；内部仍是职责清晰的多个服务。网关 `deployment/gateway.py` 按路径把请求转给 Catalog、订单或客服，保持各后端的会话、权限与请求验证。它不是第二套商品库。

- ERPNext 保存已核验身份、完整件号、询价单位、发布状态、网页 ID 与版本哈希。
- 专业主档保存规格、OE、车型应用、来源、生命周期和数量口径。`products.json` 是维护输入，运行适配器读 `master.sqlite`；网页不直读这些文件。
- Adapter 对照 ERP 与主档，身份/版本不一致就报错，不用旧演示数据兜底。
- Catalog 组合专业主档、PIM、独立图库。照片不依赖 ERP Image，也不由前端按名字猜图。
- 订单和客服只读当前 Catalog，不修改 ERP、商品规格或图库。历史浏览器询价库 `commerce.sqlite` 不等于顾客账户订单库。
- 新的顾客询价通过 `/api/orders/*` 进入岗位工作台；旧 commerce 的预检、批量件号匹配与历史读取保留，不把旧历史伪装成已关联账户的新记录。

更详细的对象关系、未知值及身份边界见 [系统架构](docs/系统架构.md)。

## 6. 一条可以演示的业务路线

1. 打开公司介绍，再进入产品目录；按品牌、厂家件号或已确认 OE 找商品。
2. 查看详情、规格与应用限制，加入询价清单。照片中的参考身份与商品自身件号分别保留。
3. 从询价清单进入顾客账户；未登录先登录/注册，草稿保留。选择地址并提交后，服务器重新读取 Catalog 校验条目。
4. 在 `/staff/orders` 由对应岗位处理询价，客户在 `/account` 看自己的记录。员工权限由后端检查。
5. 在商品详情点咨询，进入同源 `/support?product_id=...&lang=...`；无需再创建客服顾客账号。客服员工在自己的工作台接待。

**AI 当前限制：** 本轮未取得可用 DeepSeek Key，因此不能宣称真实模型回复已联通。商品上下文和转人工通路可独立使用；模型不可用时页面应明确提示，不生成伪回复。Key 只在本机服务端配置，说明见客服模块 README。

**业务边界：** 未接企业实际价格、库存、承运商、支付或 ERP 订单写入。人工录入的审核/物流状态是本地流程状态；地图路线、时效为辅助估算，不是供货或配送保证。

## 7. 文件职责和后续接入边界

| 路径 | 用途 | 谁维护 |
|---|---|---|
| `index.html`、公司 CSS/JS、`assets/company/` | 公司内容、视觉与连续动画 | 核心负责人；不被模块重写 |
| `products.html`、`product.html`、`js/catalog*.js` | 正式目录、详情、图片、三语 | 核心负责人 |
| `procurement.html`、`js/procurement.js` | 原选品清单、预检和账户询价交接 | 跨模块变更统一审查 |
| `js/site-shell.js`、`js/catalog-shell.js` | 原品牌导航、页脚、语言 | 核心负责人 |
| `js/unified-shell.js`、`css/unified-shell.css`、`staff.html` | 公共服务入口、顾客状态和员工分流 | 集成层 |
| `autoparts_erp_project/catalog/` | Catalog、PIM、原 commerce | 核心负责人，其他模块只调接口 |
| `real_parts/data/`、`tools/`、`gallery/`、来源原件 | 正式商品、适配器、照片与证据 | 不手工换库或恢复模拟数据 |
| `assets/modules/orders/`、`services/orders/` | 顾客账户、地址、询价、岗位审核、物流辅助 | 孟知雨模块 |
| `services/support/` | 咨询、AI 接口、人工接待、客服权限 | 江安伦模块 |
| `deployment/gateway.py`、`manage.py` | 同源路由、统一启动和运行状态 | 集成层 |
| `maintenance/` | 商品准入、发布、事务回滚 | 商品负责人 |
| `deployment/state/` | 本机配置、密钥、数据库、日志 | 运行生成，严禁提交 |

两个成员继续在各自模块目录改动，使用 Pull Request 交付；新增公共路由请改网关的明确映射，不放开任意反向代理、不让浏览器跨端口请求。不要复制 API Key 到前端，也不要通过共享 PIM 或 ERP 管理员口令实现“统一登录”。

## 8. 只读商品接口与身份约定

| 请求 | 功能 |
|---|---|
| `GET /api/catalog/products?page=1&page_size=24` | 分页列表（每页最多 60） |
| `GET /api/catalog/search?q=HU%20816%20x` | 件号、SKU、确认 OE 检索 |
| `GET /api/catalog/products/<product_id>` | 完整商品详情 |
| `GET /api/catalog/categories`、`/brands`、`/vehicles` | 筛选项 |
| `GET /api/catalog/openapi.json` | 接口定义 |
| `GET /api/orders/session` | 顾客/订单岗位会话状态 |

Catalog 响应一般为 `{schema_version, data, meta}`。`sku` 是内部商品身份，`product_id` 是稳定网页 ID，`manufacturer_part_number` 是原始件号；三者不能互换。不要按名称、数组下标或图片名创建身份。保留品牌、前导零、包装/颜色/左右侧后缀。

价格/库存为 `null` 是未知，不是零或现货。网页可询价，但不得变成已付款可成交订单。图片采用 API 返回的受审核路径，保留精确/参考类型和差异说明。

## 9. 检查与常见问题

```sh
node tools/verify.mjs
.venv/bin/python deployment/manage.py status
```

静态检查通过不等于 ERP 实时读回、顾客提交、员工审核、客服接待和手机页面均已通过；实际验收以本轮测试记录为准。

| 问题 | 处理 |
|---|---|
| 缺数据或照片 | 下载 Release 数据并执行 `fetch_data.py --check` |
| 页面能开但商品失败 | 查看 state 日志与 ERP；不要关闭身份/版本校验 |
| 账户或客服不可用 | 查 `/api/site/health` 和各服务日志，用统一启动器恢复 |
| 地址还指向 8092/8765 | 更新到本版代码，统一从 8091 的 `/account`、`/support` 进入 |
| AI 没有真实回复 | 检查服务端 Key；未配置时使用人工接待，不伪造回答 |
| 员工打不开工作台 | 核对对应模块账号/角色；顾客登录不授予员工权限 |
| ERP/PIM identity/version mismatch | 按维护流程核查，不删库、不手改版本骗过验证 |
| 端口占用 | 不杀未知进程；先识别原服务，再按部署说明处理 |
| 浏览器切换地址后退出登录 | 固定使用一个主机名，Cookie 不跨 localhost/127.0.0.1 |

仓库用于协作下载，上传 GitHub 不等于公网发布。本版默认本机运行，ERP、PIM 和员工管理没有因此公开到互联网。
