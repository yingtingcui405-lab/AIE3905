"""Populate the local workbench from the published ERP Catalog and matching manufacturer records."""
import json
import argparse
from contextlib import closing
import math
import os
import sqlite3
import urllib.request
from pathlib import Path

from server import ROOT, now, AppError


def joined(values):
    return '、'.join(dict.fromkeys(str(value) for value in values if value is not None and value != ''))


def product_record(item, source):
    if (source.get('sku'), source.get('product_id'), source.get('brand'), source.get('mpn')) != (
            item.get('sku'), item.get('product_id'), item.get('brand'), item.get('manufacturer_part_number')):
        raise ValueError('已发布目录与主档的商品身份不一致：' + str(item.get('sku')))
    vehicles = [row.get('vehicle') or {} for row in source['fitments']]
    specs = dict(source.get('specifications') or {})
    specs.update(source.get('dimensions') or {})
    fields = ['厂家件号 ' + item['manufacturer_part_number']]
    for key, value in specs.items():
        if value is not None:
            fields.append(f'{key} = ' + (json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else str(value)))
    price = item.get('price')
    if price is not None:
        if price.get('currency') != 'CNY':
            raise ValueError('报价币种无法按人民币保存：' + item['sku'])
        price = float(price['amount'])
        if not math.isfinite(price) or price < 0:
            raise ValueError('报价无效：' + item['sku'])
    return dict(
        sku=item['sku'], name=item['names'].get('zh') or item['name'], brand=item['brand'],
        product_id=item['product_id'], manufacturer_part_number=item['manufacturer_part_number'],
        names=item['names'], part_class=source.get('part_class'), category_id=item.get('category_id'),
        category=item['category_name'], specs='；'.join(fields),
        position=joined([row.get('position') for row in source['fitments']] +
                        [specs.get('installation_side'), specs.get('mounting_area')]),
        description=(source.get('localized_description') or {}).get('zh', ''),
        pack_qty=item.get('package_quantity'), price=price,
        stock=(item.get('availability') or {}).get('quantity_available'),
        oe_numbers=list(dict.fromkeys(row['oe_number'] for row in source['oe_references'] if row.get('oe_number'))),
        vehicle_models=joined(' '.join(filter(None, [v.get('make'), v.get('model')])) for v in vehicles),
        years=joined(f"{v.get('year_from') or '?'}–{v.get('year_to') or '?'}" for v in vehicles
                     if v.get('year_from') or v.get('year_to')),
        engine=joined(v.get('engine') for v in vehicles),
        fitment_source=source['source_version'] + ' · /product.html?id=' + item['product_id'],
        detail_url='/product.html?id=' + item['product_id'],
        inquiry_unit=source.get('inquiry_unit'), quantity_basis=source.get('quantity_basis'),
        technical_attributes=specs, oe_references=source.get('oe_references') or [],
        fitments=source.get('fitments') or [], application_coverage=source.get('application_coverage'),
        source_records=source.get('sources') or [], data_verified_at=source.get('verified_at'),
        availability=item.get('availability'),
        install_notes='车型、年款和发动机为目录汇总。请按商品详情中的同一适配行核对具体车辆及限制条件。',
        fitment_status='unverified', is_example=False,
    )


def fetch_records():
    team = ROOT / 'AIE3905' if (ROOT / 'AIE3905').exists() else ROOT.parents[1]
    source_path = team / 'real_parts/data/master.sqlite'
    catalog = os.environ.get('CATALOG_BASE_URL', 'http://127.0.0.1:8091').rstrip('/')
    records = {}
    seen = set()
    page = 1
    with closing(sqlite3.connect(source_path.as_uri() + '?mode=ro', uri=True)) as master:
        while True:
            # Identity/publishing comes from the running Catalog; detailed source rows
            # come from the same verified local master, not from cross-row summaries.
            url = f'{catalog}/api/catalog/products?page_size=60&page={page}&compact=1'
            with urllib.request.urlopen(url, timeout=60) as response:
                data = json.load(response)['data']
            pagination = data['pagination']
            if page == 1:
                total = pagination['total']
            if total != pagination['total'] or pagination['page'] != page:
                raise ValueError('ERP 分页在同步期间发生变化。')
            for item in data['items']:
                sku = item['sku']
                row = master.execute('SELECT payload FROM product WHERE sku=?', (sku,)).fetchone()
                source = json.loads(row[0]) if row else {}
                if sku.upper() in seen or source.get('product_id') != item['product_id']:
                    raise ValueError(f'ERP 与厂家主数据标识不一致：{sku}')
                records[sku] = product_record(item, source)
                seen.add(sku.upper())
            if page >= pagination['pages']:
                break
            page += 1
    if not records or len(records) != total:
        raise ValueError('ERP 目录未完整读取。')
    return records


def schema(db):
    db.execute('CREATE TABLE IF NOT EXISTS erp_baseline(sku TEXT PRIMARY KEY COLLATE NOCASE,payload TEXT NOT NULL)')
    db.execute('CREATE TABLE IF NOT EXISTS erp_runs(id INTEGER PRIMARY KEY,started TEXT,finished TEXT,status TEXT,created INTEGER DEFAULT 0,updated INTEGER DEFAULT 0,unchanged INTEGER DEFAULT 0,preserved INTEGER DEFAULT 0,error TEXT)')


def merge_records(db, records):
    counts = dict(created=0, updated=0, unchanged=0, preserved=0)
    stamp = now()
    for sku, incoming in records.items():
        row = db.execute('SELECT payload FROM products WHERE sku=?',(sku,)).fetchone()
        prior = db.execute('SELECT payload FROM erp_baseline WHERE sku=?',(sku,)).fetchone()
        local = json.loads(row[0]) if row else {}
        baseline = json.loads(prior[0]) if prior else {}
        merged = dict(local)
        overrides = []
        for field, value in incoming.items():
            # Before the first baseline, differing local values have unknown provenance.
            if field in local and local[field] != value and (field not in baseline or local[field] != baseline[field]):
                overrides.append(field)
            else:
                merged[field] = value
        counts['preserved'] += bool(overrides)
        if not row or merged != local:
            db.execute("""INSERT INTO products(sku,name,category,payload,updated_at) VALUES(?,?,?,?,?)
                ON CONFLICT(sku) DO UPDATE SET name=excluded.name,category=excluded.category,
                payload=excluded.payload,updated_at=excluded.updated_at""",
                (sku,merged['name'],merged['category'],json.dumps(merged,ensure_ascii=False),stamp))
            counts['updated' if row else 'created'] += 1
        else:
            counts['unchanged'] += 1
        if not prior or baseline != incoming:
            db.execute('INSERT OR REPLACE INTO erp_baseline VALUES(?,?)',(sku,json.dumps(incoming,ensure_ascii=False)))
    return counts


def history(db):
    schema(db)
    return [dict(r) for r in db.execute('SELECT * FROM erp_runs ORDER BY id DESC LIMIT 20')]


def synchronize(db_path):
    from service import data_lock
    lock = data_lock(Path(db_path).parent / 'erp-sync')
    try:
        lock.__enter__()
    except RuntimeError:
        raise AppError('已有 ERP 同步正在执行。',409,'sync_busy') from None
    try:
        with closing(sqlite3.connect(db_path, timeout=30)) as db:
            schema(db)
            db.execute("UPDATE erp_runs SET status='failed',finished=?,error='上次同步中断' WHERE status='running'",(now(),))
            run = db.execute("INSERT INTO erp_runs(started,status) VALUES(?,'running')",(now(),)).lastrowid
            db.commit()
            try:
                records = fetch_records()
                db.execute('BEGIN IMMEDIATE')
                counts = merge_records(db, records)
                db.execute("""UPDATE erp_runs SET status='done',finished=?,created=?,updated=?,unchanged=?,preserved=? WHERE id=?""",
                           (now(),counts['created'],counts['updated'],counts['unchanged'],counts['preserved'],run))
                db.commit()
            except Exception as exc:
                db.rollback()
                reason = str(exc)[:300]
                db.execute("UPDATE erp_runs SET status='failed',finished=?,error=? WHERE id=?",(now(),reason,run))
                db.commit()
                raise AppError('ERP 同步失败：'+reason,502,'erp_sync_failed') from exc
            return counts
    finally:
        lock.__exit__(None,None,None)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', type=Path, required=True,
                        help='Existing support workbench.sqlite3 (use deployment/state/support/workbench.sqlite3)')
    args = parser.parse_args()
    if not args.db.is_file():
        parser.error('Support database does not exist; start the support service first.')
    print(json.dumps(synchronize(args.db.resolve()), ensure_ascii=False))
