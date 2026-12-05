'use strict';
const customerStrings = {
  "汽配智询 · 在线客服": [
    "Auto Parts · Customer Support",
    "Автозапчасти · Поддержка"
  ],
  "汽配智询": [
    "Parts Desk",
    "Автозапчасти"
  ],
  "配件咨询 · 用心解答": [
    "Auto parts support",
    "Консультации по запчастям"
  ],
  "选对配件，从问清楚开始。": [
    "Find the right part for your vehicle.",
    "Подберём запчасть для вашего автомобиля."
  ],
  "车型适配、配件编号、报价库存，我们陪您一起核对。": [
    "Ask us about fitment, part numbers, prices and availability.",
    "Поможем проверить совместимость, номер детали, цену и наличие."
  ],
  "咨询前准备": [
    "Before you ask",
    "Что подготовить"
  ],
  "01　车辆品牌与车型": [
    "01　Vehicle make and model",
    "01　Марка и модель автомобиля"
  ],
  "02　年款与发动机型号": [
    "02　Model year and engine",
    "02　Год выпуска и двигатель"
  ],
  "03　配件名称或原厂 OE 编号": [
    "03　Part name or original OE number",
    "03　Название детали или номер OE"
  ],
  "机器人回复供参考，适配及交易信息需人工复核。必要的咨询内容会发送至 DeepSeek。": [
    "The assistant offers guidance. Staff must confirm fitment and sales details. Relevant chat content is sent to DeepSeek.",
    "Ответы бота носят справочный характер. Совместимость и условия продажи уточняет специалист. Необходимая часть переписки передаётся в DeepSeek."
  ],
  "在线客服": [
    "Customer support",
    "Служба поддержки"
  ],
  "公司介绍": [
    "Company",
    "Компания"
  ],
  "产品": [
    "Products",
    "Продукция"
  ],
  "物流": [
    "Logistics",
    "Доставка"
  ],
  "个人主页": [
    "Personal Home",
    "Личный кабинет"
  ],
  "正在连接…": [
    "Connecting…",
    "Подключение…"
  ],
  "新咨询": [
    "New chat",
    "Новый чат"
  ],
  "转人工": [
    "Talk to an agent",
    "Позвать оператора"
  ],
  "您的问题": [
    "Your question",
    "Ваш вопрос"
  ],
  "例如：2020 年款的车型，如何确认刹车片适配？": [
    "How can I check which brake pads fit my 2020 vehicle?",
    "Как проверить, какие колодки подойдут для моей машины 2020 года?"
  ],
  "Enter 发送 · Shift + Enter 换行": [
    "Enter to send · Shift + Enter for a new line",
    "Enter — отправить · Shift + Enter — новая строка"
  ],
  "发送消息 ↗": [
    "Send ↗",
    "Отправить ↗"
  ],
  "发送中…": [
    "Sending…",
    "Отправка…"
  ],
  "机器人接待中": [
    "Chatting with the assistant",
    "Вам отвечает бот"
  ],
  "等待人工接入": [
    "Waiting for an agent",
    "Ожидание оператора"
  ],
  "人工接待中": [
    "Chatting with an agent",
    "Вам отвечает оператор"
  ],
  "咨询已结束": [
    "Chat closed",
    "Чат завершён"
  ],
  "您": [
    "You",
    "Вы"
  ],
  "智能客服": [
    "Assistant",
    "Бот"
  ],
  "人工客服": [
    "Agent",
    "Оператор"
  ],
  "厂家件号": [
    "Manufacturer part number",
    "Артикул производителя"
  ],
  "待核对": [
    "To be confirmed",
    "Уточняется"
  ],
  "复制件号": [
    "Copy part number",
    "Скопировать артикул"
  ],
  "已复制": [
    "Copied",
    "Скопировано"
  ],
  "请选中厂家件号并复制。": [
    "Select the part number and copy it.",
    "Выделите артикул и скопируйте его."
  ],
  "商品详情 ↗": [
    "Product details ↗",
    "Карточка товара ↗"
  ],
  "厂家件号是什么？": [
    "What is the manufacturer part number?",
    "Какой артикул производителя?"
  ],
  "这件适合我的车吗？": [
    "Will this fit my vehicle?",
    "Подойдёт ли эта деталь к моей машине?"
  ],
  "价格和库存能确认吗？": [
    "Can you confirm the price and availability?",
    "Можно уточнить цену и наличие?"
  ],
  "我有一个件号": [
    "I have a part number",
    "У меня есть артикул"
  ],
  "请输入完整厂家件号、SKU 或 OE 号": [
    "Enter the full manufacturer part number, SKU or OE number",
    "Введите полный артикул, SKU или номер OE"
  ],
  "欢迎咨询汽配客服。请提供车型、年款及所需配件；也可以随时申请人工服务。": [
    "Welcome! Tell us your vehicle model, model year and the part you need. You can ask for an agent at any time.",
    "Здравствуйте! Укажите модель автомобиля, год выпуска и нужную запчасть. Вы можете в любой момент пригласить оператора."
  ],
  "已进入人工服务队列，请等待客服接入。": [
    "You’re in the queue. An agent will join this chat.",
    "Вы в очереди. Дождитесь подключения оператора."
  ],
  "此问题已进入人工服务队列，请等待客服接入。": [
    "Your question has been sent to the support queue. Please wait for an agent.",
    "Ваш вопрос передан в очередь поддержки. Дождитесь оператора."
  ],
  "人工客服已接入，将由人工为您回复。": [
    "An agent has joined and will reply here.",
    "Оператор подключился и ответит вам в этом чате."
  ],
  "已恢复机器人服务，您可继续提问。": [
    "The assistant is back. You can continue asking questions.",
    "Бот снова на связи. Можете продолжать задавать вопросы."
  ],
  "本次咨询已结束。感谢您的咨询。": [
    "This chat has ended. Thank you for contacting us.",
    "Чат завершён. Спасибо за обращение."
  ],
  "机器人暂时无法回复，已进入人工服务队列。您可以继续补充问题，等待客服接入。": [
    "The assistant is unavailable. You’re in the queue for an agent and can add details here.",
    "Бот временно недоступен. Вы в очереди к оператору и можете дополнить свой вопрос."
  ],
  "上次机器人回复因服务中断未完成，已进入人工服务队列。": [
    "Service was interrupted before the assistant could reply. You’re in the queue for an agent.",
    "Бот не успел ответить из-за перерыва в работе. Вы в очереди к оператору."
  ],
  "有多个商品对应此编号，请回复所需商品的完整 SKU：": [
    "Several parts match. Send the full SKU of the part you need:",
    "Найдено несколько деталей. Пришлите полный SKU нужной детали:"
  ],
  "目录中未找到与此编号完全匹配的商品，请核对件号或提供完整 SKU。": [
    "No exact match. Check the part number or send the full SKU.",
    "Точного совпадения нет. Проверьте артикул или отправьте полный SKU."
  ],
  "目录中未找到此商品": [
    "Product not found in the catalogue",
    "Товар не найден в каталоге"
  ],
  "商品目录暂不可用": [
    "Catalogue temporarily unavailable",
    "Каталог временно недоступен"
  ],
  "，已进入人工服务队列。": [
    ". You’re in the queue for an agent.",
    ". Вы в очереди к оператору."
  ],
  "商品目录暂不可用，请稍后重试或转人工。": [
    "The catalogue is unavailable. Try again later or contact an agent.",
    "Каталог недоступен. Попробуйте позже или обратитесь к оператору."
  ],
  "连接失败，可重试或新建咨询": [
    "Connection failed. Retry or start a new chat.",
    "Не удалось подключиться. Повторите попытку или начните новый чат."
  ],
  "无法访问此咨询，请重新开始咨询。": [
    "This chat is unavailable. Start a new chat.",
    "Этот чат недоступен. Начните новый чат."
  ],
  "机器人正在回复，请稍后再发送，也可直接转人工。": [
    "The assistant is replying. Please wait or contact an agent.",
    "Бот готовит ответ. Подождите или позовите оператора."
  ],
  "连接失败，请重试。": [
    "Connection failed. Please try again.",
    "Не удалось подключиться. Попробуйте ещё раз."
  ],
  "商品链接中的 ID 无效。": [
    "Invalid product link.",
    "Некорректная ссылка на товар."
  ],
  "请输入 1–4000 字内容及有效请求编号。": [
    "Enter a message of 1–4000 characters.",
    "Введите сообщение длиной от 1 до 4000 символов."
  ],
  "页面安全令牌已失效，请刷新页面。": [
    "Refresh the page and try again.",
    "Обновите страницу и попробуйте ещё раз."
  ]
};
const supportedLanguages = ['zh-CN', 'en', 'ru'];
const languageParam = new URLSearchParams(location.search).get('lang');
const requestedLanguage = languageParam === 'zh' ? 'zh-CN' : languageParam;
const siteLanguage = localStorage.getItem('yx-language') || localStorage.getItem('gd-lang');
let customerLanguage = [requestedLanguage, siteLanguage === 'zh' ? 'zh-CN' : siteLanguage, localStorage.getItem('parts-language')].find(value => supportedLanguages.includes(value)) || 'zh-CN';
function customerText(value) {
  if (customerLanguage === 'zh-CN') return value;
  const index = customerLanguage === 'en' ? 0 : 1;
  if (customerStrings[value]) return customerStrings[value][index];
  const queue = '，已进入人工服务队列。';
  if (value.endsWith(queue)) return customerText(value.slice(0,-queue.length)) + customerText(queue);
  const newline = value.indexOf('\n');
  if (newline > 0 && customerStrings[value.slice(0,newline)]) return customerText(value.slice(0,newline)) + value.slice(newline);
  return value;
}
