# 新增网页模块

- `orders/` 是顾客账户、真实商品收藏/询价、地址簿、岗位审核和人工物流状态模块。它由独立服务提供页面及 API，启动方式见 [services/orders/README.md](../../services/orders/README.md)。本地打开 `http://localhost:8092/` 或 `http://localhost:8092/staff`；不要通过主站静态路径访问后再请求主站的订单 API。
- `support/` 是客服模块的预留接入位置；接入时提供 `index.html`、脚本、样式和独立服务说明。

顾客模块通过服务端只读调用当前 Catalog，使用现有 `product_id`、SKU、厂家件号和单位。独立服务不共享主站登录或询价会话。跨端口通过普通链接跳转，不从浏览器直接请求其他 localhost 端口。不要修改公司主页和全站核心文件。

整体边界见 [团队整合指南](../../docs/团队整合指南.md)。
