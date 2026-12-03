# GD-STAR · 团队整合与运行说明

本仓库是粤之星汽配独立站的功能项目，包含公司介绍、商品目录与详情、三语界面、手机适配、询价流程，以及 ERPNext、商品主档、PIM、独立图库和 Catalog API。当前交付主档为 **5,350 个唯一 SKU**，原 SKU 与商品网页 ID 保留。

**团队模块接入边界：ERP、商品数据、图库、Catalog API、公司主页及其动画由崔映庭负责维护，不要重新搭建、替换或修改。** 顾客账户、询价、物流与客服前端统一从 8091 主站进入；订单 API 和客服 API 仍由本机独立服务提供，并由主站按白名单同源代理。演示商品、价格和库存不得覆盖本仓库主档。

这不是企业真实运营 ERP 的备份。商品有来源资料，但企业没有提供实际售价、成本、库存与供货数据；这些值保持未知。现有询价记录是本地流程记录，不代表订单成交、库存锁定、支付或发货。

## 1. 接手时先看什么

| 目的 | 文件 |
|---|---|
| 运行、架构与协作边界 | 本 README |
| 每个代码文件的职责 | [docs/文件说明.md](docs/文件说明.md) |
| 孟知雨、江安伦的接入位置与接口契约 | [docs/团队整合指南.md](docs/团队整合指南.md) |
| 首次安装与日常开关 | [deployment/README.md](deployment/README.md) |
| 负责人维护商品与图库 | [maintenance/README.md](maintenance/README.md) |
| 全部数据、图片、原件文件与校验值 | [deployment/data-manifest.json](deployment/data-manifest.json) |
| 第三方素材和使用边界 | [NOTICE.md](NOTICE.md) |

`real_parts/phase*/` 只保留现行商品正在引用的来源原件。名称虽然带阶段号，**不是可以随手删除的历史报告**：主档通过原路径和校验值引用它们。

## 2. 下载完整项目

主分支保存网页、服务代码、配置模板和说明；较大的商品主档、图库、PIM 种子库及原始资料放在同一仓库的 Release 数据资产。下载脚本恢复原有目录，不改变 SKU、网页 ID 或图片路径。

```sh
git clone https://github.com/yingtingcui405-lab/AIE3905.git
cd AIE3905
python3 deployment/fetch_data.py
python3 deployment/fetch_data.py --check
```

只点 **Code → Download ZIP** 不包含 Release 数据，解压后仍需运行 `fetch_data.py`。若收到已经带有 `master.sqlite`、图库和原件的完整文件夹，直接运行 `--check` 即可。脚本只补缺少的文件；遇到与版本清单不一致的本地文件会停止，不覆盖已经维护过的数据。

网络中断可重跑；已校验成功的分包会复用。离线时先取得 Release 的全部数据 ZIP：

```sh
python3 deployment/fetch_data.py --from-dir /path/to/downloaded-assets
```

## 3. 第一次在自己的电脑运行

需要 Docker Desktop 已启动，或 Linux Docker Engine + Compose；建议给 Docker 至少 8 GB 内存。使用 **Python 3.11–3.13**（先运行 `python3 --version`），不要直接换用未经验证的更高版本。macOS、Linux 可直接运行；Windows 使用 WSL2 并启用 Docker 的 WSL 集成。首次联网下载依赖和 ERPNext 镜像，需要预留镜像、项目和数据库空间。Node.js 只用于静态检查，日常运行不需要 Node 服务。

在**有本 README 的项目根目录**执行：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r deployment/requirements.txt
.venv/bin/python deployment/fetch_data.py --check
.venv/bin/python deployment/manage.py install
```

安装器创建独立的本机 Docker 项目和 ERPNext 站点，导入现行商品身份，再启动 Catalog API 与网站；不会覆盖原作者电脑的 ERP。每台电脑生成自己的管理员密码、只读 ERP 凭据和 PIM 密钥。等待镜像、站点初始化及商品导入结束，不要把初始化过程当作失败。

完成环境准备后，可双击根目录的 `启动独立站.bat`（Windows/WSL2）或 `启动独立站.command`（macOS）。启动器会确保网站、Catalog、订单与客服后端运行，并打开统一顾客入口 `http://localhost:8091/customer`。首次启动时会在本机终端为尚未配置的岗位账号设置密码；默认用户名为 `xj`（询价）、`cg`（采购）、`wl`（物流）、`zg`（主管），新账号可改成 2–3 位英文、数字或 `._-` 用户名。密码只在本机输入，至少 12 位；已有岗位账号不会被覆盖。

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

在商品目录中点击收藏或加入购物车时，会先要求登录/注册。购物车提交后通过订单服务 `/api/rfqs` 生成员工可见的采购申请；价格、库存、适配与运输由员工确认，不要求顾客先提交第二次询价，也不表示付款或库存预留。员工从公司网站页脚“业务合作”进入 `/customer/staff`，不从个人主页登录。四种岗位使用同一员工工作台地址，但账号岗位决定可见和可执行的询价、采购、物流或主管操作；权限由服务端校验，不靠用户名判断。旧路径 `/customer/logistics` 会跳转到综合物流页。8092（订单 API）与 8765（客服 API）是本机后端端口，不作为顾客入口。

ERP 用户名 `Administrator`；**本机新密码**在 `deployment/state/private.json` 的 `admin_password`。此文件不能上传、发给组员或写入网页。PIM 用命令打开，不转发带管理凭据的地址。

若端口被占用，在首次安装时指定新端口：

```sh
.venv/bin/python deployment/manage.py install --erp-port 18082 --web-port 18091
```

此时网站为 `http://localhost:18091`，ERP 为 `http://localhost:18082`。以后开关服务会读取保存的端口；不能靠再次传端口参数迁移已安装实例。

### 日常开关

```sh
.venv/bin/python deployment/manage.py start
.venv/bin/python deployment/manage.py status
.venv/bin/python deployment/manage.py stop
```

`stop` 保留数据库卷。再次 `install` 复用本次安装，不重新建库。首次中断后可重跑相同命令；一致的商品跳过，冲突停止。

macOS 也可双击 `启动独立站.command`、`打开商品媒体后台.command`，但先完成虚拟环境和依赖安装。不要通过双击 HTML、`file://`、Live Server 或 `python -m http.server` 代替正式入口；这些方式没有 Catalog API 和询价接口。

## 4. 当前架构和数据通路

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

实际运行并不是“ERP 自带了全部规格和照片”：

1. **ERPNext** 保存身份、完整品牌件号、单位、发布状态、网页 ID 和版本哈希。适配器通过只读 REST 凭据读取。
2. **专业主档** `master.sqlite` 保存规格、OE 关系、车型应用、来源和结构化商品对象。`products.json` 是维护、导入和版本核对输入；网页不直接读取这个 JSON。
3. **RealERPAdapter** 按 SKU 关联 ERP 与专业主档，核对品牌、件号、网页 ID 和版本等；不一致时报错，不能关闭校验来“让页面先显示”。
4. **Catalog 快照与 PIM** 提供搜索集合和已有媒体补充。运行数据库在各电脑 `deployment/state/` 生成，不用原作者的旧缓存代替 ERP。
5. **独立图库** 根据品牌、完整件号、版本和审核映射配图；参考图保留标识与差异，技术图单独处理。不依赖 ERP Image 字段，也不由前端按文件名猜图。
6. **Catalog API 与网站** 由 8091 服务提供。统一顾客页面也从此入口访问；订单 API（8092）和客服 API（8765）由 8091 的白名单同源代理转发。浏览器不直接连接这些后端端口、ERP 管理接口、MariaDB 或 SQLite。
7. **询价流程** 主站旧询价会话使用 `commerce.sqlite`，账户询价记录由订单服务单独保存；目录 RFQ 清单可导入账户询价。系统不会往 ERP 建真实销售订单、发票或发货单，也无真实支付、库存扣减或锁定。

**三种身份不要混用：** `sku` 是内部唯一身份；`product_id` 是网页 UUID；`manufacturer_part_number` 是保留原始写法与后缀的品牌件号。不要按商品名称、数组下标或图片名重建 ID，不要把售后件 OE 对照号改成其品牌件号。

## 5. 文件在哪里、哪些可以改

| 路径 | 内容 | 协作规则 |
|---|---|---|
| `index.html`、公司相关 CSS/JS、`assets/company/` | 公司资料、视觉和动画 | **保持不动** |
| `products.html`、`product.html`、`procurement.html`、`logistics.html` | 目录、详情、询价与物流入口 | 保留功能；新增入口由负责人统一合入 |
| `js/catalog*.js`、`js/procurement.js` 及对应 CSS | 目录、图片、语言、询价交互 | 不重写，通过现有接口使用 |
| `js/site-shell.js`、`js/catalog-shell.js` | 导航、页脚、语言与移动导航 | 统一入口已合入；后续变更由负责人协调 |
| `autoparts_erp_project/catalog/` | Catalog、PIM、commerce API 与网站服务 | 不改商品业务逻辑；统一入口代理路由属于已加入的接入层 |
| `real_parts/tools/`、`config/` | ERP/图库适配、服务配置 | **两位同学不要修改** |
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

逐个代码文件见 [文件说明](docs/文件说明.md)。大量照片和原件由 `deployment/data-manifest.json` 逐文件列出路径、大小、SHA-256 和分包；商品级来源与匹配依据仍在原主档/图库关系内。

## 6. 两位同学怎么整合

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

## 7. 已有可读接口

`page_size` 最大 **60**；不要一次抓全库，通过响应中的分页信息继续读取。

| 请求 | 用途 |
|---|---|
| `GET /api/catalog/products?page=1&page_size=24` | 商品列表 |
| `GET /api/catalog/search?q=HU%20816%20x` | 件号、SKU、已确认 OE 等检索 |
| `GET /api/catalog/products/<product_id>` | 商品详情 |
| `GET /api/catalog/categories`、`/brands` | 当前类别与品牌 |
| `GET /api/catalog/vehicles` | 车型级联筛选，具体参数看 OpenAPI |
| `GET /api/catalog/products/<product_id>/availability` | 库存状态；未知仍是未知 |
| `GET /api/catalog/openapi.json` | 接口说明；扩展字段同时以实际返回为准 |
| `GET /health` | 进程存活，不能单独证明 ERP 与目录正常 |

响应一般为 `{ "schema_version": "1.0", "data": ..., "meta": ... }`。列表在 `data.items`，详情在 `data`。检查 HTTP 状态与 `error.code`，503 不能显示成“售罄”。

`can_sell`、价格、库存决定可交易性。未知库存不等于 0，不能自行补售价或有货状态，也不能把适配字段当 VIN 确认。`/api/commerce/…` 是带会话、CSRF 与幂等约束的本地流程，不是同学完整的订单后台。

## 8. 修改后怎么验收

先正常启动，再运行：

```sh
node tools/verify.mjs
.venv/bin/python deployment/fetch_data.py --check
.venv/bin/python deployment/manage.py status
```

`--check` 验证此交付数据基线；未来负责人正式发布新商品后，要同步新的发布清单，不能把受控更新误判为损坏。

实际打开并操作公司主页和动画、商品搜索/筛选/详情、询价单、物流页及新模块。三语分别检查，手机检查导航、表单和溢出。保留原 SKU 与网页链接，不通过隐藏商品、改 ID 或换演示数据解决问题。

商品负责人另外可运行 `maintenance/cli.py validate`、`gallery-check`、`maintenance/selftest.py`；新增网页通常不需要执行商品发布。文件和字段检查不能代替页面操作与真实联调。

## 9. 常见问题

| 现象 | 处理 |
|---|---|
| 缺主档、图片、厂家原件 | 运行 `deployment/fetch_data.py`，再 `--check` |
| 首页可开，商品接口失败 | 查 `manage.py status` 和本机 `deployment/state/server.log`，确认 ERP 初始化完成 |
| 端口占用 | 不杀别人的服务；首次安装选其他端口 |
| ERP/PIM version mismatch | 交负责人按维护工具处理，不关验证、不删库、不随手改 JSON |
| 新模块 404 | 使用已配置的入口路径；账户/物流为 `/customer*`，客服为 `/support` |
| 页面 API 请求被拦 | 确认对应后端已运行且 8091 同源代理已配置；不要改为浏览器跨端口请求 |
| 依赖缺失 | 用本项目 `.venv/bin/python` 安装 deployment/requirements.txt |
| 没有管理员密码 | 看自己 `deployment/state/private.json`，不索取原作者密钥 |
| PIM 视频上传校验失败 | 需要上传验证时安装 FFmpeg 的 `ffprobe`；现有播放不依赖它 |

不要删除 `deployment/state/` 或执行 `docker compose down -v` 作为常规修复。提交前检查 `git status --short`，避免密码、客户资料、运行库和日志入库。

仓库用于协作与下载，**上传 GitHub 不等于网站已上线**。默认仅本机运行，本次不启用 GitHub Pages，也不公开 ERP 或管理后台。
