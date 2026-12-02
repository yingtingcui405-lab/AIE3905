(() => {
  'use strict';

  const dictionaries = {
    ru: {
      skip: 'Перейти к содержимому', catalogLink: 'Каталог', logisticsLink: 'Логистика',
      staffLink: 'Сотрудникам', customerPortal: 'Кабинет покупателя',
      serviceEyebrow: 'СЕРВИС ДЛЯ ПОКУПАТЕЛЕЙ', serviceTitle: 'Запчасти.<br><em>Ваш кабинет.</em>',
      serviceIntro: 'Ищите товары в актуальном каталоге, сохраняйте детали и адреса, следите за запросами и обновлениями доставки.',
      prototypeNote: 'Запрос не является подтверждённым заказом. Цены, резервирование товара, оплата и синхронизация с перевозчиком не подключены.',
      accountAccess: 'ДОСТУП К АККАУНТУ', signInTitle: 'Войдите, чтобы сохранять активность',
      authHelp: 'Используйте номер телефона в международном формате, например +7 900 000-00-00.',
      signIn: 'Войти', createAccount: 'Создать аккаунт', name: 'Имя', phone: 'Телефон',
      password: 'Пароль', authDisclaimer: 'SMS-подтверждение и вход через соцсети не подключены.',
      accountOverview: 'ОБЗОР АККАУНТА', hello: 'Здравствуйте', signOut: 'Выйти',
      catalogEyebrow: 'АКТУАЛЬНЫЙ КАТАЛОГ', browseParts: 'Подбор запчастей',
      openMainCatalog: 'Открыть основной каталог', searchParts: 'Поиск по названию, SKU или номеру производителя',
      search: 'Найти', inquiryDraft: 'ЧЕРНОВИК ЗАПРОСА', requestQuote: 'Запросить предложение',
      deliveryAddress: 'Адрес доставки', chooseAddress: 'Выберите сохранённый адрес',
      partNumberOrVin: 'Номер OE / VIN (необязательно)', message: 'Комментарий (необязательно)',
      submitInquiry: 'Отправить запрос',
      inquiryNotice: 'Команда проверит запрос. Отправка не подтверждает цену, применимость, наличие или доставку.',
      savedParts: 'СОХРАНЁННЫЕ ДЕТАЛИ', favorites: 'Избранное', activity: 'АКТИВНОСТЬ',
      recentlyViewed: 'Недавно просмотрено', delivery: 'ДОСТАВКА', addresses: 'Сохранённые адреса',
      addressLabel: 'Название адреса', city: 'Город', street: 'Улица и дом', postcode: 'Индекс',
      saveAddress: 'Сохранить адрес', inquiriesShipments: 'ЗАПРОСЫ И ОТПРАВЛЕНИЯ',
      myRequests: 'Мои запросы', manualTrackingNote: 'Статусы доставки вносит сотрудник вручную. Автоматическое отслеживание перевозчиком не подключено.',
      footerNote: 'Сервис аккаунта и запросов', productCode: 'Артикул', manufacturerNumber: 'Номер производителя',
      brand: 'Бренд', price: 'Цена', stock: 'Наличие', priceUnknown: 'по запросу',
      stockUnknown: 'неизвестно', inStock: 'в наличии по каталогу', outOfStock: 'нет в наличии по каталогу',
      addToInquiry: 'Добавить в запрос', added: 'Добавлено', addFavorite: 'В избранное',
      removeFavorite: 'Убрать', openProduct: 'Открыть товар', askProduct: 'Спросить о товаре', noProducts: 'Товары не найдены.',
      searchError: 'Не удалось загрузить каталог. Проверьте доступность основного сайта.',
      signInRequired: 'Войдите или создайте аккаунт, чтобы сохранять товары и отправлять запросы.',
      noItems: 'Добавьте товары из каталога, чтобы подготовить запрос.',
      removeItem: 'Удалить', noAddresses: 'Сохранённых адресов пока нет.',
      defaultAddress: 'Основной', makeDefault: 'Сделать основным', edit: 'Редактировать',
      delete: 'Удалить', addressSaved: 'Адрес сохранён.', addressUpdated: 'Адрес обновлён.',
      addressDeleted: 'Адрес удалён.', addressDefaulted: 'Основной адрес изменён.',
      addressError: 'Не удалось сохранить адрес.', addressLimit: 'Можно сохранить не более 10 адресов.',
      chooseAddressFirst: 'Сначала добавьте и выберите адрес доставки.',
      inquirySent: 'Запрос отправлен на проверку. Это ещё не подтверждённый заказ.',
      inquiryError: 'Не удалось отправить запрос.', noRequests: 'Пока нет запросов.',
      requestRef: 'Запрос', status_new: 'Новый', status_review: 'На проверке',
      status_quoted: 'Ожидает ответа покупателя', status_confirmed: 'Подтверждён',
      status_declined: 'Отклонён', status_closed: 'Закрыт', shipment: 'Отправление',
      noTracking: 'Сотрудник ещё не добавил данные отслеживания.',
      trackingStatus_label_created: 'Создана накладная', trackingStatus_in_transit: 'В пути',
      trackingStatus_customs_clearance: 'Таможенное оформление',
      trackingStatus_arrived_at_warehouse: 'Прибыло на склад',
      trackingStatus_out_for_delivery: 'Передано на доставку',
      trackingStatus_delivered: 'Доставлено', trackingStatus_exception: 'Требуется проверка',
      recentEmpty: 'Здесь появятся просмотренные товары.', favoritesEmpty: 'Избранных товаров пока нет.',
      savedProductsUnavailable: 'Часть сохранённых товаров больше недоступна в каталоге.',
      staffEyebrow: 'РАБОЧЕЕ МЕСТО СОТРУДНИКА', staffTitle: 'Проверка<br><em>запросов.</em>',
      staffIntro: 'Проверяйте запросы по отделам, фиксируйте проверки и вручную обновляйте статусы отправлений.',
      staffBoundary: 'Результаты проверки сохраняются в рабочем месте. Запрос не создаёт продажу, резервирование, платёж или бронирование перевозки.',
      staffAccess: 'ДОСТУП СОТРУДНИКА', staffSignIn: 'Войдите в рабочее место',
      staffLoginHelp: 'Аккаунты создаёт оператор сервиса. Паролей по умолчанию нет.',
      username: 'Имя пользователя', staffWorkspace: 'РАБОЧЕЕ МЕСТО', welcomeStaff: 'Здравствуйте',
      totalRequests: 'Всего запросов', newRequests: 'Новые', inReview: 'На проверке',
      quoted: 'Ожидают покупателя', confirmed: 'Подтверждены', requestQueue: 'ОЧЕРЕДЬ ЗАПРОСОВ',
      requests: 'Запросы', searchRequests: 'Поиск по номеру, городу или SKU',
      allStatuses: 'Все статусы', filter: 'Фильтр', selectRequest: 'Выберите запрос для проверки.',
      staffFooter: 'Роли ограничиваются на сервере', total: 'Всего', contact: 'Контакт',
      destination: 'Город доставки', items: 'Товары', customerNote: 'Сообщение покупателя',
      staffNote: 'Заметка сотрудника', saveReview: 'Сохранить проверку',
      check_fitment: 'Проверена применимость', check_stock: 'Проверено наличие',
      check_price: 'Проверена цена', check_shipping: 'Проверена доставка',
      check_origin: 'Проверено происхождение и экспорт',
      role_inquiry: 'Координатор запросов', role_procurement: 'Закупки',
      role_logistics: 'Логистика', role_manager: 'Руководитель',
      statusLabel: 'Статус запроса', updateStatus: 'Обновить статус',
      trackingTitle: 'Данные отправления', carrier: 'Перевозчик', trackingNumber: 'Номер отправления',
      trackingStatus: 'Статус доставки', trackingNote: 'Комментарий к обновлению',
      saveTracking: 'Сохранить данные доставки', saved: 'Изменения сохранены.',
      staffError: 'Не удалось загрузить рабочее место.', noStaffRequests: 'Запросов не найдено.',
      tracking_label_created: 'Накладная создана', tracking_in_transit: 'В пути',
      tracking_customs_clearance: 'Таможенное оформление', tracking_arrived_at_warehouse: 'Прибыло на склад',
      tracking_out_for_delivery: 'Передано на доставку', tracking_delivered: 'Доставлено',
      tracking_exception: 'Требуется проверка', date: 'Дата', quantity: 'Количество',
      reviewHistory: 'История изменений', noHistory: 'Изменений пока нет.'
    },
    en: {
      skip: 'Skip to content', catalogLink: 'Catalogue', logisticsLink: 'Logistics',
      staffLink: 'Staff', customerPortal: 'Customer portal',
      serviceEyebrow: 'CUSTOMER SERVICE', serviceTitle: 'Your parts.<br><em>Your account.</em>',
      serviceIntro: 'Browse the live catalogue, save parts and delivery addresses, and follow inquiry and shipment updates in one place.',
      prototypeNote: 'An inquiry is not a confirmed order. Prices, stock reservations, payments and carrier synchronization are not enabled.',
      accountAccess: 'ACCOUNT ACCESS', signInTitle: 'Sign in to save your activity',
      authHelp: 'Use your phone number in international format, for example +7 900 000-00-00.',
      signIn: 'Sign in', createAccount: 'Create account', name: 'Name', phone: 'Phone',
      password: 'Password', authDisclaimer: 'SMS verification and social sign-in are not connected.',
      accountOverview: 'ACCOUNT OVERVIEW', hello: 'Hello', signOut: 'Sign out',
      catalogEyebrow: 'LIVE CATALOGUE', browseParts: 'Browse parts',
      openMainCatalog: 'Open main catalogue', searchParts: 'Search name, SKU or manufacturer number',
      search: 'Search', inquiryDraft: 'INQUIRY DRAFT', requestQuote: 'Request a quotation',
      deliveryAddress: 'Delivery address', chooseAddress: 'Choose a saved address',
      partNumberOrVin: 'OE number / VIN (optional)', message: 'Message (optional)',
      submitInquiry: 'Submit inquiry',
      inquiryNotice: 'The team will review your request. Submission does not confirm price, fitment, availability or shipment.',
      savedParts: 'SAVED PARTS', favorites: 'Favourites', activity: 'ACTIVITY',
      recentlyViewed: 'Recently viewed', delivery: 'DELIVERY', addresses: 'Saved addresses',
      addressLabel: 'Address label', city: 'City', street: 'Street and building', postcode: 'Postal code',
      saveAddress: 'Save address', inquiriesShipments: 'INQUIRIES & SHIPMENTS',
      myRequests: 'My requests', manualTrackingNote: 'Shipment updates are entered by staff. Automatic carrier tracking is not connected.',
      footerNote: 'Account and inquiry service', productCode: 'SKU', manufacturerNumber: 'Manufacturer part no.',
      brand: 'Brand', price: 'Price', stock: 'Availability', priceUnknown: 'on request',
      stockUnknown: 'unknown', inStock: 'catalogue: in stock', outOfStock: 'catalogue: out of stock',
      addToInquiry: 'Add to inquiry', added: 'Added', addFavorite: 'Save favourite',
      removeFavorite: 'Remove', openProduct: 'Open product', askProduct: 'Ask about this part', noProducts: 'No matching products.',
      searchError: 'Could not load the catalogue. Check that the main site is available.',
      signInRequired: 'Sign in or create an account to save products and submit inquiries.',
      noItems: 'Add catalogue products to prepare an inquiry.',
      removeItem: 'Remove', noAddresses: 'No saved addresses yet.',
      defaultAddress: 'Default', makeDefault: 'Make default', edit: 'Edit',
      delete: 'Delete', addressSaved: 'Address saved.', addressUpdated: 'Address updated.',
      addressDeleted: 'Address deleted.', addressDefaulted: 'Default address updated.',
      addressError: 'Could not save the address.', addressLimit: 'You can save up to 10 addresses.',
      chooseAddressFirst: 'Add and select a delivery address first.',
      inquirySent: 'Inquiry submitted for review. It is not a confirmed order.',
      inquiryError: 'Could not submit the inquiry.', noRequests: 'No inquiries yet.',
      requestRef: 'Inquiry', status_new: 'New', status_review: 'In review',
      status_quoted: 'Awaiting customer', status_confirmed: 'Confirmed',
      status_declined: 'Declined', status_closed: 'Closed', shipment: 'Shipment',
      noTracking: 'Staff have not added tracking details yet.',
      trackingStatus_label_created: 'Label created', trackingStatus_in_transit: 'In transit',
      trackingStatus_customs_clearance: 'Customs clearance',
      trackingStatus_arrived_at_warehouse: 'Arrived at warehouse',
      trackingStatus_out_for_delivery: 'Out for delivery',
      trackingStatus_delivered: 'Delivered', trackingStatus_exception: 'Needs review',
      recentEmpty: 'Recently viewed products will appear here.', favoritesEmpty: 'No favourites saved yet.',
      savedProductsUnavailable: 'Some saved products are no longer available in the catalogue.',
      staffEyebrow: 'STAFF WORKSPACE', staffTitle: 'Inquiry<br><em>review.</em>',
      staffIntro: 'Review requests by department, record checks and update manually maintained shipment progress.',
      staffBoundary: 'Review results are saved in this workspace. A request does not create a sale, inventory reservation, payment or carrier booking.',
      staffAccess: 'STAFF ACCESS', staffSignIn: 'Sign in to your workspace',
      staffLoginHelp: 'Accounts are provisioned by the service operator. There are no default staff passwords.',
      username: 'Username', staffWorkspace: 'STAFF WORKSPACE', welcomeStaff: 'Welcome',
      totalRequests: 'Total requests', newRequests: 'New', inReview: 'In review',
      quoted: 'Awaiting customer', confirmed: 'Confirmed', requestQueue: 'REQUEST QUEUE',
      requests: 'Requests', searchRequests: 'Search reference, city or SKU',
      allStatuses: 'All statuses', filter: 'Filter', selectRequest: 'Select a request to review.',
      staffFooter: 'Roles are enforced on the server', total: 'Total', contact: 'Contact',
      destination: 'Destination', items: 'Items', customerNote: 'Customer message',
      staffNote: 'Staff note', saveReview: 'Save review',
      check_fitment: 'Fitment checked', check_stock: 'Availability checked',
      check_price: 'Price checked', check_shipping: 'Shipping checked',
      check_origin: 'Origin and export checked',
      role_inquiry: 'Inquiry coordinator', role_procurement: 'Procurement',
      role_logistics: 'Logistics', role_manager: 'Manager',
      statusLabel: 'Inquiry status', updateStatus: 'Update status',
      trackingTitle: 'Shipment details', carrier: 'Carrier', trackingNumber: 'Tracking number',
      trackingStatus: 'Shipment status', trackingNote: 'Update note',
      saveTracking: 'Save shipment update', saved: 'Changes saved.',
      staffError: 'Could not load the staff workspace.', noStaffRequests: 'No requests found.',
      tracking_label_created: 'Label created', tracking_in_transit: 'In transit',
      tracking_customs_clearance: 'Customs clearance', tracking_arrived_at_warehouse: 'Arrived at warehouse',
      tracking_out_for_delivery: 'Out for delivery', tracking_delivered: 'Delivered',
      tracking_exception: 'Needs review', date: 'Date', quantity: 'Quantity',
      reviewHistory: 'Review history', noHistory: 'No changes recorded yet.'
    },
    zh: {
      skip: '跳到正文', catalogLink: '商品目录', logisticsLink: '物流', staffLink: '员工入口',
      customerPortal: '顾客中心', serviceEyebrow: '顾客服务',
      serviceTitle: '查找配件。<br><em>管理账户。</em>',
      serviceIntro: '浏览实时商品目录，收藏商品和收货地址，并查看询价处理及物流状态更新。',
      prototypeNote: '询价不等于订单确认。当前不提供确定价格、库存预留、付款或承运商自动同步。',
      accountAccess: '账户登录', signInTitle: '登录后保存你的操作',
      authHelp: '请使用国际格式手机号，例如 +7 900 000-00-00。',
      signIn: '登录', createAccount: '创建账户', name: '姓名', phone: '手机号',
      password: '密码', authDisclaimer: '暂未接入短信验证或第三方登录。',
      accountOverview: '账户概览', hello: '你好', signOut: '退出登录',
      catalogEyebrow: '实时商品目录', browseParts: '查找配件',
      openMainCatalog: '打开主商品目录', searchParts: '搜索名称、SKU 或厂家件号',
      search: '搜索', inquiryDraft: '询价清单', requestQuote: '提交询价',
      deliveryAddress: '收货地址', chooseAddress: '选择已保存的地址',
      partNumberOrVin: 'OE 件号 / VIN（选填）', message: '留言（选填）',
      submitInquiry: '提交询价',
      inquiryNotice: '团队将审核询价。提交不代表价格、适配、库存或运输已经确认。',
      savedParts: '已收藏商品', favorites: '我的收藏', activity: '浏览记录',
      recentlyViewed: '最近浏览', delivery: '收货信息', addresses: '我的地址',
      addressLabel: '地址名称', city: '城市', street: '街道和门牌', postcode: '邮政编码',
      saveAddress: '保存地址', inquiriesShipments: '询价与物流',
      myRequests: '我的询价', manualTrackingNote: '物流状态由员工手动更新，尚未接入承运商自动跟踪。',
      footerNote: '账户与询价服务', productCode: 'SKU', manufacturerNumber: '厂家件号',
      brand: '品牌', price: '价格', stock: '库存', priceUnknown: '需询价确认',
      stockUnknown: '未知', inStock: '目录显示有货', outOfStock: '目录显示无货',
      addToInquiry: '加入询价', added: '已加入', addFavorite: '收藏',
      removeFavorite: '取消收藏', openProduct: '查看商品', askProduct: '咨询这件商品', noProducts: '没有找到匹配商品。',
      searchError: '无法加载商品目录，请检查主站服务是否运行。',
      signInRequired: '登录或创建账户后即可收藏商品并提交询价。',
      noItems: '请从商品目录添加商品后再提交询价。',
      removeItem: '移除', noAddresses: '尚未保存收货地址。',
      defaultAddress: '默认', makeDefault: '设为默认', edit: '编辑',
      delete: '删除', addressSaved: '地址已保存。', addressUpdated: '地址已更新。',
      addressDeleted: '地址已删除。', addressDefaulted: '默认地址已更新。',
      addressError: '无法保存地址。', addressLimit: '最多可保存 10 个地址。',
      chooseAddressFirst: '请先添加并选择一个收货地址。',
      inquirySent: '询价已提交，等待员工审核；这不是已确认订单。',
      inquiryError: '无法提交询价。', noRequests: '暂时没有询价。',
      requestRef: '询价单', status_new: '新建', status_review: '审核中',
      status_quoted: '等待客户确认', status_confirmed: '已确认',
      status_declined: '已拒绝', status_closed: '已关闭', shipment: '物流信息',
      noTracking: '员工尚未添加物流单号。',
      trackingStatus_label_created: '已创建运单', trackingStatus_in_transit: '运输中',
      trackingStatus_customs_clearance: '清关中',
      trackingStatus_arrived_at_warehouse: '已到达仓库',
      trackingStatus_out_for_delivery: '派送中',
      trackingStatus_delivered: '已送达', trackingStatus_exception: '需要核实',
      recentEmpty: '最近浏览的商品会显示在这里。', favoritesEmpty: '还没有收藏商品。',
      savedProductsUnavailable: '部分收藏商品已不在当前目录中。',
      staffEyebrow: '员工工作台', staffTitle: '询价审核<br><em>工作台。</em>',
      staffIntro: '按部门查看询价，记录核验结果并手动更新物流进度。',
      staffBoundary: '审核结果保存在工作台；询价不会自动生成销售单、预留库存、收款或预约运输。',
      staffAccess: '员工登录', staffSignIn: '登录员工工作台',
      staffLoginHelp: '员工账户由服务管理员创建，没有默认密码。',
      username: '用户名', staffWorkspace: '员工工作台', welcomeStaff: '欢迎',
      totalRequests: '询价总数', newRequests: '新询价', inReview: '审核中',
      quoted: '待客户确认', confirmed: '已确认', requestQueue: '询价队列',
      requests: '询价单', searchRequests: '搜索编号、城市或 SKU',
      allStatuses: '全部状态', filter: '筛选', selectRequest: '选择一条询价查看详情。',
      staffFooter: '员工权限由服务端校验', total: '合计', contact: '联系人',
      destination: '收货城市', items: '商品', customerNote: '客户留言',
      staffNote: '员工备注', saveReview: '保存审核记录',
      check_fitment: '已核实适配性', check_stock: '已核实库存',
      check_price: '已核实价格', check_shipping: '已核实运输',
      check_origin: '已核实产地与出口要求',
      role_inquiry: '询价协调', role_procurement: '采购审核',
      role_logistics: '物流', role_manager: '主管',
      statusLabel: '询价状态', updateStatus: '更新状态',
      trackingTitle: '物流信息', carrier: '承运商', trackingNumber: '运单号',
      trackingStatus: '物流状态', trackingNote: '更新说明',
      saveTracking: '保存物流更新', saved: '修改已保存。',
      staffError: '无法加载员工工作台。', noStaffRequests: '没有找到询价。',
      tracking_label_created: '已创建运单', tracking_in_transit: '运输中',
      tracking_customs_clearance: '清关中', tracking_arrived_at_warehouse: '已到达仓库',
      tracking_out_for_delivery: '派送中', tracking_delivered: '已送达',
      tracking_exception: '需要核实', date: '日期', quantity: '数量',
      reviewHistory: '审核记录', noHistory: '暂无修改记录。'
    }
  };

  dictionaries.ru.logisticsPageTitle = 'Логистика и доставка';
  dictionaries.en.logisticsPageTitle = 'Logistics and delivery';
  dictionaries.zh.logisticsPageTitle = '物流与运输';
  for (const [code, entries] of Object.entries({
    zh:{companyLink:'公司介绍',siteLogistics:'物流',navLabel:'主导航',languageLabel:'语言',paginationLabel:'商品分页',accountBrand:'账户与询价',staffBrand:'员工工作台',logisticsBrand:'物流与运输',warehouseAreaEye:'GD-STAR / 10 个配送地区',globalFlowEye:'GD-STAR / 全球物流',orderDeliveryEye:'询价 / 运输'},
    ru:{companyLink:'О компании',siteLogistics:'Логистика',navLabel:'Основная навигация',languageLabel:'Язык',paginationLabel:'Страницы каталога',accountBrand:'КАБИНЕТ И ЗАПРОСЫ',staffBrand:'РАБОЧЕЕ МЕСТО',logisticsBrand:'ЛОГИСТИКА И ДОСТАВКА',warehouseAreaEye:'GD-STAR / 10 РАЙОНОВ ДОСТАВКИ',globalFlowEye:'GD-STAR / МЕЖДУНАРОДНЫЕ МАРШРУТЫ',orderDeliveryEye:'ЗАПРОС / ДОСТАВКА'},
    en:{companyLink:'Company',siteLogistics:'Logistics',navLabel:'Main navigation',languageLabel:'Language',paginationLabel:'Catalog pages',accountBrand:'ACCOUNT & INQUIRIES',staffBrand:'STAFF WORKSPACE',logisticsBrand:'LOGISTICS & DELIVERY',warehouseAreaEye:'GD-STAR / 10 DISTRIBUTION AREAS',globalFlowEye:'GD-STAR / GLOBAL FLOW',orderDeliveryEye:'INQUIRY / DELIVERY'}
  })) Object.assign(dictionaries[code], entries);
  window.YX_CONTENT = dictionaries;

  const languageParam = new URLSearchParams(location.search).get('lang');
  let language = ['ru', 'zh', 'en'].includes(languageParam)
    ? languageParam
    : readSavedLanguage();
  if (!['ru', 'zh', 'en'].includes(language)) language = 'ru';
  let csrfToken = '';
  let customer = null;
  let profile = null;
  let orders = [];
  let products = [];
  let favoriteProducts = [];
  let recentProducts = [];
  let quoteItems = [];
  let catalogPage = 1, catalogSearch = '', catalogPagination = null, catalogSequence = 0;
  const DRAFT_KEY = 'gdstar-account-draft-v1', HANDOFF_KEY = 'gdstar-rfq-handoff-v1';
  let inquiryDraft = readJSON(DRAFT_KEY, {items: [], sources: []});
  function readJSON(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
  function saveDraft() {
    inquiryDraft.items = quoteItems.map(({product_id, quantity}) => ({product_id, quantity}));
    const form = document.querySelector('#quote-form');
    if (form) {const fields = Object.fromEntries(new FormData(form)); if (!fields.addressId && !profile && inquiryDraft.fields?.addressId) fields.addressId = inquiryDraft.fields.addressId; inquiryDraft.fields = fields;}
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(inquiryDraft)); } catch { /* Keep the in-memory draft. */ }
  }
  function productName(product) { return product.names?.[language] || product.names?.en || product.name || product.sku; }
  function localValue(value) { return typeof value === 'object' && value ? value[language] || value.en || '' : value || ''; }
  async function restoreDraft() {
    const handoff = readJSON(HANDOFF_KEY, null);
    const rows = new Map((inquiryDraft.items || []).map(row => [row.product_id, row]));
    if (handoff?.id && !(inquiryDraft.sources || []).some(source => source.id === handoff.id)) {
      for (const row of handoff.items || []) if (typeof row.product_id === 'string' && Number.isInteger(row.quantity) && row.quantity > 0 && row.quantity <= 100000) rows.set(row.product_id, row);
      inquiryDraft.sources = [...(inquiryDraft.sources || []), handoff];
    }
    const available = await loadProductDetails([...rows.keys()].slice(0, 50));
    quoteItems = [...rows.values()].slice(0, 50).map(row => ({...row, product: available.find(p => p.product_id === row.product_id) || {product_id: row.product_id, sku: row.product_id, unavailable: true}}));
    // Missing products remain visible in the draft; only explicit removal can discard them.
    const form = $('#quote-form');
    for (const [key, value] of Object.entries(inquiryDraft.fields || {})) {
      const control = form?.elements.namedItem(key); if (control) control.value = value;
    }
    renderQuote();
    saveDraft();
    if (quoteItems.length && !customer) setNotice($('#auth-status'), t('signInRequired'));
  }
  function acknowledgeSubmission(submitted, requestId) {
    const receiptKey = 'gdstar-rfq-applied-' + requestId;
    if (!localStorage.getItem(receiptKey)) {
      for (const sourceKey of new Set((inquiryDraft.sources || []).map(source => source.sourceKey).filter(key => key === 'gd-real-rfq' || key === 'gd-rfq'))) {
        const original = readJSON(sourceKey, []);
        const remaining = original.map(row => {
          const sent = submitted.find(item => item.product_id === row.product_id);
          return sent ? {...row, quantity: Math.max(0, row.quantity - sent.quantity)} : row;
        }).filter(row => row.quantity > 0);
        localStorage.setItem(sourceKey, JSON.stringify(remaining));
      }
      localStorage.setItem(receiptKey, '1');
    }
    const pending = readJSON(HANDOFF_KEY, null);
    if ((inquiryDraft.sources || []).some(source => source.id === pending?.id)) localStorage.removeItem(HANDOFF_KEY);
    inquiryDraft = {items: [], sources: []};
    localStorage.removeItem(DRAFT_KEY);
    window.dispatchEvent(new Event('gd:lists'));
  }
  let staffSession = null;
  let staffOrders = [];
  let selectedOrderId = '';
  const page = document.body.dataset.page;
  const t = key => dictionaries[language][key] || dictionaries.en[key] || key;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function readSavedLanguage() {
    try {
      return localStorage.getItem('yx-language') || localStorage.getItem('gd-lang') || 'ru';
    } catch (error) {
      console.error('Unable to read the saved language preference.', error);
      return 'ru';
    }
  }

  async function api(path, options = {}) {
    const headers = {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    };
    if (options.method && options.method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;
    const endpoint = path.startsWith('/api/catalog/') ? path : path.replace(/^\/api\//, '/api/orders/');
    const response = await fetch(endpoint, { ...options, headers, credentials: 'same-origin' });
    const payload = await response.json();
    if (!response.ok) {
      const originalMessage = payload.error?.message || payload.error?.code || payload.error || `HTTP ${response.status}`;
      const messages = {
        auth:['账号或密码不正确，请检查后重试。','Неверный логин или пароль. Проверьте и повторите.','Incorrect account or password. Please check and retry.'],
        login:['请先登录后继续。','Войдите, чтобы продолжить.','Please sign in to continue.'],
        permission:['当前账户无权执行此操作，或会话已过期，请重新登录。','Недостаточно прав или сессия устарела. Войдите снова.','This account cannot perform the action, or the session expired. Please sign in again.'],
        limit:['请求过于频繁，请稍后重试。','Слишком много запросов. Повторите позже.','Too many requests. Please retry later.'],
        account:['此手机号码已有账户，请直接登录。','Для этого телефона уже есть аккаунт. Войдите.','An account already exists for this phone. Please sign in.'],
        phone:['请填写带国家区号的有效手机号码，例如 +7 900 000 00 00。','Введите телефон с кодом страны, например +7 900 000 00 00.','Enter a valid international phone number, for example +7 900 000 00 00.'],
        password:['密码需为 8–256 个字符。','Пароль должен содержать 8–256 символов.','Password must contain 8–256 characters.'],
        checks:['请先完成全部部门审核，再推进询价状态。','Завершите все проверки отделов перед сменой статуса.','Complete all departmental checks before advancing the inquiry.'],
        unavailable:['商品或记录已不可用，请刷新并核对清单。','Товар или запись недоступны. Обновите и проверьте список.','The product or record is unavailable. Refresh and review your list.'],
        invalid:['请检查填写内容及数量，然后重试。','Проверьте данные и количество, затем повторите.','Check the entered details and quantities, then retry.'],
        failed:['服务暂时不可用，资料已保留，请稍后重试。','Сервис временно недоступен. Черновик сохранён; повторите позже.','Service temporarily unavailable. Your draft is retained; please retry.']
      };
      let key = response.status === 429 ? 'limit' : response.status === 403 ? 'permission' : response.status === 401 ? 'login' : response.status === 404 ? 'unavailable' : response.status < 500 ? 'invalid' : 'failed';
      if (/password is incorrect/.test(originalMessage)) key='auth';
      else if (/phone number already exists/.test(originalMessage)) key='account';
      else if (/phone number in international|valid international phone/.test(originalMessage)) key='phone';
      else if (/Password must contain/.test(originalMessage)) key='password';
      else if (/all five verification/.test(originalMessage)) key='checks';
      else if (/no longer available/.test(originalMessage)) key='unavailable';
      const error = new Error(messages[key][{zh:0,ru:1,en:2}[language]]);
      error.originalMessage = originalMessage;
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  async function ensureMapCustomer() {
    if (customer) return customer;
    const session = await api('/api/session');
    if (!session.authenticated || session.accountType !== 'customer') {
      const error = new Error(t('signInRequired'));
      error.status = 401;
      throw error;
    }
    csrfToken = session.csrfToken || '';
    const result = await api('/api/profile');
    customer = {
      id: result.profile.id,
      phone: result.profile.phone,
      displayName: result.profile.display_name
    };
    return customer;
  }

  async function saveMapAddress(address) {
    await ensureMapCustomer();
    const result = await api('/api/addresses', {
      method: 'POST',
      body: JSON.stringify(address)
    });
    if (page === 'customer') await loadProfile();
    return result.address;
  }

  window.OrdersMapBridge = {
    saveAddress: saveMapAddress,
    async useAddress(address) {
      const saved = await saveMapAddress(address);
      try {
        localStorage.setItem('orders-pending-address', saved.id);
      } catch (error) {
        console.error('Unable to keep the selected address for the inquiry form.', error);
      }
      if (page === 'customer') {
        const select = $('#quote-form select[name="addressId"]');
        if (select) select.value = saved.id;
        $('#quote-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.location.href = '/account?view=inquiry&lang=' + language + '#quote-form';
      }
      return saved;
    }
  };

  function element(tag, className = '', value = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value) node.textContent = value;
    return node;
  }

  function setNotice(node, message, error = false) {
    node.textContent = message;
    node.classList.toggle('is-error', error);
    const key = Object.keys(dictionaries[language]).sort((a,b) => t(b).length-t(a).length).find(key => message && typeof t(key) === 'string' && message.startsWith(t(key)));
    node.dataset.noticeKey = key || '';
    node.dataset.noticeSuffix = key ? message.slice(t(key).length) : '';
    node.dataset.noticeLanguage = language;
  }

  function localDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(
      language === 'zh' ? 'zh-CN' : language === 'en' ? 'en-US' : 'ru-RU'
    );
  }

  function translateStatic() {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    $$('[data-i18n]').forEach(node => {
      node.innerHTML = t(node.dataset.i18n);
    });
    $$('[data-i18n-placeholder]').forEach(node => {
      node.placeholder = t(node.dataset.i18nPlaceholder);
    });
    $$('[data-i18n-aria]').forEach(node => {
      node.setAttribute('aria-label', t(node.dataset.i18nAria));
    });
    $$('[data-language]').forEach(button => {
      button.classList.toggle('is-active', button.dataset.language === language);
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    $$('.notice').forEach(node => {
      if (node.dataset.noticeKey) node.textContent = t(node.dataset.noticeKey) + (node.dataset.noticeSuffix || '');
      else if (node.dataset.noticeLanguage && node.dataset.noticeLanguage !== language) node.textContent = '';
    });
    document.title = page === 'staff'
      ? `GD-STAR · ${t('staffWorkspace')}`
      : page === 'logistics' ? `GD-STAR · ${t('logisticsPageTitle')}` : `GD-STAR · ${t('accountOverview')}`;
  }

  function setLanguage(nextLanguage) {
    if (!['ru', 'zh', 'en'].includes(nextLanguage)) return;
    language = nextLanguage;
    const address = new URL(location.href); address.searchParams.set('lang', language); history.replaceState(null, '', address);
    try {
      localStorage.setItem('yx-language', language);
      localStorage.setItem('gd-lang', language);
    } catch (error) {
      console.error('Unable to save the language preference.', error);
    }
    translateStatic();
    if (page === 'customer') {
      setAuthMode($('#auth-form').dataset.mode || 'login');
      renderProducts(products, $('#product-results'));
      renderPagination();
      renderSavedProducts(favoriteProducts, $('#favorites-list'), 'favoritesEmpty', true);
      renderSavedProducts(recentProducts, $('#recent-list'), 'recentEmpty');
      renderAddresses();
      renderQuote();
      renderOrders();
    } else if (staffSession) {
      renderStaffOrders();
      if (selectedOrderId) renderStaffDetail(staffOrders.find(order => order.id === selectedOrderId));
    }
    window.dispatchEvent(new CustomEvent('gd:language', { detail: { language } }));
    window.dispatchEvent(new CustomEvent('yx:language', { detail: { language } }));
  }

  window.addEventListener('orders:translations-ready', () => {
    translateStatic();
    window.dispatchEvent(new CustomEvent('gd:language', { detail: { language } }));
  });

  $$('[data-language]').forEach(button => {
    button.addEventListener('click', () => setLanguage(button.dataset.language));
  });
  translateStatic();

  function renderPagination() {
    const container = $('#catalog-pagination');
    if (!container) return;
    container.replaceChildren();
    if (!catalogPagination?.pages) return;
    const labels = {zh: ['上一页', '下一页', '页'], ru: ['Назад', 'Далее', 'Страница'], en: ['Previous', 'Next', 'Page']}[language];
    for (const [label, target] of [[labels[0], catalogPage - 1], [labels[1], catalogPage + 1]]) {
      const button = element('button', 'button button-outline', label);
      button.type = 'button'; button.disabled = target < 1 || target > catalogPagination.pages;
      button.addEventListener('click', () => loadCatalog(catalogSearch, target));
      container.append(button);
      if (target < catalogPage) container.append(element('span', '', `${labels[2]} ${catalogPage} / ${catalogPagination.pages} · ${catalogPagination.total}`));
    }
  }
  async function loadCatalog(search = '', requestedPage = 1) {
    const status = $('#catalog-status'), sequence = ++catalogSequence;
    status.textContent = '';
    try {
      const params = new URLSearchParams({ q: search, page: String(requestedPage), page_size: '12', sort: 'relevance' });
      const response = await api(`/api/catalog/products?${params}`);
      if (sequence !== catalogSequence) return;
      catalogPage = requestedPage; catalogSearch = search;
      catalogPagination = response.data.pagination;
      products = response.data.items || [];
      renderProducts(products, $('#product-results'));
      renderPagination();
    } catch (error) {
      if (sequence !== catalogSequence) return;
      console.error('Unable to load the live catalogue.', error);
      setNotice(status, t('searchError'), true);
    }
  }

  function productCard(product) {
    const card = element('article', 'product-card');
    const media = [product.main_image, ...(product.images || []), ...(product.image_fallbacks || [])].filter((photo, index, list) =>
      photo && list.findIndex(candidate => candidate?.url === photo.url) === index &&
      photo.photo_verified === true && ['product_photo', 'packaging_photo', 'detail_photo'].includes(photo.media_type) &&
      /^\/(?:assets\/catalog\/gallery\/[a-f0-9]{64}\.(?:webp|jpg|jpeg|png)|media\/[a-f0-9]{64}\/(?:original|thumb|small|medium|large))$/.test(photo.url) &&
      (photo.scope === 'sku' ? photo.actual_brand === product.brand && photo.actual_mpn === product.manufacturer_part_number : photo.scope === 'reference' && photo.difference_zh && photo.difference_ru));
    const figure = element('figure', 'product-photo');
    const caption = element('figcaption', 'product-photo-caption');
    const img = document.createElement('img');
    img.className = 'product-image'; img.loading = 'lazy'; img.decoding = 'async';
    let imageIndex = 0;
    const showPhoto = () => {
      const photo = media[imageIndex++];
      if (!photo) { img.remove(); caption.textContent = {zh: '暂无可用实拍照片', ru: 'Проверенное фото пока недоступно', en: 'Verified photograph unavailable'}[language]; return; }
      const label = photo.scope === 'reference' ? {zh: '同类实拍参考 · 非本型号', ru: 'Фото аналогичной детали · не этой модели', en: 'Reference photograph · not this model'}[language] : {zh: '对应件号实拍', ru: 'Фото указанной детали', en: 'Exact part photograph'}[language];
      const actual = [photo.actual_brand, photo.actual_mpn].map(value => value === '未核实' ? {zh: '未核实', ru: 'Не подтверждено', en: 'Unverified'}[language] : value).filter(Boolean).join(' · ');
      img.alt = `${label}: ${actual}`; caption.replaceChildren(element('strong', '', `${label} · ${actual}`));
      const details = element('details', 'photo-provenance');
      details.append(element('summary', '', {zh:'图片说明与来源',ru:'Описание и источник фото',en:'Photo details and source'}[language]));
      if (photo.scope === 'reference') details.append(element('p', '', localValue({zh: photo.difference_zh, ru: photo.difference_ru, en: photo.difference_en || 'Reference only. Dimensions, finish, side, interfaces and packaging may differ. Select using the listed part number and specifications.'})));
      const credit = String(photo.credit || '').split(' · ').filter(part => !/[\u4e00-\u9fff]|без изменений|исходная фотография|полный кадр/.test(part)).join(' · ');
      details.append(element('p', '', credit));
      for (const [raw, text] of [[localValue(photo.source), {zh:'原始来源',ru:'Источник',en:'Source'}[language]], [photo.license_url, photo.license]]) {
        try { const url = new URL(raw, location.origin); if (!['https:', 'http:'].includes(url.protocol)) continue;
          const link = element('a', '', text); link.href = url.href; link.target='_blank'; link.rel='noopener noreferrer'; details.append(link, document.createTextNode(' · '));
        } catch { /* No fabricated provenance link. */ }
      }
      caption.append(details); img.src = photo.url;
    };
    img.addEventListener('error', showPhoto);
    figure.append(img, caption); showPhoto(); card.append(figure);
    const identity = element('div', 'product-identity');
    identity.append(element('p', 'product-brand', product.brand || t('brand')));
    const title = element('h4', 'product-name', productName(product));
    identity.append(title);
    identity.append(element('p', 'product-code', `${t('productCode')}: ${product.sku}`));
    if (product.manufacturer_part_number) {
      identity.append(element('p', 'product-code', `${t('manufacturerNumber')}: ${product.manufacturer_part_number}`));
    }
    const priceValue = product.price?.amount != null ? `${product.price.amount} ${product.price.currency || ''}` : t('priceUnknown');
    const stockValue = product.availability?.stock_status === 'in_stock'
      ? t('inStock')
      : product.availability?.stock_status === 'out_of_stock' ? t('outOfStock') : t('stockUnknown');
    const facts = element('div', 'product-facts');
    facts.append(
      element('span', '', `${t('price')}: ${priceValue}`),
      element('span', '', `${t('stock')}: ${stockValue}`)
    );
    const actions = element('div', 'product-actions');
    const link = element('a', 'text-action', t('openProduct'));
    link.href = `/product.html?id=${encodeURIComponent(product.product_id)}&lang=${language}`;
    link.addEventListener('click', async event => {
      event.preventDefault();
      await recordRecent(product.product_id);
      location.assign(link.href);
    });
    const add = element('button', 'text-action', t('addToInquiry'));
    add.type = 'button';
    add.addEventListener('click', () => {
      const existing = quoteItems.find(item => item.product_id === product.product_id);
      if (!existing) quoteItems.push({ product_id: product.product_id, quantity: 1, product });
      renderQuote();
      $('#quote-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    const favorite = element('button', 'icon-action', '♡');
    favorite.type = 'button';
    favorite.setAttribute('aria-label', t('addFavorite'));
    favorite.title = t('addFavorite');
    favorite.addEventListener('click', () => saveFavorite(product.product_id));
    const consult = element('a', 'text-action', t('askProduct'));
    consult.href = '/support?' + new URLSearchParams({product_id: product.product_id, lang: language});
    actions.append(link, consult);
    if (customer) actions.append(add, favorite);
    card.append(identity, facts, actions);
    return card;
  }

  function renderProducts(items, container) {
    container.replaceChildren();
    if (!items.length) {
      container.append(element('p', 'empty-state', t('noProducts')));
      return;
    }
    items.forEach(item => container.append(productCard(item)));
  }

  async function recordRecent(productId) {
    if (!customer) return;
    try {
      await api('/api/recent', { method: 'POST', body: JSON.stringify({ productId }) });
      await loadProfile();
    } catch (error) {
      console.error('Unable to record a recently viewed product.', error);
    }
  }

  async function saveFavorite(productId) {
    if (!customer) {
      setNotice($('#auth-status'), t('signInRequired'), true);
      $('#auth-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    try {
      await api('/api/favorites', { method: 'POST', body: JSON.stringify({ productId }) });
      await loadProfile();
    } catch (error) {
      console.error('Unable to save a favourite.', error);
      setNotice($('#catalog-status'), error.message, true);
    }
  }

  function renderQuote() {
    saveDraft();
    const container = $('#quote-items');
    container.replaceChildren();
    $('#quote-count').textContent = String(quoteItems.length);
    if (!quoteItems.length) {
      container.append(element('p', 'empty-state', t('noItems')));
      return;
    }
    quoteItems.forEach(item => {
      const row = element('div', 'quote-item');
      const info = element('div');
      info.append(element('strong', '', productName(item.product)));
      if (item.product.unavailable) info.append(element('small', 'danger', {zh:'商品资料暂不可用，提交前请重新核对。',ru:'Данные детали недоступны. Проверьте перед отправкой.',en:'Product details unavailable. Please review before submitting.'}[language]));
      info.append(element('small', '', `${item.product.sku} · ${item.product.manufacturer_part_number || ''} · ${localValue(item.product.inquiry_unit) || item.product.uom || ''}`));
      const quantity = document.createElement('input');
      quantity.type = 'number';
      quantity.min = '1';
      quantity.max = '100000';
      quantity.value = String(item.quantity);
      quantity.setAttribute('aria-label', t('quantity'));
      quantity.addEventListener('change', () => {
        item.quantity = Math.max(1, Math.min(100000, Math.floor(Number(quantity.value)) || 1));
        quantity.value = String(item.quantity);
        saveDraft();
      });
      const remove = element('button', 'text-action', t('removeItem'));
      remove.type = 'button';
      remove.addEventListener('click', () => {
        quoteItems = quoteItems.filter(candidate => candidate.product_id !== item.product_id);
        renderQuote();
      });
      row.append(info, quantity, remove);
      container.append(row);
    });
  }

  function renderAddresses() {
    const list = $('#address-list');
    const select = $('#quote-form select[name="addressId"]');
    const currentValue = select.value;
    list.replaceChildren();
    select.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = t('chooseAddress');
    select.append(placeholder);
    if (!profile?.addresses.length) list.append(element('p', 'empty-state', t('noAddresses')));
    (profile?.addresses || []).forEach(address => {
      const card = element('article', 'address-card');
      const title = element('strong', '', address.label);
      if (address.is_default) title.append(` · ${t('defaultAddress')}`);
      card.append(title);
      card.append(element('p', '', [address.city, address.address, address.postcode].filter(Boolean).join(', ')));
      const actions = element('div', 'inline-actions');
      if (!address.is_default) {
        const setDefault = element('button', 'text-action', t('makeDefault'));
        setDefault.type = 'button';
        setDefault.addEventListener('click', () => updateAddressDefault(address.id));
        actions.append(setDefault);
      }
      const edit = element('button', 'text-action', t('edit'));
      edit.type = 'button';
      edit.addEventListener('click', () => editAddress(address));
      const remove = element('button', 'text-action danger', t('delete'));
      remove.type = 'button';
      remove.addEventListener('click', () => deleteAddress(address.id));
      actions.append(edit, remove);
      card.append(actions);
      list.append(card);
      const option = document.createElement('option');
      option.value = address.id;
      option.textContent = `${address.label} · ${address.city}`;
      select.append(option);
    });
    let pendingAddressId = '';
    try {
      pendingAddressId = localStorage.getItem('orders-pending-address') || '';
    } catch (error) {
      console.error('Unable to read the selected map address.', error);
    }
    const preferredValue = pendingAddressId || currentValue || inquiryDraft.fields?.addressId;
    if ([...select.options].some(option => option.value === preferredValue)) {
      select.value = preferredValue;
      if (pendingAddressId) {
        try {
          localStorage.removeItem('orders-pending-address');
        } catch (error) {
          console.error('Unable to clear the selected map address.', error);
        }
      }
    }
    $('#address-count').textContent = String(profile?.addresses.length || 0);
    $('#address-form button[type="submit"]').disabled = (profile?.addresses.length || 0) >= 10;
  }

  async function editAddress(address) {
    const label = window.prompt(t('addressLabel'), address.label);
    if (label === null) return;
    const city = window.prompt(t('city'), address.city);
    if (city === null) return;
    const street = window.prompt(t('street'), address.address);
    if (street === null) return;
    const postcode = window.prompt(t('postcode'), address.postcode || '');
    if (postcode === null) return;
    try {
      await api(`/api/addresses/${encodeURIComponent(address.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ label, city, address: street, postcode })
      });
      await loadProfile();
      setNotice($('#address-status'), t('addressUpdated'));
    } catch (error) {
      console.error('Unable to update the saved address.', error);
      setNotice($('#address-status'), error.message || t('addressError'), true);
    }
  }

  async function updateAddressDefault(addressId) {
    try {
      await api(`/api/addresses/${encodeURIComponent(addressId)}/default`, { method: 'PATCH', body: '{}' });
      await loadProfile();
      setNotice($('#address-status'), t('addressDefaulted'));
    } catch (error) {
      console.error('Unable to change the default address.', error);
      setNotice($('#address-status'), error.message || t('addressError'), true);
    }
  }

  async function deleteAddress(addressId) {
    if (!window.confirm(t('delete') + '?')) return;
    try {
      await api(`/api/addresses/${encodeURIComponent(addressId)}`, { method: 'DELETE' });
      await loadProfile();
      setNotice($('#address-status'), t('addressDeleted'));
    } catch (error) {
      console.error('Unable to delete the saved address.', error);
      setNotice($('#address-status'), error.message || t('addressError'), true);
    }
  }

  async function loadProductDetails(ids) {
    const results = await Promise.all(ids.map(async id => {
      try {
        const response = await api(`/api/catalog/products/${encodeURIComponent(id)}`);
        return response.data;
      } catch (error) {
        console.error(`Unable to load saved product ${id}.`, error);
        return null;
      }
    }));
    return results.filter(Boolean);
  }

  function renderSavedProducts(items, container, emptyKey, allowRemove = false) {
    container.replaceChildren();
    if (!items.length) {
      container.append(element('p', 'empty-state', t(emptyKey)));
      return;
    }
    items.slice(0, 8).forEach(product => {
      const row = element('article', 'saved-product');
      const link = element('a', '', productName(product));
      link.href = `/product.html?id=${encodeURIComponent(product.product_id)}&lang=${language}`;
      const detail = element('small', '', `${product.brand || ''} · ${product.sku}`);
      row.append(link, detail);
      if (allowRemove) {
        const remove = element('button', 'text-action danger', t('removeFavorite'));
        remove.type = 'button';
        remove.addEventListener('click', async () => {
          try {
            await api(`/api/favorites/${encodeURIComponent(product.product_id)}`, { method: 'DELETE' });
            await loadProfile();
          } catch (error) {
            console.error('Unable to remove a saved product.', error);
            setNotice($('#catalog-status'), error.message, true);
          }
        });
        row.append(remove);
      }
      container.append(row);
    });
  }

  function renderOrders() {
    const container = $('#orders-list');
    container.replaceChildren();
    $('#order-count').textContent = String(orders.length);
    if (!orders.length) {
      container.append(element('p', 'empty-state', t('noRequests')));
      return;
    }
    orders.forEach(order => {
      const card = element('article', 'order-card');
      const heading = element('div', 'order-heading');
      heading.append(element('strong', '', `${t('requestRef')} ${order.id}`));
      heading.append(element('span', `status status-${order.status}`, t(`status_${order.status}`)));
      card.append(heading);
      card.append(element('p', 'muted', `${order.destination_city} · ${localDate(order.created_at)}`));
      const lines = element('ul', 'order-lines');
      order.items.forEach(item => {
        lines.append(element('li', '', `${productName(item)} · ${item.sku} × ${item.quantity}`));
      });
      card.append(lines);
      const shipment = element('div', 'shipment');
      shipment.append(element('strong', '', t('shipment')));
      if (!order.tracking_number) {
        shipment.append(element('p', '', t('noTracking')));
      } else {
        shipment.append(element('p', '', `${order.carrier_name} · ${order.tracking_number}`));
        shipment.append(element('p', 'shipment-status', t(`trackingStatus_${order.shipment_status}`)));
        const events = element('ol', 'tracking-events');
        (order.trackingEvents || []).slice().reverse().forEach(event => {
          const entry = element('li');
          entry.append(element('span', '', `${t(`trackingStatus_${event.status}`)}${event.note ? ` · ${event.note}` : ''}`));
          entry.append(element('time', '', localDate(event.updatedAt)));
          events.append(entry);
        });
        shipment.append(events);
      }
      card.append(shipment);
      container.append(card);
    });
  }

  async function loadProfile() {
    const [profileResult, orderResult] = await Promise.all([api('/api/profile'), api('/api/orders')]);
    profile = profileResult;
    orders = orderResult.orders || [];
    const [favorites, recent] = await Promise.all([
      loadProductDetails((profile.favorites || []).slice(0, 8)),
      loadProductDetails((profile.recent || []).slice(0, 8))
    ]);
    favoriteProducts = favorites;
    recentProducts = recent;
    if (favorites.length < (profile.favorites || []).length || recent.length < (profile.recent || []).length) {
      setNotice($('#catalog-status'), t('savedProductsUnavailable'));
    }
    $('#customer-name').textContent = customer.displayName;
    $('#customer-phone').textContent = customer.phone;
    renderAddresses();
    renderSavedProducts(favoriteProducts, $('#favorites-list'), 'favoritesEmpty', true);
    renderSavedProducts(recentProducts, $('#recent-list'), 'recentEmpty');
    renderOrders();
  }

  function showCustomer(customerData) {
    customer = customerData;
    renderProducts(products, $('#product-results'));
    csrfToken = customerData.csrfToken || csrfToken;
    $('#auth-panel').hidden = true;
    $('#account-panel').hidden = false;
    window.dispatchEvent(new Event('gd:session-changed'));
    loadProfile().then(() => {if (new URLSearchParams(location.search).get('view') === 'inquiry') $('#quote-form').scrollIntoView({behavior:'smooth',block:'center'});}).catch(error => {
      console.error('Unable to load customer data.', error);
      setNotice($('#quote-status'), error.message, true);
    });
  }

  function setAuthMode(mode) {
    const signup = mode === 'signup';
    $('#auth-form').dataset.mode = signup ? 'signup' : 'login';
    $('[data-auth-name]').hidden = !signup;
    $$('#auth-panel [data-auth-mode]').forEach(button => {
      const active = button.dataset.authMode === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    $('#auth-title').textContent = signup ? t('createAccount') : t('signInTitle');
    $('#auth-form button[type="submit"]').textContent = signup ? t('createAccount') : t('signIn');
  }

  if (page === 'customer') {
    $('.catalog-panel').before($('#account-panel'));
    $('#catalog-search').addEventListener('submit', event => {
      event.preventDefault();
      loadCatalog($('#catalog-query').value.trim());
    });
    $$('#auth-panel [data-auth-mode]').forEach(button => {
      button.addEventListener('click', () => setAuthMode(button.dataset.authMode));
    });
    $('#auth-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const signup = form.dataset.mode === 'signup';
      const payload = {
        phone: data.get('phone'),
        password: data.get('password'),
        ...(signup ? { displayName: data.get('displayName') } : {})
      };
      try {
        const result = await api(signup ? '/api/signup' : '/api/login', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showCustomer(result);
        form.reset();
      } catch (error) {
        console.error('Customer authentication failed.', error);
        setNotice($('#auth-status'), error.message, true);
      }
    });
    $('#address-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      try {
        await api('/api/addresses', {
          method: 'POST',
          body: JSON.stringify({
            label: data.get('label'),
            city: data.get('city'),
            address: data.get('address'),
            postcode: data.get('postcode')
          })
        });
        form.reset();
        await loadProfile();
        setNotice($('#address-status'), t('addressSaved'));
      } catch (error) {
        console.error('Unable to save customer address.', error);
        const message = error.status === 409 ? t('addressLimit') : error.message || t('addressError');
        setNotice($('#address-status'), message, true);
      }
    });
    $('#quote-form').addEventListener('submit', async event => {
      event.preventDefault();
      const submit = $('button[type="submit"]', event.currentTarget);
      if (submit.disabled) return;
      if (!quoteItems.length) {
        setNotice($('#quote-status'), t('noItems'), true);
        return;
      }
      if (!customer) {
        setNotice($('#auth-status'), t('signInRequired'), true);
        $('#auth-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      if (!data.get('addressId')) {
        setNotice($('#quote-status'), t('chooseAddressFirst'), true);
        return;
      }
      submit.disabled = true;
      try {
        const payload = {
          addressId: data.get('addressId'), identifier: data.get('identifier'), note: data.get('note'),
          items: quoteItems.map(item => ({product_id: item.product_id, quantity: item.quantity}))
        };
        const fingerprint = JSON.stringify(payload);
        if (inquiryDraft.fingerprint !== fingerprint) {
          inquiryDraft.requestId = crypto.randomUUID(); inquiryDraft.fingerprint = fingerprint;
        }
        saveDraft();
        const result = await api('/api/rfqs', {
          method: 'POST', body: JSON.stringify({...payload, requestId: inquiryDraft.requestId})
        });
        acknowledgeSubmission(payload.items, inquiryDraft.requestId);
        quoteItems = [];
        renderQuote();
        form.reset();
        setNotice($('#quote-status'), `${t('inquirySent')} ${result.id}`);
        await loadProfile().catch(error => { console.error('Inquiry saved; history refresh pending.', error); });
      } catch (error) {
        console.error('Unable to submit customer inquiry.', error);
        setNotice($('#quote-status'), error.message || t('inquiryError'), true);
      } finally {
        submit.disabled = false;
      }
    });
    $('#signout').addEventListener('click', async () => {
      try {
        await api('/api/logout', { method: 'POST', body: '{}' });
        customer = null;
        window.dispatchEvent(new Event('gd:session-changed'));
        renderProducts(products, $('#product-results'));
        csrfToken = '';
        $('#account-panel').hidden = true;
        $('#auth-panel').hidden = false;
      } catch (error) {
        console.error('Unable to sign out.', error);
        setNotice($('#quote-status'), error.message, true);
      }
    });
    $('#catalog-query').addEventListener('input', () => {
      window.clearTimeout($('#catalog-query')._timer);
      $('#catalog-query')._timer = window.setTimeout(() => loadCatalog($('#catalog-query').value.trim()), 350);
    });
    $('#quote-form').addEventListener('input', saveDraft);
    restoreDraft().catch(error => setNotice($('#quote-status'), error.message, true));
    loadCatalog();
    api('/api/session').then(session => {
      if (!session.authenticated || session.accountType !== 'customer') return;
      csrfToken = session.csrfToken || '';
      return api('/api/profile').then(async profileResponse => {
        const user = profileResponse.profile;
        showCustomer({ id: user.id, phone: user.phone, displayName: user.display_name, csrfToken });
      });
    }).catch(error => {
      console.error('Unable to restore the customer session.', error);
      setNotice($('#auth-status'), error.message, true);
    });
  }

  function roleName(role) {
    return t(`role_${role}`);
  }

  function renderStaffOrders() {
    const list = $('#staff-order-list');
    list.replaceChildren();
    const counts = { total: staffOrders.length, new: 0, review: 0, quoted: 0, confirmed: 0 };
    staffOrders.forEach(order => {
      if (Object.prototype.hasOwnProperty.call(counts, order.status)) counts[order.status] += 1;
      const button = element('button', `staff-order${order.id === selectedOrderId ? ' is-selected' : ''}`);
      button.type = 'button';
      button.append(element('strong', '', order.id));
      button.append(element('span', '', `${order.destination_city || ''} · ${(order.items || []).length} ${t('items').toLowerCase()}`));
      button.append(element('small', `status status-${order.status}`, t(`status_${order.status}`)));
      button.addEventListener('click', () => {
        selectedOrderId = order.id;
        renderStaffOrders();
        renderStaffDetail(order);
      });
      list.append(button);
    });
    if (!staffOrders.length) list.append(element('p', 'empty-state', t('noStaffRequests')));
    $('#metric-total').textContent = String(counts.total);
    $('#metric-new').textContent = String(counts.new);
    $('#metric-review').textContent = String(counts.review);
    $('#metric-quoted').textContent = String(counts.quoted);
    $('#metric-confirmed').textContent = String(counts.confirmed);
  }

  function renderStaffDetail(order) {
    const detail = $('#staff-detail');
    detail.replaceChildren();
    if (!order) {
      detail.append(element('p', 'empty-state', t('selectRequest')));
      return;
    }
    const header = element('div', 'panel-heading');
    const title = element('div');
    title.append(element('p', 'eyebrow', t('requestRef').toUpperCase()));
    title.append(element('h3', '', order.id));
    header.append(title, element('span', `status status-${order.status}`, t(`status_${order.status}`)));
    detail.append(header);
    const facts = element('div', 'detail-facts');
    if (order.display_name) facts.append(fact(t('contact'), `${order.display_name} · ${order.phone || ''}`));
    facts.append(fact(t('destination'), `${order.destination_city || ''} ${order.deliveryAddress?.address || ''} ${order.deliveryAddress?.postcode || ''}`));
    facts.append(fact(t('date'), localDate(order.created_at)));
    if (order.identifier) facts.append(fact(t('partNumberOrVin'), order.identifier));
    detail.append(facts);
    const lines = element('section', 'detail-section');
    lines.append(element('h4', '', t('items')));
    (order.items || []).forEach(item => {
      lines.append(element('p', '', `${productName(item)} · ${item.sku} · ${item.manufacturer_part_number || '—'} × ${item.quantity}`));
    });
    detail.append(lines);
    if (order.customer_note) {
      const message = element('section', 'detail-section');
      message.append(element('h4', '', t('customerNote')), element('p', '', order.customer_note));
      detail.append(message);
    }
    if (staffSession.role === 'manager') {
      const history = element('section', 'detail-section');
      history.append(element('h4', '', t('reviewHistory')));
      if (!order.history?.length) {
        history.append(element('p', '', t('noHistory')));
      } else {
        order.history.forEach(entry => {
          const item = element('p', '');
          item.append(element('strong', '', `${entry.username} · ${roleName(entry.role)}`));
          item.append(document.createTextNode(` · ${localDate(entry.created_at)}`));
          const changes = Object.entries(entry.changes)
            .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
            .join(' · ');
          item.append(document.createElement('br'), document.createTextNode(changes));
          history.append(item);
        });
      }
      detail.append(history);
    }
    const canReview = ['inquiry', 'procurement', 'logistics', 'manager'].includes(staffSession.role);
    if (canReview) {
      const form = element('form', 'review-form');
      form.dataset.orderId = order.id;
      if (staffSession.role === 'procurement' || staffSession.role === 'logistics') {
        const checks = element('fieldset', 'checklist');
        checks.append(element('legend', '', t('requestQueue')));
        const keys = staffSession.role === 'procurement'
          ? ['fitment', 'stock', 'price', 'origin']
          : ['shipping'];
        keys.forEach(key => {
          const label = element('label', 'check-row');
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.name = key;
          input.checked = Boolean(order.checks?.[key]);
          label.append(input, document.createTextNode(t(`check_${key}`)));
          checks.append(label);
        });
        form.append(checks);
      }
      if (['inquiry', 'manager'].includes(staffSession.role)) {
        form.append(field(t('staffNote'), 'staffNote', order.staff_note || '', 'textarea'));
      }
      if (staffSession.role === 'manager') {
        const label = element('label', 'form-field');
        label.append(element('span', '', t('statusLabel')));
        const select = document.createElement('select');
        select.name = 'status';
        const transitions = {
          new: ['review', 'declined'],
          review: ['quoted', 'declined'],
          quoted: ['confirmed', 'declined'],
          confirmed: ['closed'],
          declined: ['review', 'closed'],
          closed: []
        };
        [order.status, ...(transitions[order.status] || [])].forEach(status => {
          const option = document.createElement('option');
          option.value = status;
          option.textContent = t(`status_${status}`);
          option.selected = status === order.status;
          select.append(option);
        });
        label.append(select);
        form.append(label);
      }
      const save = element('button', 'button button-dark', staffSession.role === 'manager' ? t('updateStatus') : t('saveReview'));
      save.type = 'submit';
      form.append(save);
      form.addEventListener('submit', submitStaffReview);
      detail.append(form);
    }
    if (staffSession.role === 'logistics') renderTrackingForm(detail, order);
  }

  function fact(label, value) {
    const wrapper = element('div', 'fact');
    wrapper.append(element('span', '', label), element('strong', '', value || '—'));
    return wrapper;
  }

  function field(labelText, name, value, type = 'input') {
    const wrapper = element('label', 'form-field');
    wrapper.append(element('span', '', labelText));
    const input = type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
    input.name = name;
    input.value = value;
    input.maxLength = 1000;
    wrapper.append(input);
    return wrapper;
  }

  async function submitStaffReview(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = {};
    if (staffSession.role === 'manager') {
      payload.status = new FormData(form).get('status');
    } else if (staffSession.role === 'procurement' || staffSession.role === 'logistics') {
      const checks = {};
      $$('input[type="checkbox"]', form).forEach(input => { checks[input.name] = input.checked; });
      payload.checks = checks;
    }
    const note = $('textarea[name="staffNote"],input[name="staffNote"]', form);
    if (note) payload.staffNote = note.value;
    try {
      await api(`/api/staff/orders/${encodeURIComponent(form.dataset.orderId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      await loadStaffOrders();
      setNotice($('#staff-dashboard-status'), t('saved'));
    } catch (error) {
      console.error('Unable to save staff review.', error);
      setNotice($('#staff-dashboard-status'), error.message, true);
    }
  }

  function renderTrackingForm(detail, order) {
    const section = element('section', 'tracking-editor');
    section.append(element('h4', '', t('trackingTitle')));
    const currentEvents = element('ol', 'tracking-events');
    (order.trackingEvents || []).slice().reverse().forEach(event => {
      currentEvents.append(element('li', '', `${t(`trackingStatus_${event.status}`)} · ${localDate(event.updatedAt)}${event.note ? ` · ${event.note}` : ''}`));
    });
    if (currentEvents.children.length) section.append(currentEvents);
    const form = element('form', 'review-form');
    form.dataset.trackingOrderId = order.id;
    form.append(field(t('carrier'), 'carrier', order.carrier_name || ''));
    form.append(field(t('trackingNumber'), 'trackingNumber', order.tracking_number || ''));
    const statusField = element('label', 'form-field');
    statusField.append(element('span', '', t('trackingStatus')));
    const select = document.createElement('select');
    select.name = 'trackingStatus';
    ['label_created', 'in_transit', 'customs_clearance', 'arrived_at_warehouse', 'out_for_delivery', 'delivered', 'exception'].forEach(status => {
      const option = document.createElement('option');
      option.value = status;
      option.textContent = t(`tracking_${status}`);
      option.selected = status === order.shipment_status;
      select.append(option);
    });
    statusField.append(select);
    form.append(statusField, field(t('trackingNote'), 'trackingNote', '', 'textarea'));
    const button = element('button', 'button button-outline', t('saveTracking'));
    button.type = 'submit';
    form.append(button);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = new FormData(form);
      try {
        await api(`/api/staff/orders/${encodeURIComponent(order.id)}/tracking`, {
          method: 'PATCH',
          body: JSON.stringify({
            carrier: data.get('carrier'),
            trackingNumber: data.get('trackingNumber'),
            status: data.get('trackingStatus'),
            note: data.get('trackingNote')
          })
        });
        await loadStaffOrders();
        setNotice($('#staff-dashboard-status'), t('saved'));
      } catch (error) {
        console.error('Unable to update shipment tracking.', error);
        setNotice($('#staff-dashboard-status'), error.message, true);
      }
    });
    section.append(form);
    detail.append(section);
  }

  async function loadStaffOrders() {
    const data = new FormData($('#staff-filters'));
    const params = new URLSearchParams({
      q: data.get('q') || '',
      status: data.get('status') || 'all'
    });
    try {
      const response = await api(`/api/staff/orders?${params}`);
      staffOrders = response.orders || [];
      renderStaffOrders();
      const selected = staffOrders.find(order => order.id === selectedOrderId) || staffOrders[0];
      selectedOrderId = selected?.id || '';
      renderStaffDetail(selected);
      setNotice($('#staff-dashboard-status'), '');
    } catch (error) {
      console.error('Unable to load staff inquiries.', error);
      setNotice($('#staff-dashboard-status'), error.message || t('staffError'), true);
    }
  }

  function showStaff(session) {
    staffSession = session;
    window.dispatchEvent(new Event('gd:session-changed'));
    csrfToken = session.csrfToken || csrfToken;
    $('#staff-login-panel').hidden = true;
    $('#staff-dashboard').hidden = false;
    $('#staff-name').textContent = session.displayName || session.username;
    $('#staff-role').textContent = roleName(session.role);
    loadStaffOrders();
  }

  if (page === 'staff') {
    $('#staff-login-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      try {
        const result = await api('/api/staff/login', {
          method: 'POST',
          body: JSON.stringify({ username: data.get('username'), password: data.get('password') })
        });
        showStaff(result);
        form.reset();
      } catch (error) {
        console.error('Staff authentication failed.', error);
        setNotice($('#staff-login-status'), error.message, true);
      }
    });
    $('#staff-filters').addEventListener('submit', event => {
      event.preventDefault();
      loadStaffOrders();
    });
    $('#staff-signout').addEventListener('click', async () => {
      try {
        await api('/api/staff/logout', { method: 'POST', body: '{}' });
        staffSession = null;
        window.dispatchEvent(new Event('gd:session-changed'));
        csrfToken = '';
        $('#staff-dashboard').hidden = true;
        $('#staff-login-panel').hidden = false;
      } catch (error) {
        console.error('Unable to end staff session.', error);
        setNotice($('#staff-dashboard-status'), error.message, true);
      }
    });
    api('/api/staff/session').then(session => {
      if (session.authenticated) showStaff(session);
    }).catch(error => {
      console.error('Unable to restore staff session.', error);
      setNotice($('#staff-login-status'), error.message, true);
    });
  }
})();
