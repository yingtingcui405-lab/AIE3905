(() => {
  'use strict';

  const dictionaries = {
    ru: {
      skip: 'Перейти к содержимому', catalogLink: 'Каталог', logisticsLink: 'Логистика',
      staffLink: 'Сотрудникам', customerPortal: 'Личный кабинет', personalHomeBrand: 'ЛИЧНЫЙ КАБИНЕТ', companyLink: 'Компания',
      serviceEyebrow: 'ЛИЧНЫЙ КАБИНЕТ', serviceTitle: 'Запчасти.<br><em>Ваш кабинет.</em>',
      serviceIntro: 'Войдите, чтобы управлять избранным, списком закупки, адресами и доставкой. Каталог находится на главной странице товаров.',
      prototypeNote: 'Отправленный список закупки поступает сотрудникам. После проверок специалист по запросам внесёт цены, а вы сможете добавить предложение в корзину и подтвердить заказ. Это ещё не оплата или резерв товара.',
      accountAccess: 'ДОСТУП К АККАУНТУ', signInTitle: 'Войдите, чтобы сохранять активность',
      authHelp: 'Используйте номер телефона в международном формате, например +7 900 000-00-00.',
      signIn: 'Войти', createAccount: 'Создать аккаунт', name: 'Имя', phone: 'Телефон',
      password: 'Пароль', authDisclaimer: 'SMS-подтверждение и вход через соцсети не подключены.',
      accountOverview: 'ОБЗОР АККАУНТА', hello: 'Здравствуйте', signOut: 'Выйти',
      catalogEyebrow: 'АКТУАЛЬНЫЙ КАТАЛОГ', browseParts: 'Подбор запчастей',
      openMainCatalog: 'Открыть основной каталог', searchParts: 'Поиск по названию, SKU или номеру производителя',
      search: 'Найти', inquiryDraft: 'СПИСОК ЗАКУПКИ', requestQuote: 'Отправить запрос на закупку',
      deliveryAddress: 'Адрес доставки', chooseAddress: 'Выберите сохранённый адрес',
      partNumberOrVin: 'Номер OE / VIN (необязательно)', message: 'Комментарий (необязательно)',
      submitInquiry: 'Отправить сотрудникам',
      inquiryNotice: 'Сотрудники проверят применяемость, наличие и доставку, специалист внесёт цены. После ответа добавьте предложение в корзину и подтвердите заказ; отправка запроса не является заказом.',
      pendingActionPrompt: 'Войдите или создайте аккаунт, чтобы завершить действие с товаром.',
      savedParts: 'СОХРАНЁННЫЕ ДЕТАЛИ', favorites: 'Избранное', activity: 'АКТИВНОСТЬ',
      recentlyViewed: 'Недавно просмотрено', delivery: 'ДОСТАВКА', addresses: 'Сохранённые адреса',
      addressLabel: 'Название адреса', city: 'Город', street: 'Улица и дом', postcode: 'Индекс',
      saveAddress: 'Сохранить адрес', inquiriesShipments: 'ЗАКУПКИ И ДОСТАВКА',
      myRequests: 'Мои заявки', manualTrackingNote: 'Статусы доставки вносит сотрудник вручную. Автоматическое отслеживание перевозчиком не подключено.',
      quotePrices: 'Цена по каждой позиции', quoteUnitPrice: 'Цена за единицу', quoteCurrency: 'Валюта',
      saveQuoteDraft: 'Сохранить цены', sendQuote: 'Отправить предложение покупателю',
      quoteNeedsReview: 'До отправки предложения должны быть подтверждены применимость, наличие, цена, происхождение и доставка.',
      quotedUnitPrice: 'Цена за единицу', moveQuoteToCart: 'Добавить предложение в корзину',
      basketNotEmpty: 'Сначала оформите или очистите текущую корзину.',
      quoteCartChanged: 'Состав корзины изменён. Для подтверждения предложения вернитесь в личный кабинет и добавьте его заново.',
      placeQuotedOrder: 'Подтвердить предложение и оформить заказ',
      quotedOrderNote: 'Заказ поступит сотрудникам для дальнейшей обработки. Оплата и резервирование товара не выполняются.',
      quoteAccepted: 'Предложение подтверждено, заказ оформлен.',
      footerNote: 'Сервис аккаунта и запросов', productCode: 'Артикул', manufacturerNumber: 'Номер производителя',
      brand: 'Бренд', price: 'Цена', stock: 'Наличие', priceUnknown: 'по запросу',
      stockUnknown: 'неизвестно', inStock: 'в наличии по каталогу', outOfStock: 'нет в наличии по каталогу',
      addToInquiry: 'Добавить в запрос', added: 'Добавлено', addFavorite: 'В избранное',
      removeFavorite: 'Убрать', openProduct: 'Открыть товар', askProduct: 'Спросить о товаре', noProducts: 'Товары не найдены.',
      searchError: 'Не удалось загрузить каталог. Проверьте доступность основного сайта.',
      signInRequired: 'Войдите или создайте аккаунт, чтобы сохранять товары и отправлять запросы.',
      noItems: 'Добавьте товары в корзину, чтобы подготовить заявку на закупку.',
      removeItem: 'Удалить', noAddresses: 'Сохранённых адресов пока нет.',
      defaultAddress: 'Основной', makeDefault: 'Сделать основным', edit: 'Редактировать',
      delete: 'Удалить', addressSaved: 'Адрес сохранён.', addressUpdated: 'Адрес обновлён.',
      addressDeleted: 'Адрес удалён.', addressDefaulted: 'Основной адрес изменён.',
      addressError: 'Не удалось сохранить адрес.', addressLimit: 'Можно сохранить не более 10 адресов.',
      chooseAddressFirst: 'Сначала добавьте и выберите адрес доставки.',
      inquirySent: 'Заявка отправлена сотрудникам на проверку. Номер',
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
      loadingProducts: 'Загрузка товаров…',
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
      staffLink: 'Staff', customerPortal: 'Personal Home', personalHomeBrand: 'PERSONAL HOME', companyLink: 'Company site',
      serviceEyebrow: 'PERSONAL HOME', serviceTitle: 'Your parts.<br><em>Your account.</em>',
      serviceIntro: 'Sign in to manage saved parts, your purchase list, delivery addresses and shipment updates. Browse parts in the main catalogue.',
      prototypeNote: 'Submitted requests go to staff for fitment, availability and delivery checks. The inquiry specialist returns item prices; add the quotation to your basket to place an order. No payment or stock reservation is made.',
      accountAccess: 'ACCOUNT ACCESS', signInTitle: 'Sign in to save your activity',
      authHelp: 'Use your phone number in international format, for example +7 900 000-00-00.',
      signIn: 'Sign in', createAccount: 'Create account', name: 'Name', phone: 'Phone',
      password: 'Password', authDisclaimer: 'SMS verification and social sign-in are not connected.',
      accountOverview: 'ACCOUNT OVERVIEW', hello: 'Hello', signOut: 'Sign out',
      catalogEyebrow: 'LIVE CATALOGUE', browseParts: 'Browse parts',
      openMainCatalog: 'Open main catalogue', searchParts: 'Search name, SKU or manufacturer number',
      search: 'Search', inquiryDraft: 'PURCHASE LIST', requestQuote: 'Submit purchase request',
      deliveryAddress: 'Delivery address', chooseAddress: 'Choose a saved address',
      partNumberOrVin: 'OE number / VIN (optional)', message: 'Message (optional)',
      submitInquiry: 'Send to staff',
      inquiryNotice: 'Staff check fitment, availability and delivery, then the inquiry specialist returns item prices. Add the quotation to your basket to place an order; submitting an inquiry is not an order.',
      pendingActionPrompt: 'Sign in or create an account to finish this product action.',
      savedParts: 'SAVED PARTS', favorites: 'Favourites', activity: 'ACTIVITY',
      recentlyViewed: 'Recently viewed', delivery: 'DELIVERY', addresses: 'Saved addresses',
      addressLabel: 'Address label', city: 'City', street: 'Street and building', postcode: 'Postal code',
      saveAddress: 'Save address', inquiriesShipments: 'PURCHASE REQUESTS & SHIPMENTS',
      myRequests: 'My requests', manualTrackingNote: 'Shipment updates are entered by staff. Automatic carrier tracking is not connected.',
      quotePrices: 'Price for each item', quoteUnitPrice: 'Unit price', quoteCurrency: 'Currency',
      saveQuoteDraft: 'Save prices', sendQuote: 'Send quotation to customer',
      quoteNeedsReview: 'Fitment, availability, price, origin and delivery must be checked before sending the quotation.',
      quotedUnitPrice: 'Unit price', moveQuoteToCart: 'Add quotation to basket',
      basketNotEmpty: 'Complete or clear the current basket first.',
      quoteCartChanged: 'The basket changed. Return to Personal Home and add the quotation again to place this order.',
      placeQuotedOrder: 'Accept quotation and place order',
      quotedOrderNote: 'The order goes to staff for processing. This does not charge payment or reserve stock.',
      quoteAccepted: 'Quotation accepted and order placed.',
      footerNote: 'Account and inquiry service', productCode: 'SKU', manufacturerNumber: 'Manufacturer part no.',
      brand: 'Brand', price: 'Price', stock: 'Availability', priceUnknown: 'on request',
      stockUnknown: 'unknown', inStock: 'catalogue: in stock', outOfStock: 'catalogue: out of stock',
      addToInquiry: 'Add to inquiry', added: 'Added', addFavorite: 'Save favourite',
      removeFavorite: 'Remove', openProduct: 'Open product', askProduct: 'Ask about this part', noProducts: 'No matching products.',
      searchError: 'Could not load the catalogue. Check that the main site is available.',
      signInRequired: 'Sign in or create an account to save products and submit inquiries.',
      noItems: 'Add products to your basket to prepare a purchase request.',
      removeItem: 'Remove', noAddresses: 'No saved addresses yet.',
      defaultAddress: 'Default', makeDefault: 'Make default', edit: 'Edit',
      delete: 'Delete', addressSaved: 'Address saved.', addressUpdated: 'Address updated.',
      addressDeleted: 'Address deleted.', addressDefaulted: 'Default address updated.',
      addressError: 'Could not save the address.', addressLimit: 'You can save up to 10 addresses.',
      chooseAddressFirst: 'Add and select a delivery address first.',
      inquirySent: 'Request sent to staff for review. Reference',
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
      loadingProducts: 'Loading products…',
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
      customerPortal: '个人主页', personalHomeBrand: '个人主页', companyLink: '公司主页', serviceEyebrow: '个人主页',
      serviceTitle: '查找配件。<br><em>管理个人主页。</em>',
      serviceIntro: '登录后管理收藏、采购清单、收货地址和物流更新。商品请在主商品目录中浏览。',
      prototypeNote: '提交后员工核对适配、库存和运输，询价人员录入逐项价格。报价返回后可加入购物车确认下单；此流程不扣款，也不预留库存。',
      accountAccess: '账户登录', signInTitle: '登录后保存你的操作',
      authHelp: '请使用国际格式手机号，例如 +7 900 000-00-00。',
      signIn: '登录', createAccount: '创建账户', name: '姓名', phone: '手机号',
      password: '密码', authDisclaimer: '暂未接入短信验证或第三方登录。',
      accountOverview: '账户概览', hello: '你好', signOut: '退出登录',
      catalogEyebrow: '实时商品目录', browseParts: '查找配件',
      openMainCatalog: '打开主商品目录', searchParts: '搜索名称、SKU 或厂家件号',
      search: '搜索', inquiryDraft: '待提交采购清单', requestQuote: '提交采购需求',
      deliveryAddress: '收货地址', chooseAddress: '选择已保存的地址',
      partNumberOrVin: 'OE 件号 / VIN（选填）', message: '留言（选填）',
      submitInquiry: '提交给员工处理',
      inquiryNotice: '员工核对适配、库存和运输后，由询价人员录入逐项价格。收到报价后可加入购物车确认下单；提交询价本身不是订单。',
      pendingActionPrompt: '登录或注册以完成此商品操作。',
      savedParts: '已收藏商品', favorites: '我的收藏', activity: '浏览记录',
      recentlyViewed: '最近浏览', delivery: '收货信息', addresses: '我的地址',
      addressLabel: '地址名称', city: '城市', street: '街道和门牌', postcode: '邮政编码',
      saveAddress: '保存地址', inquiriesShipments: '采购申请与物流',
      myRequests: '我的采购申请', manualTrackingNote: '物流状态由员工手动更新，尚未接入承运商自动跟踪。',
      quotePrices: '逐项报价', quoteUnitPrice: '单价', quoteCurrency: '币种',
      saveQuoteDraft: '保存报价', sendQuote: '发送报价给客户',
      quoteNeedsReview: '发送报价前，需确认适配、库存、价格、产地和运输。',
      quotedUnitPrice: '单价', moveQuoteToCart: '将报价加入购物车',
      basketNotEmpty: '请先完成或清空当前购物车。',
      quoteCartChanged: '购物车内容已变化。请回到个人主页重新添加报价后再下单。',
      placeQuotedOrder: '确认报价并提交订单',
      quotedOrderNote: '订单将交由员工后续处理；此操作不扣款，也不预留库存。',
      quoteAccepted: '报价已确认，订单已提交。',
      footerNote: '账户与询价服务', productCode: 'SKU', manufacturerNumber: '厂家件号',
      brand: '品牌', price: '价格', stock: '库存', priceUnknown: '需询价确认',
      stockUnknown: '未知', inStock: '目录显示有货', outOfStock: '目录显示无货',
      addToInquiry: '加入询价', added: '已加入', addFavorite: '收藏',
      removeFavorite: '取消收藏', openProduct: '查看商品', askProduct: '咨询这件商品', noProducts: '没有找到匹配商品。',
      searchError: '无法加载商品目录，请检查主站服务是否运行。',
      signInRequired: '登录或创建账户后即可收藏商品并提交询价。',
      noItems: '请先在购物车添加商品，再提交采购需求。',
      removeItem: '移除', noAddresses: '尚未保存收货地址。',
      defaultAddress: '默认', makeDefault: '设为默认', edit: '编辑',
      delete: '删除', addressSaved: '地址已保存。', addressUpdated: '地址已更新。',
      addressDeleted: '地址已删除。', addressDefaulted: '默认地址已更新。',
      addressError: '无法保存地址。', addressLimit: '最多可保存 10 个地址。',
      chooseAddressFirst: '请先添加并选择一个收货地址。',
      inquirySent: '采购需求已提交，等待员工处理。编号',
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
      loadingProducts: '正在加载商品…',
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
  if (document.body.dataset.page === 'logistics' && document.querySelector('#orders-logistics') && window.YX_CONTENT) {
    Object.keys(dictionaries).forEach(locale => {
      const target = window.YX_CONTENT[locale] || (window.YX_CONTENT[locale] = {});
      Object.entries(dictionaries[locale]).forEach(([key, value]) => {
        if (!(key in target)) target[key] = value;
      });
    });
  } else {
    window.YX_CONTENT = dictionaries;
  }

  const integratedLogistics = document.body.dataset.page === 'logistics' && document.querySelector('#orders-logistics');
  const languageParam = integratedLogistics ? null : new URLSearchParams(location.search).get('lang');
  let language = ['ru', 'zh', 'en'].includes(languageParam)
    ? languageParam
    : readSavedLanguage();
  if (!['ru', 'zh', 'en'].includes(language)) language = 'ru';
  let csrfToken = '';
  let customer = null;
  let profile = null;
  let orders = [];
  let favoriteProducts = [];
  let recentProducts = [];
  let quoteItems = [];
  let unavailableQuoteRows = [];
  const quoteDraftKey = 'gd-account-rfq-v1';
  // Submission metadata belongs to the current purchase-list flow; source lists
  // are imported by restoreQuoteDraft, not by the retired handoff mechanism.
  const quoteRequestKey = 'gd-account-rfq-request-v1';
  let inquirySubmission = {};
  try {
    const saved = JSON.parse(localStorage.getItem(quoteRequestKey) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) inquirySubmission = saved;
  } catch (error) {
    console.error('Unable to read inquiry submission metadata.', error);
  }
  function persistInquirySubmission() {
    const form = document.querySelector('#quote-form');
    if (form) {
      const fields = Object.fromEntries(new FormData(form));
      if (!fields.addressId && !profile && inquirySubmission.fields?.addressId) {
        fields.addressId = inquirySubmission.fields.addressId;
      }
      inquirySubmission.fields = fields;
    }
    try { localStorage.setItem(quoteRequestKey, JSON.stringify(inquirySubmission)); }
    catch (error) { console.error('Unable to save inquiry submission metadata.', error); }
  }
  function localValue(value) {
    return typeof value === 'object' && value ? value[language] || value.en || '' : value || '';
  }
  function productName(product) {
    return localValue(product.names) || localValue(product.name) || product.sku || '';
  }
  let staffSession = null;
  let staffOrders = [];
  let selectedOrderId = '';
  const page = document.body.dataset.page;
  const t = key => {
    const activeDictionary = integratedLogistics
      ? window.YX_CONTENT?.[language]
      : dictionaries[language];
    const fallbackDictionary = integratedLogistics
      ? window.YX_CONTENT?.en
      : dictionaries.en;
    return activeDictionary?.[key]
      || dictionaries[language]?.[key]
      || fallbackDictionary?.[key]
      || dictionaries.en[key]
      || key;
  };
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
    const root = page === 'logistics' ? $('#orders-logistics') || document : document;
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
    $$('[data-i18n]', root).forEach(node => {
      node.innerHTML = t(node.dataset.i18n);
    });
    $$('[data-i18n-placeholder]', root).forEach(node => {
      node.placeholder = t(node.dataset.i18nPlaceholder);
    });
    $$('[data-i18n-aria]', root).forEach(node => {
      node.setAttribute('aria-label', t(node.dataset.i18nAria));
    });
    $$('[data-language]', root).forEach(button => {
      button.classList.toggle('is-active', button.dataset.language === language);
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    if (!(page === 'logistics' && root.id === 'orders-logistics')) {
      document.title = page === 'staff'
        ? `GD-STAR · ${t('staffWorkspace')}`
        : page === 'logistics' ? `GD-STAR · ${t('logisticsPageTitle')}` : `GD-STAR · ${t('accountOverview')}`;
    }
  }

  function setLanguage(nextLanguage) {
    if (!['ru', 'zh', 'en'].includes(nextLanguage) || nextLanguage === language) return;
    language = nextLanguage;
    const address = new URL(location.href); address.searchParams.set('lang', language); history.replaceState(null, '', address);
    try {
      localStorage.setItem('yx-language', language);
      localStorage.setItem('gd-lang', language);
    } catch (error) {
      console.error('Unable to save the language preference.', error);
    }
    translateStatic();
    if (page === 'logistics' && $('#orders-logistics')) {
      const siteLanguage = $('#site-header [data-language]');
      if (siteLanguage && siteLanguage.value !== language) {
        siteLanguage.value = language;
        siteLanguage.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    if (page === 'customer') {
      setAuthMode($('#auth-form').dataset.mode || 'login');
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
  window.addEventListener('yx:language', event => {
    if (event.detail?.language) setLanguage(event.detail.language);
  });

  $$('[data-language]').forEach(button => {
    button.addEventListener('click', () => setLanguage(button.dataset.language));
  });
  translateStatic();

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
    const container = $('#quote-items');
    container.replaceChildren();
    $('#quote-count').textContent = String(quoteItems.length + unavailableQuoteRows.length);
    if (!quoteItems.length && !unavailableQuoteRows.length) {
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
        persistQuoteDraft();
      });
      const remove = element('button', 'text-action', t('removeItem'));
      remove.type = 'button';
      remove.addEventListener('click', () => {
        quoteItems = quoteItems.filter(candidate => candidate.product_id !== item.product_id);
        persistQuoteDraft();
        renderQuote();
      });
      row.append(info, quantity, remove);
      container.append(row);
    });
    unavailableQuoteRows.forEach(item => {
      const row = element('div', 'quote-item');
      const info = element('div');
      info.append(element('strong', '', item.product_id));
      info.append(element('small', '', t('savedProductsUnavailable')));
      const quantity = document.createElement('input');
      quantity.type = 'number';
      quantity.min = '1';
      quantity.max = '100000';
      quantity.value = String(item.quantity);
      quantity.setAttribute('aria-label', t('quantity'));
      quantity.addEventListener('change', () => {
        item.quantity = Math.max(1, Math.min(100000, Number(quantity.value) || 1));
        quantity.value = String(item.quantity);
        persistQuoteDraft();
      });
      const remove = element('button', 'text-action', t('removeItem'));
      remove.type = 'button';
      remove.addEventListener('click', () => {
        unavailableQuoteRows = unavailableQuoteRows.filter(candidate => candidate.product_id !== item.product_id);
        persistQuoteDraft();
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
    const preferredValue = pendingAddressId || currentValue || inquirySubmission.fields?.addressId;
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

  function persistQuoteDraft() {
    try {
      localStorage.setItem(quoteDraftKey, JSON.stringify(
        quoteItems.map(item => ({ product_id: item.product_id, quantity: item.quantity }))
          .concat(unavailableQuoteRows)
      ));
      return true;
    } catch (error) {
      console.error('Unable to save the inquiry draft.', error);
      return false;
    }
  }

  async function restoreQuoteDraft() {
    const readRows = key => {
      try {
        const value = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(value) ? value.filter(item =>
          item && typeof item.product_id === 'string' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.product_id) &&
          Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 100000
        ).slice(0, 50) : [];
      } catch (error) {
        console.error(`Unable to read inquiry draft ${key}.`, error);
        return [];
      }
    };
    const rows = new Map(readRows(quoteDraftKey).map(item => [item.product_id, item.quantity]));
    const catalogDraft = new URLSearchParams(location.search).get('quote') === '1';
    const catalogKeys = ['gd-real-cart', 'gd-real-rfq'];
    const sourceRows = catalogDraft ? catalogKeys.flatMap(readRows) : [];
    sourceRows.forEach(item => {
      rows.set(item.product_id, Math.min(100000, (rows.get(item.product_id) || 0) + item.quantity));
    });
    const saved = [...rows].slice(0, 50).map(([product_id, quantity]) => ({ product_id, quantity }));
    const details = await loadProductDetails(saved.map(item => item.product_id));
    const availableIds = new Set(details.map(product => product.product_id));
    quoteItems = details.map(product => ({
      product_id: product.product_id,
      quantity: rows.get(product.product_id) || 1,
      product
    }));
    unavailableQuoteRows = saved.filter(item => !availableIds.has(item.product_id));
    if (persistQuoteDraft() && catalogDraft) {
      try {
        catalogKeys.forEach(key => localStorage.removeItem(key));
      } catch (error) {
        console.error('Unable to clear imported catalogue purchase lists.', error);
      }
    }
    renderQuote();
    if ((quoteItems.length || unavailableQuoteRows.length) && !customer) {
      setNotice($('#auth-status'), t('signInRequired'));
    }
    if (unavailableQuoteRows.length) setNotice($('#catalog-status'), t('savedProductsUnavailable'));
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
        const quotedPrice = item.quoted_unit_price && item.quote_currency
          ? ` · ${t('quotedUnitPrice')}: ${item.quoted_unit_price} ${item.quote_currency}`
          : '';
        lines.append(element('li', '', `${item.name || item.sku} · ${item.sku} × ${item.quantity}${quotedPrice}`));
      });
      card.append(lines);
      if (order.status === 'quoted') {
        let basketRows = [];
        try {
          basketRows = JSON.parse(localStorage.getItem('gd-real-cart') || '[]');
        } catch (error) {
          console.error('Unable to inspect the catalogue basket.', error);
        }
        const moveQuote = element('button', 'button button-outline', t('moveQuoteToCart'));
        moveQuote.type = 'button';
        moveQuote.disabled = basketRows.length > 0;
        moveQuote.addEventListener('click', () => moveQuotationToBasket(order, moveQuote));
        card.append(moveQuote);
        if (basketRows.length) card.append(element('p', 'small-note', t('basketNotEmpty')));
      }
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

    function moveQuotationToBasket(order, button) {
      if (button.disabled) return;
      button.disabled = true;
      button.textContent = t('loadingProducts');
      try {
        const currentBasket = JSON.parse(localStorage.getItem('gd-real-cart') || '[]');
        if (!Array.isArray(currentBasket) || currentBasket.length) {
          setNotice($('#quote-status'), t('basketNotEmpty'), true);
          button.disabled = false;
          button.textContent = t('moveQuoteToCart');
          return;
        }
        if (!Array.isArray(order.items) || !order.items.length || order.items.some(item =>
          !item.quoted_unit_price || !item.quote_currency ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.product_id)
        )) {
          throw new Error(t('inquiryError'));
        }
        const rows = order.items.map(item => ({
          product_id: item.product_id,
          sku: item.sku,
          quantity: item.quantity,
          observed_price: null,
          observed_available: null
        }));
        const quoteBasket = {
          orderId: order.id,
          items: order.items.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            quoted_unit_price: item.quoted_unit_price,
            quote_currency: item.quote_currency
          }))
        };
        localStorage.setItem('gd-real-cart', JSON.stringify(rows));
        localStorage.setItem('gd-real-quote-cart-v1', JSON.stringify(quoteBasket));
        location.assign('/procurement.html?view=cart');
      } catch (error) {
        console.error('Unable to move the quotation to the basket.', error);
        setNotice($('#quote-status'), error.message || t('inquiryError'), true);
        button.disabled = false;
        button.textContent = t('moveQuoteToCart');
        $('#quote-status').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  async function loadProfile(initialProfile = null) {
    const [profileResult, orderResult] = await Promise.all([
      initialProfile ? Promise.resolve(initialProfile) : api('/api/profile'),
      api('/api/orders')
    ]);
    profile = profileResult;
    orders = orderResult.orders || [];
    $('#customer-name').textContent = customer.displayName;
    $('#customer-phone').textContent = customer.phone;
    renderAddresses();
    renderOrders();
    const favoriteIds = (profile.favorites || []).slice(0, 8);
    let localRecentIds = [];
    try {
      const savedRecent = JSON.parse(localStorage.getItem('gd-real-viewed-products') || '[]');
      if (Array.isArray(savedRecent)) {
        localRecentIds = savedRecent.filter(id => typeof id === 'string' && id);
      }
    } catch (error) {
      console.error('Unable to read locally viewed products.', error);
    }
    const recentIds = [...new Set([
      ...localRecentIds,
      ...(Array.isArray(profile.recent) ? profile.recent : [])
    ].filter(id => typeof id === 'string' && id))].slice(0, 8);
    const productIds = [...new Set([...favoriteIds, ...recentIds])];
    const favoritesList = $('#favorites-list');
    const recentList = $('#recent-list');
    [favoritesList, recentList].forEach(container => {
      container.setAttribute('aria-busy', 'true');
      container.replaceChildren(element('p', 'empty-state', t('loadingProducts')));
    });
    const products = await loadProductDetails(productIds);
    const productsById = new Map(products.map(product => [product.product_id, product]));
    favoriteProducts = favoriteIds.map(id => productsById.get(id)).filter(Boolean);
    recentProducts = recentIds.map(id => productsById.get(id)).filter(Boolean);
    if (favoriteProducts.length < favoriteIds.length || recentProducts.length < recentIds.length) {
      setNotice($('#catalog-status'), t('savedProductsUnavailable'));
    }
    renderSavedProducts(favoriteProducts, favoritesList, 'favoritesEmpty', true);
    renderSavedProducts(recentProducts, recentList, 'recentEmpty');
    favoritesList.setAttribute('aria-busy', 'false');
    recentList.setAttribute('aria-busy', 'false');
  }

  function showCustomer(customerData, initialProfile = null) {
    customer = customerData;
    renderQuote();
    csrfToken = customerData.csrfToken || csrfToken;
    $('#auth-panel').hidden = true;
    $('#account-panel').hidden = false;
    loadProfile(initialProfile).catch(error => {
      console.error('Unable to load customer data.', error);
      setNotice($('#quote-status'), error.message, true);
    });
  }

  let pendingActionHandled = false;
  function resumePendingAction() {
    if (pendingActionHandled) return;
    const params = new URLSearchParams(location.search);
    const action = params.get('intent');
    const productId = params.get('product_id') || '';
    if (!['favorite', 'rfq', 'cart', 'compare'].includes(action)) return;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
      console.warn('Ignoring an invalid pending product action.');
      return;
    }
    let target;
    try {
      const returnPath = params.get('return') || '/products.html';
      if (!returnPath.startsWith('/') || returnPath.startsWith('//')) throw new Error('Invalid return path.');
      target = new URL(returnPath, location.origin);
      if (target.origin !== location.origin) throw new Error('Cross-origin return path.');
    } catch (error) {
      console.warn('Ignoring an invalid product action return path.', error);
      target = new URL('/products.html', location.origin);
    }
    target.searchParams.set('gd_action', action);
    target.searchParams.set('product_id', productId);
    const quantity = params.get('quantity');
    if (['rfq', 'cart'].includes(action) && quantity) target.searchParams.set('gd_quantity', quantity);
    pendingActionHandled = true;
    location.assign(target.href);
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
    for (const [key, value] of Object.entries(inquirySubmission.fields || {})) {
      if (!['addressId', 'identifier', 'note'].includes(key) || typeof value !== 'string') continue;
      const input = $('#quote-form').elements.namedItem(key);
      if (input && key !== 'addressId') input.value = value;
    }
    $('#quote-form').addEventListener('input', persistInquirySubmission);
    $('#quote-form').addEventListener('change', persistInquirySubmission);
    const pendingIntent = new URLSearchParams(location.search).get('intent');
    if (['favorite', 'rfq', 'compare'].includes(pendingIntent)) {
      setNotice($('#auth-status'), t('pendingActionPrompt'));
    }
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
        resumePendingAction();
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
      if (unavailableQuoteRows.length) {
        setNotice($('#quote-status'), t('savedProductsUnavailable'), true);
        return;
      }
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
        if (inquirySubmission.fingerprint !== fingerprint) {
          inquirySubmission.requestId = crypto.randomUUID(); inquirySubmission.fingerprint = fingerprint;
        }
        persistInquirySubmission();
        const result = await api('/api/rfqs', {
          method: 'POST', body: JSON.stringify({...payload, requestId: inquirySubmission.requestId})
        });
        inquirySubmission = {};
        try { localStorage.removeItem(quoteRequestKey); }
        catch (error) { console.error('Unable to clear completed inquiry metadata.', error); }
        quoteItems = [];
        unavailableQuoteRows = [];
        persistQuoteDraft();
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
        csrfToken = '';
        $('#account-panel').hidden = true;
        $('#auth-panel').hidden = false;
      } catch (error) {
        console.error('Unable to sign out.', error);
        setNotice($('#quote-status'), error.message, true);
      }
    });
    restoreQuoteDraft().catch(error => {
      console.error('Unable to restore the inquiry draft.', error);
      setNotice($('#catalog-status'), error.message || t('searchError'), true);
    });
    api('/api/session').then(session => {
      if (!session.authenticated || session.accountType !== 'customer') return;
      csrfToken = session.csrfToken || '';
      return api('/api/profile').then(async profileResponse => {
        const user = profileResponse.profile;
        showCustomer({ id: user.id, phone: user.phone, displayName: user.display_name, csrfToken }, profileResponse);
        resumePendingAction();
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
      const price = item.quoted_unit_price && item.quote_currency
        ? ` · ${item.quoted_unit_price} ${item.quote_currency}`
        : '';
      lines.append(element('p', '', `${item.name || item.sku} · ${item.sku} · ${item.manufacturer_part_number || '—'} × ${item.quantity}${price}`));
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
    const canReview = staffSession.role === 'inquiry'
      ? ['new', 'review'].includes(order.status)
      : ['procurement', 'logistics', 'manager'].includes(staffSession.role);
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
      if (staffSession.role === 'inquiry') {
        const quoteSection = element('section', 'detail-section quote-editor');
        quoteSection.append(element('h4', '', t('quotePrices')));
        quoteSection.append(element('p', 'small-note', t('quoteNeedsReview')));
        (order.items || []).forEach(item => {
          const row = element('div', 'quote-editor-line');
          row.dataset.quoteProduct = item.product_id;
          row.append(element('strong', '', `${item.name || item.sku} · ${item.sku} × ${item.quantity}`));
          const priceLabel = element('label', 'form-field');
          priceLabel.append(element('span', '', t('quoteUnitPrice')));
          const priceInput = document.createElement('input');
          priceInput.type = 'number';
          priceInput.name = 'unitPrice';
          priceInput.min = '0.01';
          priceInput.max = '1000000000';
          priceInput.step = '0.01';
          priceInput.required = true;
          priceInput.value = item.quoted_unit_price || '';
          priceLabel.append(priceInput);
          const currencyLabel = element('label', 'form-field');
          currencyLabel.append(element('span', '', t('quoteCurrency')));
          const currency = document.createElement('select');
          currency.name = 'currency';
          ['RUB', 'CNY', 'USD', 'EUR'].forEach(code => {
            const option = document.createElement('option');
            option.value = code;
            option.textContent = code;
            option.selected = code === (item.quote_currency || 'RUB');
            currency.append(option);
          });
          currencyLabel.append(currency);
          row.append(priceLabel, currencyLabel);
          quoteSection.append(row);
        });
        form.append(quoteSection);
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
          review: ['declined'],
          quoted: ['declined'],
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
      if (staffSession.role === 'inquiry') {
        const save = element('button', 'button button-outline', t('saveQuoteDraft'));
        save.type = 'submit';
        save.dataset.quoteAction = 'save';
        const send = element('button', 'button button-dark', t('sendQuote'));
        send.type = 'submit';
        send.dataset.quoteAction = 'send';
        form.append(save, send);
      } else {
        const save = element('button', 'button button-dark', staffSession.role === 'manager' ? t('updateStatus') : t('saveReview'));
        save.type = 'submit';
        form.append(save);
      }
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
    } else if (staffSession.role === 'inquiry') {
      payload.quote = {
        items: $$('.quote-editor-line', form).map(row => ({
          product_id: row.dataset.quoteProduct,
          unit_price: $('input[name="unitPrice"]', row).value,
          currency: $('select[name="currency"]', row).value
        }))
      };
      if (event.submitter?.dataset.quoteAction === 'send') payload.status = 'quoted';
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
