"""Isolated frontend locale regressions; no network, model calls or persistent data."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

STATIC = Path(__file__).resolve().parents[1] / 'static'


@unittest.skipUnless(shutil.which('node'), 'Node is required for browser-script locale checks')
class CustomerLocaleTests(unittest.TestCase):
    def evaluate(self, *, search='', stored=None, expression='customerLanguage'):
        harness = r'''
const fs=require('fs'),vm=require('vm');
const input=JSON.parse(process.argv[1]);
const ctx={URLSearchParams,location:{search:input.search,pathname:'/support'},
 localStorage:{getItem:key=>input.stored[key]||null},window:{},
 document:{addEventListener:()=>{}}};
vm.createContext(ctx);
for(const name of ['shared.js','customer-language.js'])
 vm.runInContext(fs.readFileSync(input.root+'/'+name,'utf8'),ctx);
console.log(JSON.stringify(vm.runInContext(input.expression,ctx)));
'''
        args = dict(root=str(STATIC), search=search, stored=stored or {}, expression=expression)
        run = subprocess.run(['node', '-e', harness, json.dumps(args)], check=True, capture_output=True, text=True)
        return json.loads(run.stdout)

    def test_customer_follows_site_preference(self):
        self.assertEqual(self.evaluate(stored={'yx-language': 'ru', 'parts-language': 'en'}), 'ru')
        self.assertEqual(self.evaluate(stored={'yx-language': 'zh'}), 'zh-CN')

    def test_explicit_link_language_takes_priority(self):
        self.assertEqual(self.evaluate(search='?lang=en', stored={'yx-language': 'ru'}), 'en')
        self.assertEqual(self.evaluate(search='?lang=zh', stored={'parts-language': 'ru'}), 'zh-CN')

    def test_system_notices_can_switch_language_in_existing_conversation(self):
        chinese = ('欢迎咨询 GD-STAR。请提供车型、年款及所需配件；也可以随时申请人工服务。\n'
                   'AI 服务尚未配置；件号查询和人工咨询可用。涉及适配、报价或库存的问题由人工核实。')
        russian = self.evaluate(search='?lang=zh', expression=f'window.SupportUI.system({json.dumps(chinese)}, "ru")')
        self.assertIn('Добро пожаловать', russian)
        self.assertIn('ИИ пока не настроен', russian)
        self.assertFalse(any('\u3400' <= ch <= '\u9fff' for ch in russian))
        english = self.evaluate(search='?lang=ru', expression=f'window.SupportUI.system({json.dumps(russian)}, "en")')
        self.assertIn('Welcome to GD-STAR', english)
        self.assertIn('AI service is not configured', english)
        self.assertFalse(any('\u0400' <= ch <= '\u04ff' for ch in english))
