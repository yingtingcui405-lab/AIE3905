"""Preserve manufacturer evidence through the integration's read-only contract."""
import json
from pathlib import Path
import sqlite3
import sys
import unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'autoparts_erp_project/catalog'))
from service import public_product,public_evidence

class CatalogContractTests(unittest.TestCase):
    def test_relationship_sources_keep_row_locator(self):
        with sqlite3.connect((ROOT/'real_parts/data/master.sqlite').as_uri()+'?mode=ro',uri=True) as db:
            original=json.loads(db.execute("select payload from product where brand='MANN-FILTER' and mpn='HU 816 x'").fetchone()[0])
        p=dict(original,_real_research=True,manufacturer_part_number=original['mpn'])
        result=public_product(p,{'status':'unknown'},True)
        self.assertEqual(len(result['oe_references']),5)
        self.assertEqual(len(result['fitments']),len(original['fitments']))
        for field in ('oe_references','fitments'):
            for actual,source in zip(result[field],original[field]):
                self.assertEqual(actual['source']['locator'],source['source']['locator'])
                self.assertEqual(actual['source']['sha256'],source['source']['sha256'])
        self.assertEqual(result['fitments'][0]['production_from'],'2008-03')
    def test_private_metadata_not_forwarded(self):
        self.assertEqual(public_evidence({'url':'https://example.org','api_key':'secret','password':'secret','file':'/private/secret'}),{'url':'https://example.org'})

if __name__=='__main__':unittest.main()
