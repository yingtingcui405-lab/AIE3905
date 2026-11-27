"""Create only source-backed Item identities on this isolated ERP site. No business transactions."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

request = json.load(sys.stdin)
assert request['site'] == 'gdstar.local'
site_config = json.loads(Path('/home/frappe/frappe-bench/sites/gdstar.local/site_config.json').read_text())
assert site_config.get('gdstar_deployment_id') == request['instance_id']
manifest = request['manifest']
encoded = json.dumps(manifest['items'], ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
assert hashlib.sha256(encoded).hexdigest() == manifest['items_sha256'] == request['items_sha256']
items = manifest['items']
assert len(items) == len({p['sku'] for p in items}) == len({p['values']['custom_catalog_id'] for p in items})
frappe.init(site=request['site'], sites_path='/home/frappe/frappe-bench/sites')
frappe.connect()
frappe.set_user('Administrator')
business = ['Item Price', 'Bin', 'Sales Order', 'Sales Invoice', 'Delivery Note', 'Purchase Order',
            'Purchase Receipt', 'Purchase Invoice', 'Stock Entry', 'Stock Ledger Entry', 'Payment Entry']
result = {}
try:
    assert all(frappe.db.count(dt) == 0 for dt in business), 'Business records exist; import stopped'
    fields = [
        ('custom_real_dataset', 'Data', 'Dataset'), ('custom_mpn', 'Data', 'Manufacturer Part Number'),
        ('custom_gtin', 'Data', 'Verified GTIN'), ('custom_source_url', 'Small Text', 'Source URL'),
        ('custom_source_hash', 'Data', 'Master Record SHA256'), ('custom_source_version', 'Data', 'Source Version'),
        ('custom_identity_status', 'Data', 'Identity Verification'), ('custom_rights_status', 'Data', 'Data Rights Status'),
        ('custom_catalog_id', 'Data', 'Catalog Product ID'), ('custom_catalog_published', 'Check', 'Catalog Published'),
        ('custom_part_class', 'Data', 'Part Classification'), ('custom_quality_status', 'Data', 'Category Data Quality'),
        ('custom_data_verified_at', 'Data', 'Data Verified At'), ('custom_lifecycle_status', 'Data', 'Manufacturer Lifecycle'),
        ('custom_quality_policy', 'Data', 'Admission Policy'), ('custom_business_scope', 'Small Text', 'Business Scope'),
        ('custom_inquiry_unit', 'Data', 'Inquiry Unit'), ('custom_unit_basis', 'Data', 'Inquiry Unit Basis'),
    ]
    create_custom_fields({'Item': [dict(fieldname=name, fieldtype=kind, label=label,
                                      insert_after='description', read_only=1) for name, kind, label in fields]})
    if not frappe.db.exists('Item Group', 'All Item Groups'):
        frappe.get_doc(dict(doctype='Item Group', item_group_name='All Item Groups', is_group=1)).insert()
    if not frappe.db.exists('Item Group', 'Real Manufacturer Products'):
        frappe.get_doc(dict(doctype='Item Group', item_group_name='Real Manufacturer Products',
                            parent_item_group='All Item Groups', is_group=1)).insert()
    expected = {p['sku'] for p in items}
    existing = set(frappe.get_all('Item', pluck='name'))
    assert existing <= expected, 'Unexpected existing Item records; refusing to modify this site'
    stats = Counter()
    # Each batch is atomic. A failed batch can be retried; valid earlier batches retain their identities.
    for offset in range(0, len(items), 200):
        for row in items[offset:offset + 200]:
            sku, values = row['sku'], row['values']
            assert values['custom_real_dataset'] == 'REAL-PARTS-20261029'
            assert values['custom_quality_status'] == 'admitted_category_required_fields_v1'
            assert values['custom_quality_policy'] == 'GDSTAR-WEB-20261121'
            assert values['is_sales_item'] == 0 and values['custom_catalog_published'] == 1
            if frappe.db.exists('Item', sku):
                doc = frappe.get_doc('Item', sku)
                assert all((doc.get(k) or '') == (v or '') for k, v in values.items()), 'Existing Item conflicts: ' + sku
                stats['unchanged'] += 1
                continue
            if not frappe.db.exists('Brand', values['brand']):
                frappe.get_doc(dict(doctype='Brand', brand=values['brand'])).insert()
            if not frappe.db.exists('UOM', values['stock_uom']):
                frappe.get_doc(dict(doctype='UOM', uom_name=values['stock_uom'], must_be_whole_number=1)).insert()
            if not frappe.db.exists('Item Group', values['item_group']):
                frappe.get_doc(dict(doctype='Item Group', item_group_name=values['item_group'],
                                    parent_item_group='Real Manufacturer Products', is_group=0)).insert()
            frappe.get_doc(dict(doctype='Item', item_code=sku, **values)).insert()
            stats['created'] += 1
        frappe.db.commit()
        print('Imported identities: ' + str(min(offset + 200, len(items))), flush=True)
    actual = frappe.get_all('Item', fields=['name', 'custom_catalog_id', 'custom_source_hash', 'disabled', 'custom_catalog_published'])
    expected_ids = {(p['sku'], p['values']['custom_catalog_id'], p['values']['custom_source_hash']) for p in items}
    assert {(p.name, p.custom_catalog_id, p.custom_source_hash) for p in actual} == expected_ids
    assert all(not p.disabled and p.custom_catalog_published for p in actual)
    role, email = 'GDSTAR Catalog Reader', 'catalog-reader@gdstar.local'
    if not frappe.db.exists('Role', role):
        frappe.get_doc(dict(doctype='Role', role_name=role, desk_access=0)).insert()
    if not frappe.db.exists('Custom DocPerm', {'parent': 'Item', 'role': role}):
        frappe.get_doc(dict(doctype='Custom DocPerm', parent='Item', parenttype='DocType', parentfield='permissions',
                            role=role, permlevel=0, read=1, select=1)).insert()
    if not frappe.db.exists('User', email):
        frappe.get_doc(dict(doctype='User', email=email, first_name='GDSTAR Catalog Read Only', enabled=1,
                            send_welcome_email=0, user_type='System User', roles=[{'role': role}])).insert()
    credentials = None
    if request.get('token_needed', True):
        from frappe.core.doctype.user.user import generate_keys
        secret = generate_keys(email)['api_secret']
        credentials = dict(api_key=frappe.db.get_value('User', email, 'api_key'), api_secret=secret, user=email)
    from frappe.desk.page.setup_wizard.setup_wizard import enable_setup_wizard_complete
    for app in frappe.get_installed_apps():
        enable_setup_wizard_complete(app)
    frappe.db.set_single_value('System Settings', 'setup_complete', 1)
    frappe.db.set_single_value('System Settings', 'time_zone', 'Asia/Shanghai')
    frappe.clear_cache()
    frappe.db.commit()
    result = dict(ok=True, count=len(actual), stats=dict(stats),
                  business_counts={dt: frappe.db.count(dt) for dt in business}, credentials=credentials)
except Exception:
    frappe.db.rollback()
    raise
finally:
    frappe.destroy()
print('GDSTAR_IMPORT_RESULT=' + json.dumps(result, ensure_ascii=False))
