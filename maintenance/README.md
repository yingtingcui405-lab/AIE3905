# 商品与图库维护

本目录直接维护现有 ERPNext、商品主档、PIM 和 Catalog API，不依赖旧阶段脚本或历史报告。

配置默认读取 `deployment/state/catalog.json`，也可通过 `GDSTAR_CONFIG` 或 `--config` 指定。ERP 更新所需配置为 `erp_container`、`erp_site`、`erp_bench_path`；网站使用 `catalog_url`、`runtime_directory`、`pim_directory`、`repository_path`、`erp_credentials_file`。

## 检查当前资料

完成部署依赖安装后，在项目根目录使用同一个虚拟环境运行：

```sh
.venv/bin/python maintenance/cli.py validate
.venv/bin/python maintenance/cli.py current-source-check
.venv/bin/python maintenance/cli.py gallery-check
.venv/bin/python maintenance/selftest.py
```

`validate` 检查当前 31 项品类规则、身份去重、专业必需字段、关系方向、单位、未知商业资料、原始文件及校验值。`current-source-check` 执行同样的完整准入及来源校验。原始来源位置沿用主档中的 `real_parts/` 相对路径。

自动校验只证明结构、关系约束和已归档原件一致，不能代替对厂家原表的人工语义核对。新增品类必须先补充 `category-rules.json`，不得删掉必要字段来迁就候选。图片、公开供货状态或非必需 GTIN 缺失不作为商品撤回理由。

## 增量补充或修改

将已经核验的完整商品对象放入 JSON 数组。字段格式与 `real_parts/data/products.json` 一致；仅放本批新增或更新商品即可，未列商品自动保留。已有商品的 SKU、网页 ID、品牌、完整件号不能改变。

```sh
.venv/bin/python maintenance/cli.py prepare supplier-20261201 /path/to/reviewed-products.json
.venv/bin/python maintenance/cli.py publish supplier-20261201
.venv/bin/python maintenance/cli.py publish supplier-20261201 --apply
```

第一次 `publish` 仅检查封存批次并显示变化，不写 ERP。`--apply` 才会备份当前 ERP 与本地主档，停止目录服务，验证事务回滚、提交与重复导入，再重建结构化主档并重启服务。随后核对 ERP 修订、网站完整 SKU/ID 集合及本批详情和件号搜索。失败时尝试回到本批前状态；若外部数据已发生并发变化，则保留维护状态与恢复记录，不覆盖未知修订。

操作记录放在配置的运行目录下 `maintenance/batches/`。不得在执行期间修改同一批的封存文件。新一次修改使用新批次名。

确需撤回时，另提供 JSON 数组并使用 `prepare ... --withdrawals /path/to/withdrawals.json`。每项必须有 `sku`、`brand`、`mpn`、当前商品对象的规范 JSON SHA-256 `hash`、`reason`、归档证据相对路径 `evidence`、`reviewed_at`。未列入输入文件或抓取失败不会自动删除商品。

企业售价、采购成本和真实库存保持未知，商品仅用于资料展示与询价。该 ERP 事务保留无企业业务单据的约束；接入真实运营 ERP 后需要另行审核其业务更新方式，不能绕过检查。

## 更新独立图库

将审核照片和原片放入现有 `real_parts/gallery/photos/`、`originals/`，网站展示依据放入 `rights/`。精确及参考配图使用 `website-primaries.json`，按零件类型共享参考使用 `type-references.json`，技术图使用 `technical.json`。保留原始品牌、件号、版本、原片校验值、展示凭据、参考差异及目标商品版本校验值。不要使用旧的数组索引来推测新图片。

准备好完整的新映射文件后，先检查再原子替换：

```sh
.venv/bin/python maintenance/cli.py gallery-publish /path/to/type-references.json --kind type-references.json
.venv/bin/python maintenance/cli.py gallery-publish /path/to/type-references.json --kind type-references.json --apply
.venv/bin/python maintenance/cli.py gallery-check
```

映射预检复用运行中的身份、版本、原片和权利凭据验证，不允许造成已有覆盖丢失。照片文件本身需在执行前放好。发布会备份上版映射；目录服务监测文件变化后自动重新加载。程序不产生授权，不把来源页可访问视为展示许可。技术图保留在技术资料区。

`gallery-check` 读取当前目录快照，不改 PIM 或 ERP；它检查准入照片、身份版本及本地文件，不能代替页面视觉检查和照片内容审核。

## 交付验证范围

已在独立新建 ERP 和网站副本执行同记录真实发布：完整备份、首次及重复导入、服务重启、全量 5,350 件 SKU／网页 ID 读回、重复发布幂等检查均通过。受控事务在临时修改核验时间后主动失败，确认全部 ERP 字段与原修订恢复。最终主档 JSON 与 SQLite 文件校验值也保持不变，图库检查仍为 5,350 件有图，双进程记录一致。

新增、非法资料、身份变更、遗漏不可自动撤回及反向恢复关系另有离线回归检查。此次真实发布没有持久新增、删除或修改商品；企业业务单据尚未作为维护器的适用场景。运行维护命令必须使用部署时安装依赖的 `.venv/bin/python`；发布前会检查网站所需图像与 PDF 依赖。
