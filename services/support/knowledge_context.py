"""Local lexical retrieval for customer-facing reference articles."""
import json
import re
import unicodedata


STARTER_ARTICLES = (
    ('如何核对配件适配', '请提供车辆品牌、车型、年款、发动机型号及已知的原厂 OE 编号。逐项核对厂家适用条件；只有商品名称或相近年份时，仍需补充信息。'),
    ('如何区分 SKU、厂家件号和 OE 编号', 'SKU 是店铺商品编码，厂家件号用于识别制造商的具体产品，OE 编号来自原厂。查询时请提供完整编号，并说明编号类型。'),
    ('如何确认价格和库存', '可提供完整 SKU 请客服核实报价与可售数量。资料中的空值表示待确认，不能据此判断有货、缺货或售价为零。'),
)
TOPICS = {
    '适配': r'适配|适合|能装|兼容|\bfits?\b|\bfitment\b|\bcompatib\w*|\bпод(?:ойд|ход)\w*|\bсовместим\w*',
    '件号': r'件号|编号|\bpart\s+numbers?\b|\bmpn\b|\bартикул\w*|\bномер\s+детали',
    '库存': r'库存|有货|现货|缺货|\bstock\b|\binventory\b|\bavailab(?:le|ility)\b|\bналичи\w*|на складе',
    '价格': r'价格|报价|多少钱|\bpric(?:e|es|ing)\b|\bcosts?\b|how much|\bцен[ауыье]\b|стоимост\w*|сколько стоит',
}
STOP = set(('what how can the and for with this that please does is it do you are my of to in '
            'есть как мне что для это ли на вы мой пожалуйста '
            '请问 如何 什么 怎么 可以 是否 我的 我想 这个 需要 提供 确认 核对 帮我 一下 知道').split())


def terms(text):
    text = unicodedata.normalize('NFKC', text).casefold().replace('ё', 'е')
    tokens = set(re.findall(r'[a-zа-я0-9]+(?:[._/-][a-zа-я0-9]+)*', text))
    for run in re.findall(r'[\u3400-\u9fff]+', text):
        tokens.update(run[i:i+2] for i in range(len(run)-1))
    tokens.update(topic for topic, pattern in TOPICS.items() if re.search(pattern, text))
    return {token for token in tokens - STOP if len(token) > 1}


def passages(content):
    if len(content) <= 1200:
        yield content
        return
    for paragraph in re.split(r'\n\s*\n', content):
        paragraph = paragraph.strip()
        for start in range(0, len(paragraph), 1100):
            yield paragraph[start:start+1200]
            if start + 1200 >= len(paragraph):
                break


def retrieve(db, question, *, evidence=False):
    query = terms(question)
    if not query:
        return []

    def weight(hits):
        return sum(3 if term in TOPICS or any(c.isdigit() for c in term) else 1 for term in hits)

    matches = []
    for article_id, version, title, content in db.execute('SELECT id,version,title,content FROM knowledge WHERE model_enabled=1 ORDER BY updated_at DESC,id'):
        title_hits = query & terms(title)
        best = max(((weight(query & terms(p)), p) for p in passages(content)), key=lambda hit: hit[0])
        # A single incidental word in the body is weak evidence for a longer query.
        if title_hits or best[0] >= min(2, len(query)):
            score = 3 * weight(title_hits) + best[0]
            article = {'title': title, 'excerpt': best[1]}
            if evidence:
                article.update(id=article_id, version=version)
            matches.append((score, article))
    matches.sort(key=lambda hit: -hit[0])
    if not matches:
        return []
    return [article for score, article in matches[:3] if score * 3 >= matches[0][0]]


def reference_messages(db, question):
    data = retrieve(db, question)
    return messages_for(data)


def messages_for(data):
    if not data:
        return []
    return [{'role': 'user', 'content': '【系统检索的客服知识参考数据】\n' + json.dumps(data, ensure_ascii=False)}]
