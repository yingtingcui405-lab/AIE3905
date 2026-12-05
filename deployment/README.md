# 在另一台电脑运行 GD-STAR

第一次拿到包先看 [第一次使用与交接](../docs/第一次使用与交接.md)。完整文件说明、架构和团队整合边界见 [根 README](../README.md)。从 GitHub 克隆或下载源码 ZIP 后，先运行 `python3 deployment/fetch_data.py` 恢复 Release 数据，再用 `--check` 验证；已拿到完整功能文件夹则直接检查。

这是仅保留运行功能的交付包：公司主页、商品目录与详情、搜索筛选、中俄英切换、手机适配、账户询价与员工审核、人工客服、PIM 媒体管理、独立图库，以及 ERPNext / Catalog API 的连接与维护工具。包含 5,350 件现行商品，原 SKU 与网页 ID 保留。

目录只保留：

- 根 HTML 与 `assets/`、`css/`、`js/`：现有网站和动画。
- `autoparts_erp_project/catalog/`：实际使用的 API、PIM、询价服务模块。
- `real_parts/`：现行主档、有效图库、运行工具及对应原始来源；其中少量 `phase*/` 路径仅用于保留主档正在引用的原件，不含历史过程报告。
- `deployment/`：首次部署、启动、停止与媒体后台入口。
- `maintenance/`：商品校验、增量更新、回滚和图库发布。

不含海报、PPT、过程报告、验收截图、旧备份或原电脑的账号密钥。运行产生的日志和恢复记录由接收方本机保存。当前保留原系统的数据边界：企业售价、成本和库存未知，支持资料展示与询价；参考照片有标识，技术图与商品实拍分别处理。

macOS 提示“Apple 无法验证”时，对可信的这个启动器按“系统设置 → 隐私与安全性 → 仍要打开”允许，或在项目目录运行 `bash ./启动独立站.sh`；不关闭系统 Gatekeeper。

本轮实际部署验证环境是 macOS；Windows/WSL2 与 Linux 提供启动脚本和操作步骤，已做脚本/静态检查，但没有在本轮独立机器上实跑，不能据此宣称三种平台全部验收通过。

需要 Docker Desktop（已启动，或 Linux Docker Compose）、Python 3.11–3.13。支持 macOS、Linux；Windows 使用 WSL2。首次需要联网下载 ERPNext 镜像和 Python 依赖，建议为 Docker 分配至少 8 GB 内存。默认安装创建独立 ERP；本机已有正确 ERP 时可用下述 attach 模式只读复用，不重新导入。

推荐在交付包根目录运行 `bash ./启动独立站.sh`，它会自动准备本机环境、核对/补齐 Release 数据并安装完整服务。手动安装时运行：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r deployment/requirements.txt
.venv/bin/python deployment/manage.py install
```

首次安装还会用正式 Catalog 与主档同步客服配件资料库、导入随包的 16 条客服知识。服务启动前完成初始化，重跑不重复；人工已修改的条目受保护。

首次安装会创建独立的真实 ERPNext 站点，按 `real_parts/data/master.sqlite` 导入全部已核验商品身份，并保留原 SKU、网页 ID、件号与版本哈希。不会导入原电脑的 ERP 用户、交易、库存、价格或浏览会话。PIM 商品资料和图库保留；管理密钥重新生成。

- 统一网站：<http://localhost:8091/>
- 商品：<http://localhost:8091/products.html>
- 顾客账户／询价：<http://localhost:8091/account>
- 客服：<http://localhost:8091/support>
- 员工入口：<http://localhost:8091/staff>
- ERPNext：<http://localhost:8082>，用户名 `Administrator`。新密码保存在本机 `deployment/state/private.json` 的 `admin_password`；不要把该文件发给别人。
- PIM：运行 `.venv/bin/python deployment/manage.py pim`，自动打开本机管理入口。

环境准备完成后，日常双击项目根目录的 `启动独立站.bat`（Windows/WSL2）或 `启动独立站.command`（macOS），启动器会打开个人主页 `http://localhost:8091/customer`，并确保订单（8092）与客服（8765）后端运行。员工从公司网站页脚“业务合作”进入工作台。首次安装会为缺少的询价、采购、物流和主管岗位创建独立的随机密码，写入本机 `deployment/state/orders/initial-staff.txt`；客服密码在 `deployment/state/support/initial-admin.txt`。不共用默认密码，已有账号不会被覆盖。

端口已被占用时，程序会停止并保留原服务。可在首次安装时指定新端口：

```sh
.venv/bin/python deployment/manage.py install --erp-port 18082 --web-port 18091 --orders-port 18092 --catalog-port 18093 --support-port 18765
```

以后开关服务：

```sh
.venv/bin/python deployment/manage.py start
.venv/bin/python deployment/manage.py status
.venv/bin/python deployment/manage.py stop
```

`start` 会启动公司网站、订单与客服服务；`stop` 会停止这些本机服务及对应 ERP Docker 项目，但保留数据库卷。

再次 `install` 会复用本次部署，不重复导入。首次中断后可重跑相同命令；已导入且完全一致的商品跳过，冲突停止。`stop` 保留数据库卷。

`deployment/state/` 是接收方自己的运行数据：新密钥、PIM、Catalog、询价记录、日志和配置。它不属于源码交付包。配置中的绝对路径均在本机首次生成，交付源码不包含原电脑路径或密钥。后续维护使用 `--config deployment/state/catalog.json`；商品更新应走随包维护工具，不手工改数据库。

部署使用 ERPNext 16.52.1 / Frappe 16.53.0 的已核对镜像、MariaDB 11.8、Redis 8.6。API 继续使用原来的真实适配器和独立图库。若需要 PIM 上传校验视频，还需在主机安装 `ffprobe`（FFmpeg）；已有网站视频播放不依赖该工具。

当前仅绑定本机地址。正式公网运营还需要企业自身的域名、TLS、备份、访问管理和真实报价/供货数据；这里不自动发布到公网。

## 已有 ERP 的本机接入

仅在尚未创建当前 `deployment/state` 时执行；原配置中的 ERP 只读凭据必须存在，原 ERP 服务须运行。程序备份式复制原 Catalog、PIM、旧询价数据至新运行目录，复用原 ERP 只读连接，不清库、不导入、不改变原 SKU 或网页 ID。

```sh
.venv/bin/python deployment/manage.py attach --existing-config /原项目/real_parts/config/catalog.json
```

配置需位于原 `real_parts/config/` 下；相对运行路径按原 `real_parts/` 解析。已有当前部署则使用 `start`，不要再次 attach。升级旧版本会迁移已登记的 Catalog 监听端口，保留已有数据；不接管无法确认归属的进程。

## 端口与员工初始化

| 端口 | 用途 | 用户访问 |
|---|---|---|
| 8091 | 统一网站网关 | 主要入口 |
| 8082 | ERPNext | 仅后台维护 |
| 8093 | 原 Catalog + 网站静态资源 | 内部服务 |
| 8092 | 账户与询价处理 | 从 `/account`、`/staff/orders` 进入 |
| 8765 | 商品客服 | 从 `/support`、`/staff/support` 进入 |

所有服务仅监听本机。跨站请求仍被拒绝；统一入口保留原服务的会话、CSRF 和员工角色检查。

```sh
# 在本机交互式设置订单部门账户，无默认密码
.venv/bin/python deployment/manage.py setup_orders_staff
```

订单岗位包括询价、采购、物流和主管。首次自动生成的本机凭据在 `deployment/state/orders/initial-staff.txt`，上面的交互式设置命令用于按需补充。客服管理员初始信息位于私有文件 `deployment/state/support/initial-admin.txt`，从 `/staff/support/login` 登录，随后在账号管理页创建客服员工。两套员工权限独立，统一入口不扩大权限。不要把私有文件上传 GitHub。

客服真实在线 AI 需在本机设置 `DEEPSEEK_API_KEY` 后重启，或由客服管理员在私有设置页配置。当前没有密钥时只支持资料读取、会话记录和人工接待；页面显示 AI 不可用，不生成模拟答案。Key 不应放入前端、Git 仓库或聊天记录。

本机需要重启后自动加载密钥时，可保存在 `deployment/state/support.env`，格式为 `DEEPSEEK_API_KEY=<本机密钥>`。该私有目录不进入 Git；macOS/Linux 文件权限应为 `600`。启动器只读取此变量并传给客服进程，不执行文件内容；显式设置的进程环境变量优先。修改后需重启客服服务。

## 回归验证与数据保护

```sh
.venv/bin/python -m unittest deployment.test_gateway services.orders.test_app
.venv/bin/python -m unittest discover -s services/support/tests
```

商品数据与图库继续由原维护流程负责。订单数据位于 `state/orders/orders.sqlite3`，客服会话位于 `state/support/`，这些记录不是 ERP 交易或真实库存。新询价进入账户工作台；旧 `/api/commerce` 记录保留作历史读回。没有报价、供货及履约依据，不启用支付或自动生成 ERP 销售单。
