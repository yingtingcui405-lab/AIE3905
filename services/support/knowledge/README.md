# GD-STAR 客服知识来源

`gdstar.json` 包含 16 条知识，每条记录中俄英正文、来源文件及行定位/校验值、核验日期和使用限制。内容是项目现有资料与流程说明，不是厂家产品数据库，也不是企业尚未提供的售后、付款或时效承诺。

正式运行库使用 `deployment/state/support/workbench.sqlite3`，不要开启 `seed=True`，以免导入示例商品。

本机已完成导入。以后编辑优先使用 `/staff/support/knowledge` 的管理员界面。需要从随包 JSON 重新导入时，先停止本机网站，再在项目根目录执行：

```sh
.venv/bin/python services/support/tools/import_knowledge.py --data-dir deployment/state/support
.venv/bin/python deployment/manage.py start
```

导入器要求独占客服数据目录，防止同时运行；保存稳定来源键，重复导入不重复，人工修改或删除会保留。来源 JSON 保留全部依据；文章正文可供坐席检索和节选后加入回复草稿。`model_enabled` 控制模型可否引用。
