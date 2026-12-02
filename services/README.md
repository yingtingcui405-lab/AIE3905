# 同学独立服务的位置

订单服务见 [orders](orders/README.md)，客服服务见 [support](support/README.md)。统一部署管理器负责启动、检查和停止它启动的服务。

模型 Key、账户会话、聊天记录、手机号和地址不入库。独立服务从后端只读访问 Catalog，不直接写 ERP/PIM/主档。网页内联调用需要负责人审查同源网关，不修改现有 API 安全限制。
