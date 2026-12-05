# GD-STAR · 统一网站运行与团队整合说明

> **最终交付下载（2026-12-05）**：[打开完整功能包发布页](https://github.com/yingtingcui405-lab/AIE3905/releases/tag/gdstar-complete-20261205)。完整包已包含商品和图库；由于 GitHub 单附件限制，以两片提供，按 [下载与合并说明](docs/下载最终交付包.md) 校验合并后即可得到已验收的 ZIP。不要把自动生成的 Source code ZIP 当作完整包。
>
> 仓库 main 保留同学整合功能及本次启动、客服修复；原数据 Release 仍供源码版自动恢复，不是需要重新启用的旧网站。

> **第一次拿到这个包**：先阅读 [第一次使用与交接](docs/第一次使用与交接.md)。安装并启动 Docker Desktop，安装 Python 3.11–3.13，然后运行根目录启动器；它会自动准备本机环境、恢复缺少的数据并安装 ERP。不要把原电脑的 `.venv` 或 `deployment/state` 一起发给接收人。
>
> **macOS 提示“Apple 无法验证”**：确认包来自可信的交付方后，在“系统设置 → 隐私与安全性”对这个启动器选择“仍要打开”；或在项目目录的终端运行 `bash ./启动独立站.sh`。没有关闭整个系统安全检查的步骤。首次安装需要联网下载依赖和 ERP 镜像。
>
> **日常使用**：先启动 Docker Desktop，再双击 `启动独立站.command`（Mac）或 `启动独立站.bat`（Windows/WSL2）。统一网站为 http://localhost:8091 。[人工接待](http://localhost:8091/staff/support) · [配件资料库](http://localhost:8091/staff/support/parts) · [知识库](http://localhost:8091/staff/support/knowledge)。安装器会用正式目录初始化配件库及 16 条有依据的业务知识，不带原电脑的账号和会话。


这个项目把公司介绍、真实商品目录、独立图库、顾客询价、岗位审核和人工客服接到同一个本机网站。**统一入口是 `http://localhost:8091/`**。顾客不再分别打开 8092、8765；这两个端口仅供内部服务运行。

**团队模块接入边界：ERP、商品数据、图库、Catalog API、公司主页及其动画由崔映庭负责维护，不要重新搭建、替换或修改。** 顾客账户、询价、物流与客服前端统一从 8091 主站进入；订单 API 和客服 API 仍由本机独立服务提供，并由主站按白名单同源代理。演示商品、价格和库存不得覆盖本仓库主档。

**协作边界：ERP、商品主档、PIM、独立图库、Catalog API、公司主页与动画由崔映庭维护。其他成员在自己的模块内继续开发，通过现有接口接入，不替换核心系统、不恢复演示商品。**

## 1. 先看这些文件

| 需要了解什么 | 文件 |
|---|---|
| 接收人首次打开、完整功能条件、账号与问题处理 | [docs/第一次使用与交接.md](docs/第一次使用与交接.md) |
| 一次看懂运行和入口 | 本 README |
| ERP、图库、订单与客服之间的真实数据通路 | [docs/系统架构.md](docs/系统架构.md) |
| 统一入口、请求路由、会话和询价交接 | [docs/统一网站整合.md](docs/统一网站整合.md) |
| 成员分工、后续开发边界 | [docs/团队整合指南.md](docs/团队整合指南.md) |
| 每类代码和数据文件的职责 | [docs/文件说明.md](docs/文件说明.md) |
| 安装、复用原 ERP、开关服务及本机配置 | [deployment/README.md](deployment/README.md) |
| 商品及图库的受控发布、备份和回滚 | [maintenance/README.md](maintenance/README.md) |
| 大文件清单与校验值 | [deployment/data-manifest.json](deployment/data-manifest.json) |
| 第三方素材的使用说明 | [NOTICE.md](NOTICE.md) |
| 人工客服资料、维护方法和运行数据 | [docs/客服后台与本机运行.md](docs/客服后台与本机运行.md) |

`real_parts/phase*/` 中保留的是活动商品正在引用的来源原件，并非可以删除的旧报告。主档使用这些路径和校验值追溯字段、适配与图片依据。

## 2. 下载完整项目

代码在 Git 仓库，较大的主档、图库、PIM 种子与来源原件在同一仓库的 Release 数据资产。

```sh
git clone https://github.com/yingtingcui405-lab/AIE3905.git
cd AIE3905
python3 deployment/fetch_data.py
python3 deployment/fetch_data.py --check
```

Code → Download ZIP 不包含 Release 数据；新启动器会自动恢复，也可先运行上述下载脚本。收到由打包工具生成的完整 ZIP 时数据已包含，可直接运行启动器。脚本补缺失文件；本地文件与清单冲突会停止，不强行覆盖已维护的数据。网络中断可续跑，离线分包使用：

```sh
python3 deployment/fetch_data.py --from-dir /path/to/downloaded-assets
```

## 3. 环境与启动

本轮实际部署验证环境是 macOS；Windows/WSL2 与 Linux 提供启动脚本和操作步骤，已做脚本/静态检查，但没有在本轮独立机器上实跑，不能据此宣称三种平台全部验收通过。

使用 **Python 3.11–3.13**。首次新建 ERP 需要 Docker Desktop / Docker Engine + Compose，建议为 Docker 分配至少 8 GB 内存。Windows 使用 WSL2。Node.js 用于静态检查，不是网站运行服务。

推荐运行 `bash ./启动独立站.sh`，由启动器创建可迁移的本机环境。需要手动控制时，在项目根目录执行：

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

完成环境准备后，可双击根目录的启动器。它会确保网站、Catalog、订单与客服后端运行，并打开统一顾客入口 `http://localhost:8091/customer`。新电脑使用自己生成的客服、ERP 和岗位账号；原作者的密码、模型密钥和会话不会随包分发。账号位置及首次使用步骤见 [第一次使用与交接](docs/第一次使用与交接.md)。需要自定义订单员工时使用 `manage.py setup_orders_staff`；已有账号不会被覆盖。

| 入口 | 默认地址 / 打开方法 | 用途 |
|---|---|---|
| 公司介绍 | http://localhost:8091/index.html | 公司资料、三维与连续背景动画 |
| 商品列表 | http://localhost:8091/products.html | 件号/OE 搜索、分类、车型筛选 |
| 商品详情 | 从列表点“详情” | 稳定链接为 `product.html?id=<product_id>` |
| 综合物流页 | http://localhost:8091/logistics.html | 公司仓储介绍、仓点查询、路线演示与个人物流入口 |
| 个人主页 / 账户与采购申请 | http://localhost:8091/customer | 收藏、地址、采购申请和物流状态 |
| 提交采购需求 | 从商品目录打开购物车 | 把购物车导入个人主页并提交给员工工作台，无需先单独询价 |
| 商品咨询 | 从门户商品卡打开 | 同源 `/support` 客服入口 |
| ERPNext | http://localhost:8082 | 查看商品身份；不是前端开发入口 |
| PIM 管理 | `.venv/bin/python deployment/manage.py pim` | 打开本机媒体后台 |
| API 定义 | http://localhost:8091/api/catalog/openapi.json | 现有接口与参数 |

在商品目录中点击收藏或加入购物车时，会先要求登录/注册。购物车导入个人主页后，浏览器通过 `/api/orders/rfqs`（订单服务内部路径 `/api/rfqs`）生成员工可见的采购申请；价格、库存、适配与运输由员工确认，不要求顾客先提交第二次询价，也不表示付款或库存预留。员工从公司网站页脚“业务合作”进入 `/customer/staff`，不从个人主页登录。四种岗位使用同一员工工作台地址，但账号岗位决定可见和可执行的询价、采购、物流或主管操作；权限由服务端校验，不靠用户名判断。旧路径 `/customer/logistics` 会跳转到综合物流页。8092（订单 API）与 8765（客服 API）是本机后端端口，不作为顾客入口。

ERP 用户名 `Administrator`；**本机新密码**在 `deployment/state/private.json` 的 `admin_password`。此文件不能上传、发给组员或写入网页。PIM 用命令打开，不转发带管理凭据的地址。

### 复用已有 ERP（仅维护人员需要）

新电脑通常不使用此模式。只有明确已有正确 ERP、凭据和当前主档时，才执行：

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
| 采购购物车 | `/procurement.html?view=cart` | 查看选品并提交采购需求；收到员工报价后，也在此确认报价 |
| 原询价清单入口 | `/procurement.html?view=rfq` | 自动转到 `/customer?quote=1`，把目录清单导入账户采购草稿 |
| 顾客账户 | `/customer`（`/account` 为兼容入口） | 登录、地址簿、收藏、采购申请、报价及处理状态 |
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
  A[厂家原件与已审核商品] --> B[maintenance 准入与受控增量发布]
  B --> E[ERPNext 身份 / 单位 / 发布状态 / 网页 ID / 版本哈希]
  B --> M[products.json 与 master.sqlite 专业主档]
  E --> R[RealERPAdapter 核对身份和版本]
  M --> R
  R --> C[Catalog 运行快照]
  C --> P[PIM 商品与媒体补充]
  G[独立图库 实拍 / 精确与参考映射 / 使用依据] --> S[CatalogService 组合输出]
  P --> S
  S --> API[Catalog API 8091]
  API --> W[列表 / 详情 / 搜索 / 询价前端]
  W --> Q[本地询价会话与记录 commerce.sqlite]
  H[公司主页与物流 HTML / CSS / JS / 静态资源] --> WEB[同一 8091 网站服务]
  W --> WEB
  WEB --> O[统一顾客页面 /customer]
  WEB -->|同源白名单代理| ORD[订单 API 8092]
  WEB -->|/support 与顾客 API 代理| SUP[客服 API 8765]
  O --> ORD
```

对外只有一个网站；内部仍是职责清晰的多个服务。网关 `deployment/gateway.py` 按路径把请求转给 Catalog、订单或客服，保持各后端的会话、权限与请求验证。它不是第二套商品库。

1. **ERPNext** 保存身份、完整品牌件号、单位、发布状态、网页 ID 和版本哈希。适配器通过只读 REST 凭据读取。
2. **专业主档** `master.sqlite` 保存规格、OE 关系、车型应用、来源和结构化商品对象。`products.json` 是维护、导入和版本核对输入；网页不直接读取这个 JSON。
3. **RealERPAdapter** 按 SKU 关联 ERP 与专业主档，核对品牌、件号、网页 ID 和版本等；不一致时报错，不能关闭校验来“让页面先显示”。
4. **Catalog 快照与 PIM** 提供搜索集合和已有媒体补充。运行数据库在各电脑 `deployment/state/` 生成，不用原作者的旧缓存代替 ERP。
5. **独立图库** 根据品牌、完整件号、版本和审核映射配图；参考图保留标识与差异，技术图单独处理。不依赖 ERP Image 字段，也不由前端按文件名猜图。
6. **Catalog API 与网站** 由 8091 服务提供。统一顾客页面也从此入口访问；订单 API（8092）和客服 API（8765）由 8091 的白名单同源代理转发。浏览器不直接连接这些后端端口、ERP 管理接口、MariaDB 或 SQLite。
7. **采购申请与报价** 目录购物车/询价清单导入账户采购草稿，订单服务保存申请并由员工审核、逐项报价；顾客把报价加入购物车并确认后，记录变为已确认。原 `commerce.sqlite` 继续用于预检与历史记录，不重复保存新账户申请。系统不会往 ERP 建销售订单、发票或发货单，也无支付、库存扣减或锁定。具体草稿键与公开接口以 [订单模块说明](services/orders/README.md#purchase-requests-and-quotations) 为准，旧 handoff 流程已废弃。

更详细的对象关系、未知值及身份边界见 [系统架构](docs/系统架构.md)。

## 6. 一条可以演示的业务路线

1. 打开公司介绍，再进入产品目录；按品牌、厂家件号或已确认 OE 找商品。
2. 查看详情、规格与应用限制，登录后加入购物车。照片中的参考身份与商品自身件号分别保留。
3. 在购物车点提交采购需求，进入 `/customer?quote=1`；选品保存为账户采购草稿。选择地址并提交后，服务器重新读取 Catalog 校验条目。
4. 在 `/customer/staff`（兼容 `/staff/orders`）由各岗位审核，询价专员填写逐项价格并发送报价。客户在 `/customer` 将报价加入空购物车，再确认报价；该操作不扣款、不预留库存。员工权限由后端检查。
5. 在商品详情点咨询，进入同源 `/support?product_id=...&lang=...`；无需再创建客服顾客账号。客服员工在自己的工作台接待。

**AI 配置：** 接收人需在自己电脑上配置可用的 `DEEPSEEK_API_KEY` 并联网；交付包不含作者密钥。未配置或模型不可用时明确提示并允许转人工，不生成模拟 AI 答案。人工接待、知识检索及商品资料不依赖模型正常返回。

**业务边界：** 未接企业实际价格、库存、承运商、支付或 ERP 订单写入。人工录入的审核/物流状态是本地流程状态；地图路线、时效为辅助估算，不是供货或配送保证。

## 7. 文件职责和后续接入边界

| 路径 | 用途 | 谁维护 |
|---|---|---|
| `index.html`、公司相关 CSS/JS、`assets/company/` | 公司资料、视觉和动画 | **保持不动** |
| `products.html`、`product.html`、`procurement.html`、`logistics.html` | 目录、详情、询价与物流入口 | 保留功能；新增入口由负责人统一合入 |
| `js/catalog*.js`、`js/procurement.js` 及对应 CSS | 目录、图片、语言、询价交互 | 不重写，通过现有接口使用 |
| `js/site-shell.js`、`js/catalog-shell.js` | 导航、页脚、语言与移动导航 | 统一入口已合入；后续变更由负责人协调 |
| `autoparts_erp_project/catalog/` | Catalog、PIM、commerce API 与网站服务 | 不改商品业务逻辑；统一入口代理路由属于已加入的接入层 |
| `real_parts/tools/` | ERP/图库适配；接收人的配置在 `deployment/state/` 生成 | **两位同学不要修改** |
| `real_parts/data/`、`gallery/`、来源原件 | 正式主档、照片、映射与证据 | **不替换、不手工改库、不恢复演示数据** |
| `real_parts/runtime/pim/` | 去掉会话的 PIM 种子 | 初始化输入，不是管理员状态 |
| `deployment/` | 部署、数据下载、启动脚本 | 按说明使用，不修改架构 |
| `maintenance/` | 准入、更新、回滚、图库发布 | 商品负责人维护，不是网页接入入口 |
| `assets/modules/orders/` | 顾客账户、商品收藏/询价、地址簿、岗位审核、仓点地图和物流演示 | 页面通过 8091 的 `/customer*` 路径访问；API 由 8092 后端提供 |
| `services/support/static/` | 顾客咨询与人工接待页面 | 顾客页通过 8091 的 `/support` 同源代理访问；坐席后台仍独立 |
| `services/orders/` | 独立账户与询价审核 API | 与原 ERP/API 分开；运行及限制见目录 README |
| `services/support/` | 商品咨询与人工接待服务 | 与订单、ERP/API 分开；提供独立启动说明 |
| `docs/`、`.github/` | 文件说明、协作规则、提交检查 | 随实际接入更新 |
| `deployment/state/` | 本机配置、密钥、数据库、日志和恢复记录 | 自动生成，**严禁上传**，已被 Git 忽略 |

两个成员继续在各自模块目录改动，使用 Pull Request 交付；新增公共路由请改网关的明确映射，不放开任意反向代理、不让浏览器跨端口请求。不要复制 API Key 到前端，也不要通过共享 PIM 或 ERP 管理员口令实现“统一登录”。

## 8. 只读商品接口与身份约定

顾客账户、目录询价整合、物流页面和商品客服入口均通过 8091 主站访问；订单 API 在 8092，客服 API 在 8765。启动器会启动这些本机服务。账户与主站 commerce 会话不是同一个登录或数据系统；客服坐席的管理后台仍是独立入口。登录、配置和开发步骤见[客服运行说明](services/support/README.md)。

| 成员 | 文档中的工作 | 在本项目的接入重点 |
|---|---|---|
| 崔映庭 | 公司网站、ERP 环境与真实商品资料、API、上架、独立图库 | 维护基础系统，处理公共导航与核心接口变更 |
| 孟知雨 | 三语询价、地址簿、顾客账户、岗位审核和物流信息 | 订单服务已迁入地图查询和物流演示；人工物流状态，无自动承运商同步；只读现有商品 |
| 江安伦 | 客服对话、DeepSeek、转人工、人工接待与消息同步 | 新增客服入口、用户/坐席界面；模型 Key 和对话服务放独立后端 |

### 可直接做的事

1. 订单页面放 `assets/modules/orders/`，API 服务放 `services/orders/`；个人主页为 `http://localhost:8091/customer`，员工工作台为 `/customer/staff`，综合物流页为 `/logistics.html`。
2. 8091 按白名单同源代理将账户/询价 API 请求转发至 8092；客服顾客页为 `/support`，其顾客 API 请求转发至 8765。8092/8765 是内部后端端口，不是顾客入口。
3. 订单服务端只读调用主站 Catalog；浏览器不得直接 fetch 8092、8765 或任何其他 localhost 端口。
4. 询价使用现有 `product_id`，服务端重查 SKU、厂家件号和单位；不接受客户端价格或库存，不自行制造金额、库存和适配保证。
5. 提供完整中/俄/英界面。语言键是 `localStorage.yx-language`，值 `zh` / `ru` / `en`；现有 `yx:language` 事件通过 `detail.language` 通知变化。手机窄屏也要验收。
6. 后续改动需说明入口、启动方式、实际截图及后端依赖；不要更改公司主页动画、真实 ERP 商品数据或商品 API 业务逻辑。

### 不能假设的事

- 新建根 `orders.html` 或 `customer.html` 不会自动可用。主站通过明确的 `/customer` 路由提供账户页面，仍只放行既有静态资源类型。
- 当前 CSP 限定同源脚本与请求；订单服务对地理编码/路线采用服务端代理，并仅允许 Esri 瓦片来源。不要在 8091 页面直接请求另一个端口、在线模型或任意地图服务，也不能关 CSP/CORS 或暴露 ERP Key 解决。
- 目录询价草稿可迁移到账户询价；主站 commerce 会话与订单账户仍是不同记录，登录不互通。统一入口不等于统一账号系统。
- 订单服务有自己的账户、审核和物流 API，服务端用户/角色权限校验不因同源代理而被简化；不复用主站或 PIM 管理员身份。
- DeepSeek Key、手机号/地址、聊天内容不进 GitHub。顾客登录和 PIM 管理员是不同身份，不复用管理员口令。

详见 [团队整合指南](docs/团队整合指南.md)。`.github/CODEOWNERS` 用于提示核心代码审阅；没有设置分支规则时，它不是自动权限隔离。

## 9. 已有可读接口

`page_size` 最大 **60**；不要一次抓全库，通过响应中的分页信息继续读取。

| 请求 | 用途 |
|---|---|
| `GET /api/catalog/products?page=1&page_size=24` | 分页列表（每页最多 60） |
| `GET /api/catalog/search?q=HU%20816%20x` | 件号、SKU、确认 OE 检索 |
| `GET /api/catalog/products/<product_id>` | 完整商品详情 |
| `GET /api/catalog/categories`、`/brands`、`/vehicles` | 筛选项 |
| `GET /api/catalog/openapi.json` | 接口定义 |
| `GET /api/orders/session` | 顾客会话状态；订单岗位使用 `/api/orders/staff/session` |
| `POST /api/orders/rfqs` | 账户采购申请，服务端重查 Catalog |
| `POST /api/orders/orders/<id>/accept` | 当前顾客确认本人报价；注意两个 `orders` 分别是模块前缀与后端资源名 |

Catalog 响应一般为 `{schema_version, data, meta}`。`sku` 是内部商品身份，`product_id` 是稳定网页 ID，`manufacturer_part_number` 是原始件号；三者不能互换。不要按名称、数组下标或图片名创建身份。保留品牌、前导零、包装/颜色/左右侧后缀。

价格/库存为 `null` 是未知，不是零或现货。网页可询价，但不得变成已付款可成交订单。图片采用 API 返回的受审核路径，保留精确/参考类型和差异说明。

## 10. 检查与常见问题

```sh
node tools/verify.mjs
.venv/bin/python deployment/manage.py status
```

静态检查通过不等于 ERP 实时读回、顾客提交、员工审核、客服接待和手机页面均已通过；实际验收以本轮测试记录为准。

| 问题 | 处理 |
|---|---|
| Apple 无法验证启动器 | 对确认可信的这个包按系统提示允许，或使用 `bash ./启动独立站.sh`；见首次使用说明 |
| 缺主档、图片、厂家原件 | 运行 `deployment/fetch_data.py`，再 `--check` |
| 首页可开，商品接口失败 | 查 `manage.py status` 和本机 `deployment/state/server.log`，确认 ERP 初始化完成 |
| 端口占用 | 不杀别人的服务；首次安装选其他端口 |
| ERP/PIM version mismatch | 交负责人按维护工具处理，不关验证、不删库、不随手改 JSON |
| 新模块 404 | 使用已配置的入口路径；账户/物流为 `/customer*`，客服为 `/support` |
| 页面 API 请求被拦 | 确认对应后端已运行且 8091 同源代理已配置；不要改为浏览器跨端口请求 |
| 依赖缺失 | 用本项目 `.venv/bin/python` 安装 deployment/requirements.txt |
| 没有管理员密码 | 看自己 `deployment/state/private.json`，不索取原作者密钥 |
| PIM 视频上传校验失败 | 需要上传验证时安装 FFmpeg 的 `ffprobe`；现有播放不依赖它 |

仓库用于协作下载，上传 GitHub 不等于公网发布。本版默认本机运行，ERP、PIM 和员工管理没有因此公开到互联网。
