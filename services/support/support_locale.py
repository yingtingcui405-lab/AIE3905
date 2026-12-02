"""System notices are localised before persistence; customer/agent text is untouched."""
TEXT = {
 'welcome': ('欢迎咨询 GD-STAR。请提供车型、年款及所需配件；也可以随时申请人工服务。', 'Welcome to GD-STAR. Share your vehicle, model year and required part, or request a staff member.', 'Добро пожаловать в GD-STAR. Укажите автомобиль, год выпуска и нужную деталь или обратитесь к сотруднику.'),
 'unconfigured': ('AI 服务尚未配置；件号查询和人工咨询可用。涉及适配、报价或库存的问题由人工核实。', 'AI service is not configured. Part-number lookup and staff enquiries are available. Fitment, prices and stock require staff verification.', 'ИИ пока не настроен. Доступны поиск по артикулу и обращение к сотруднику. Применимость, цену и остаток проверяет сотрудник.'),
 'catalog_unavailable': ('商品目录暂不可用，请稍后重试或转人工。', 'The parts catalogue is temporarily unavailable. Please retry or contact staff.', 'Каталог временно недоступен. Повторите попытку или обратитесь к сотруднику.'),
 'catalog_not_found': ('目录中未找到此商品。', 'This product was not found in the catalogue.', 'Этот товар не найден в каталоге.'),
 'queued': ('已进入人工服务队列，请等待客服接入。', 'Your enquiry is in the staff queue. Please wait for a staff member to join.', 'Обращение добавлено в очередь. Дождитесь подключения сотрудника.'),
 'requested': ('顾客主动申请', 'Requested by customer', 'По запросу клиента'),
 'claimed': ('人工已接入', 'Staff joined', 'Сотрудник подключился'),
 'joined': ('人工客服已接入，将由人工为您回复。', 'A staff member has joined and will reply to you.', 'Сотрудник подключился и ответит вам.'),
 'resumed': ('已恢复机器人服务，您可继续提问。', 'Automated service resumed. You can continue asking questions.', 'Автоматический режим возобновлён. Вы можете продолжить задавать вопросы.'),
 'closed': ('本次咨询已结束。感谢您的咨询。', 'This conversation has ended. Thank you for contacting us.', 'Обращение завершено. Спасибо за обращение.'),
 'keyword': ('触发人工／投诉／退款关键词', 'Staff, complaint or refund request', 'Запрос сотрудника, жалоба или возврат'),
 'restart_reason': ('服务重启，回复中断', 'Reply interrupted by service restart', 'Ответ прерван перезапуском службы'),
 'restart_notice': ('上次机器人回复因服务中断未完成，已进入人工服务队列。', 'The previous automated reply was interrupted. Your enquiry is now in the staff queue.', 'Предыдущий автоматический ответ был прерван. Обращение передано в очередь сотрудников.'),
 'ai_failed': ('机器人服务不可用', 'AI service unavailable', 'ИИ недоступен'),
 'ai_failed_notice': ('机器人暂时无法回复，已进入人工服务队列。您可以继续补充问题，等待客服接入。', 'AI cannot reply at the moment. Your enquiry is in the staff queue. You can add details while waiting.', 'ИИ сейчас не может ответить. Обращение в очереди сотрудников. Пока вы ждёте, можно добавить сведения.'),
 'ambiguous': ('有多个商品对应此编号，请回复所需商品的完整 SKU：', 'Several products match this number. Please reply with the full SKU you need:', 'Этому номеру соответствуют несколько товаров. Укажите полный SKU нужного товара:'),
 'no_match': ('目录中未找到与此编号完全匹配的商品，请核对件号或提供完整 SKU。', 'No exact match was found. Check the part number or provide the full SKU.', 'Точного совпадения нет. Проверьте артикул или укажите полный SKU.'),
 'mpn': ('这件商品的厂家件号是 {mpn}。', 'The manufacturer part number is {mpn}.', 'Артикул производителя: {mpn}.'),
 'no_mpn': ('商品目录尚未提供这件商品的厂家件号。', 'The catalogue does not provide a manufacturer part number for this product.', 'В каталоге не указан артикул производителя этого товара.'),
 'need_product': ('请从商品详情页点击「咨询这件商品」，或发来完整 SKU，我可以帮您查厂家件号。', 'Open support from the product page or send the full SKU to look up its manufacturer part number.', 'Откройте консультацию со страницы товара или отправьте полный SKU для поиска артикула производителя.'),
 'found': ('已找到 {brand}，厂家件号 {mpn}。可查看商品详情；适配、报价和库存需进一步核实。', 'Found {brand}, manufacturer part number {mpn}. Open the product details; fitment, price and stock still require verification.', 'Найден {brand}, артикул производителя {mpn}. Подробности доступны на странице товара; применимость, цену и остаток нужно проверить.'),
}


def language(value):
    value = str(value or 'zh').lower().split('-')[0]
    return value if value in ('zh', 'en', 'ru') else 'zh'


def text(key, lang='zh', **values):
    value = TEXT.get(key)
    if value is None:
        value = next((entry for entry in TEXT.values() if key in entry), None)
    template = value[('zh', 'en', 'ru').index(language(lang))] if value else str(key)
    return template.format(**values)
