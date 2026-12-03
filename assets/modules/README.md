# 新增网页模块

- `orders/` 是个人主页账户、真实商品收藏/询价、地址簿、岗位审核和人工物流状态模块。账户与员工工作台由 8091 主站访问：`/customer`、`/customer/staff`；物流查询模块被整合进 `/logistics.html`，旧路径 `/customer/logistics` 会重定向到该综合页。订单 API 由独立的 8092 本机服务提供，并通过主站同源代理转发。启动方式见 [services/orders/README.md](../../services/orders/README.md)。
- `support/` 是客服模块的预留接入位置；接入时提供 `index.html`、脚本、样式和独立服务说明。

顾客模块通过服务端只读调用当前 Catalog，使用现有 `product_id`、SKU、厂家件号和单位。订单账户与主站 commerce 会话仍是不同身份/数据，但顾客入口和 API 请求使用同一个 8091 origin。8092/8765 仅为本机后端，不从浏览器直接请求其他 localhost 端口。

整体边界见 [团队整合指南](../../docs/团队整合指南.md)。
