# 商品咨询与人工接待

顾客从统一门户的商品卡点击“咨询这件商品”进入同源 `/support`（默认 `http://localhost:8091/support`），也可独立开发时访问 `http://127.0.0.1:8765/customer` 输入厂家件号、SKU 或 OE 编号。客服后端默认监听 8765，由 8091 主站按白名单代理顾客页面、静态文件和客服 API。人工坐席后台仍从独立员工入口 `http://127.0.0.1:8765/agent` 访问。当前客服界面使用中文。

## 启动

使用小组统一启动器时，先在项目虚拟环境中更新依赖：`python -m pip install -r deployment/requirements.txt`。随后按仓库根目录的部署说明启动。客服读取部署配置中的 Catalog 端口，数据保存在该部署的 `state/support/`，日志为 `support.log`。

单独开发时，从小组仓库根目录使用项目虚拟环境运行：

```sh
python -m pip install -r services/support/requirements.txt
python services/support/service.py --port 8765
```

此时数据目录为 `services/support/data/`。首次启动会在数据目录生成 `initial-admin.txt`。使用其中的本机管理员账号登录 `/accounts` 创建客服账号。客服员工登录独立于订单门户员工登录。

| 环境变量 | 由谁读取 | 用途 |
|---|---|---|
| `CATALOG_BASE_URL` | 客服进程 | Catalog 根地址，默认 `http://127.0.0.1:8091` |
| `DEEPSEEK_API_KEY` | 客服进程 | 在线回复所用的本机密钥；未配置时仍可转人工 |
将环境变量设置在对应进程的启动环境中。运行数据、初始密码和密钥只保存在本机。商品资料来自只读 Catalog，供货和报价以业务人员确认为准。8091 的 `/support` 是统一顾客入口；8765 是服务端口，不需要顾客直接打开。

## 验收

从仓库根目录运行 `python -m unittest discover -s services/support/tests`。健康检查为 `GET /healthz`。

打开门户商品卡发起咨询，核对厂家件号，再用普通咨询搜索同一件号。顾客转人工后，从独立的员工窗口登录接待台，核对商品、接待摘要及顾客原话，接入并回复。在顾客窗口确认收到人工消息。完整接口见 [API 契约](API_CONTRACT.md)。
