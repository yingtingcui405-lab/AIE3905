(() => {
'use strict';
  const dict = {
    zh: {catalog:'配件目录',headline:'为合适的车型，<br>找到合适的配件。',intro:'从零件编号到车型适配，按你的需求找到配件。',demo:'模拟商品目录 · 所有经营数据均为合成数据',demoShort:'合成测试商品',search:'搜索',searchHint:'搜索商品名称、SKU、OE 或制造商编号',tryOE:'试试 OE：',illustrationNote:'照片旁标明图中件号及已核实的差异。',filters:'筛选商品',yourVehicle:'选择你的车型',make:'汽车品牌',model:'车型',year:'年款',engine:'发动机',vehicleHint:'选择车型、年款和发动机后再判断适配；此处车型均为虚构测试资料。',category:'配件分类',brand:'商品品牌',minPrice:'最低价',maxPrice:'最高价',inStockOnly:'仅显示有货',apply:'应用筛选',reset:'清除筛选',sort:'排序',sortName:'按商品名称',sortLow:'价格从低到高',sortHigh:'价格从高到低',sortNew:'最近更新',loading:'正在获取商品…',all:'全部',choose:'请选择',found:'件商品',details:'查看详情',inStock:'有货',outStock:'暂时缺货',unknownStock:'库存待确认',unknownPrice:'价格待确认',available:'可售',units:'件',confirmed:'符合所选车型条件 · 模拟适配',not_compatible:'不符合所选车型条件',unknown:'适配信息不足，需进一步确认',selectVehicle:'选择完整车型以查看适配结果',backCatalog:'返回商品目录',empty:'没有找到符合条件的商品',emptyHelp:'尝试其他 OE 编号，或放宽品牌、价格和车型条件。',unavailable:'商品目录暂时不可用',unavailableHelp:'暂时无法确认最新价格、库存或上架状态，请稍后重试。',notFound:'商品不存在或暂不可展示',notFoundHelp:'该商品可能已下架，请返回目录选择其他商品。',retry:'重新加载',prev:'上一页',next:'下一页',page:'页',updated:'价格及库存同步于',missingImage:'暂无商品图片',illustration:'暂无经核验可展示的实物照片',mpn:'制造商编号',oe:'OE 参考编号',oeNote:'以下均为合成测试编号，不代表真实原厂认证或替代保证。',noOE:'尚无 OE 参考资料',specifications:'规格与包装',fitments:'车型适配条件',fitmentsNote:'必须同时满足年款、发动机和安装限制；品牌相同不代表适配。这里的关系均为合成测试数据。',noFitments:'尚无足够适配资料，请咨询确认。',position:'安装位置',limits:'限制与说明',status:'适配结果',alternatives:'替代与关联商品',noAlternatives:'暂无已登记的替代关系',equivalent:'模拟等效替代',conditional:'有条件替代 · 需确认',related:'相关产品 · 不可直接替换',number_cross_reference:'仅编号交叉引用',inquiry:'联系询价',manufacturer:'制造商',condition:'商品状态',new:'新品',remanufactured:'再制造品',packageQuantity:'包装数量',weight:'重量',dimensions:'长 × 宽 × 高',packaging:'包装方式',warranty:'质保与退换货',checkVehicle:'检查适配',spec_source:'全部规格为模拟值',currency:'人民币',noPriceNote:'此商品尚未提供当前售价。',noStockNote:'请联系确认供货时间。'},
    ru: {catalog:'КАТАЛОГ',headline:'Детали, которые<br>подходят вам.',intro:'Подбор по номеру, автомобилю и характеристикам.',demo:'Демонстрационный каталог · синтетические данные',demoShort:'Синтетические тестовые товары',search:'Найти',searchHint:'Название, SKU, OE или номер производителя',tryOE:'Пример OE:',illustrationNote:'У фотографии указаны артикул снятой детали и проверенные различия.',filters:'Фильтры',yourVehicle:'Ваш автомобиль',make:'Марка авто',model:'Модель',year:'Год',engine:'Двигатель',vehicleHint:'Для проверки нужны модель, год и двигатель. Все автомобили здесь вымышленные.',category:'Категория',brand:'Бренд',minPrice:'Цена от',maxPrice:'Цена до',inStockOnly:'Только в наличии',apply:'Применить',reset:'Сбросить фильтры',sort:'Сортировка',sortName:'По названию',sortLow:'Сначала дешевле',sortHigh:'Сначала дороже',sortNew:'Недавно обновлённые',loading:'Загрузка товаров…',all:'Все',choose:'Выберите',found:'товаров',details:'Подробнее',inStock:'В наличии',outStock:'Нет в наличии',unknownStock:'Наличие уточняется',unknownPrice:'Цена по запросу',available:'Доступно',units:'шт.',confirmed:'Подходит по условиям · демо',not_compatible:'Не подходит по условиям',unknown:'Совместимость не подтверждена',selectVehicle:'Выберите автомобиль для проверки',backCatalog:'Каталог деталей',empty:'Подходящие товары не найдены',emptyHelp:'Проверьте OE или измените фильтры автомобиля, бренда и цены.',unavailable:'Каталог временно недоступен',unavailableHelp:'Не удалось подтвердить актуальные цены, наличие или публикацию. Повторите позже.',notFound:'Товар недоступен',notFoundHelp:'Возможно, товар снят с публикации. Выберите другой в каталоге.',retry:'Повторить',prev:'Назад',next:'Далее',page:'Стр.',updated:'Цены и наличие обновлены',missingImage:'Изображение отсутствует',illustration:'Проверенных фотографий для показа пока нет',mpn:'Номер производителя',oe:'OE-номера',oeNote:'Синтетические тестовые номера: не подтверждают оригинальность или реальную взаимозаменяемость.',noOE:'OE-номера пока не указаны',specifications:'Характеристики и упаковка',fitments:'Применяемость',fitmentsNote:'Проверяйте год, двигатель и ограничения. Совпадение марки не означает совместимость. Все связи — демонстрационные.',noFitments:'Данных для подтверждения применяемости недостаточно.',position:'Положение',limits:'Ограничения',status:'Результат',alternatives:'Аналоги и связанные товары',noAlternatives:'Связи пока не зарегистрированы',equivalent:'Условный эквивалент · демо',conditional:'Условная замена · уточните',related:'Связанный товар · не замена',number_cross_reference:'Только кросс-номер',inquiry:'Отправить запрос',manufacturer:'Производитель',condition:'Состояние',new:'Новый',remanufactured:'Восстановленный',packageQuantity:'В упаковке',weight:'Вес',dimensions:'Д × Ш × В',packaging:'Упаковка',warranty:'Гарантия и возврат',checkVehicle:'Проверить',spec_source:'Все характеристики синтетические',currency:'Юань',noPriceNote:'Актуальная цена ещё не предоставлена.',noStockNote:'Уточните срок поставки.'}
  };
  Object.assign(dict.ru,{favorite:'В избранное',favoriteAdded:'Добавлено в избранное',actionFailed:'Не удалось выполнить действие. Повторите попытку.'});
  Object.assign(dict.en||(dict.en={}),{favorite:'Save favourite',favoriteAdded:'Added to favourites',actionFailed:'Could not complete the action. Please try again.'});
  const categories = {
    'accessory-kit-disc-brake-pad':['制动片附件包','Комплект принадлежностей колодок'],'brake-pad-set-disc-brake':['盘式制动片套装','Комплект тормозных колодок'],'brake-disc':['制动盘','Тормозной диск'],'brake-drum':['制动鼓','Тормозной барабан'],'wheel-speed-sensor':['轮速传感器','Датчик частоты вращения колеса'],'brake-master-cylinder':['制动主缸','Главный тормозной цилиндр'],'brake-caliper':['制动卡钳','Тормозной суппорт'],'brake-hose':['制动软管','Тормозной шланг'],'spark-plug':['火花塞','Свеча зажигания'],'glow-plug':['预热塞','Свеча накаливания'],
    'engine-parts':['发动机配件','Двигатель'],'brake-system':['制动系统','Тормоза'],'filters':['滤清器','Фильтры'],'electrical-parts':['电气配件','Электрика'],'suspension-parts':['悬架系统','Подвеска'],'transmission-parts':['传动系统','Трансмиссия'],'cooling-system':['冷却系统','Охлаждение'],'body-parts':['车身配件','Кузов']
  };
  const specNames={manufacturer_stock_code:['厂家库存编码（非 GTIN）','Код производителя (не GTIN)'],manufacturer_article_code:['厂家商品编码','Артикул производителя'],material:['材质','Материал'],pieces:['件数','Количество'],axle:['车轴','Ось'],thread:['螺纹','Резьба'],filter_type:['滤芯类型','Тип фильтра'],voltage_v:['电压 / V','Напряжение / V'],pins:['引脚数','Контакты'],connector:['连接器','Разъём'],type:['类型','Тип'],mount:['安装形式','Крепление'],outer_splines:['外花键','Наружные шлицы'],inner_splines:['内花键','Внутренние шлицы'],housing:['壳体','Корпус'],impeller_blades:['叶轮叶片数','Лопасти'],side:['侧别','Сторона'],adjustment:['调节方式','Регулировка'],heated:['加热','Обогрев']};
  Object.assign(dict.zh,{
    catalog:'配件采购',headline:'找对零件，让采购更简单。',intro:'按编号查找，按车型确认。为维修、批发与日常采购准备。',demo:'模拟采购环境 · 合成资料 · 无真实付款或发货',shortDemo:'模拟数据',grid:'卡片',list:'采购列表',view:'显示方式',sortBrand:'按品牌',sortStock:'库存优先',sortRelevant:'相关性',conditionFilter:'商品状态',typeFilter:'零件类型',positionFilter:'安装位置',stockFilter:'供货状态',hasAlternatives:'有替代件',front:'前部',rear:'后部',left:'左侧',right:'右侧','specified assembly':'指定总成',selectedVehicle:'当前车辆',clearVehicle:'清除车辆',vinNote:'VIN 解码暂未接入；请按车型条件选配。',recent:'最近搜索',copy:'复制',copied:'已复制',copyFallback:'复制不可用，请选中编号复制',cart:'购物车',rfq:'询价单',bulk:'批量采购',compare:'商品对比',history:'我的记录',addCart:'加入购物车',addRFQ:'加入询价单',added:'已加入清单',compareAdded:'已加入对比',compareLimit:'最多对比 4 件商品',favorite:'收藏',favoriteAdded:'已加入收藏',actionFailed:'操作未完成，请稍后重试。',quantity:'数量',remove:'移除',clear:'清空',subtotal:'小计',total:'商品合计',partialTotal:'已知价格合计',currencyNote:'仅商品金额，不含运费与税费计算',noReservation:'模拟流程不付款、不发货，也不预留或扣减 ERP 库存。',moq:'起订量',multiple:'订购倍数',package:'包装',unit:'单位',unknownETA:'交货时间待确认',priceTiers:'批量及客户专价需询价确认',openImage:'放大图片',close:'关闭',selected:'已选择',procurement:'采购中心',continueShopping:'继续选购',emptyCart:'购物车还没有商品',emptyRFQ:'询价单还没有商品',emptyCompare:'选择 2–4 件商品开始对比',emptyHistory:'当前浏览器会话暂无记录',refreshQuote:'重新核验价格与库存',reviewChanges:'价格、库存或规则有变化，请核对后继续',quoteReady:'当前价格与库存已核验',checkout:'填写测试收货信息',confirmOrder:'确认生成模拟订单',submitRFQ:'提交模拟询价',reviewStep:'1 · 核对商品',customerStep:'2 · 测试客户资料',confirmStep:'3 · 确认记录',nameField:'联系人',emailField:'邮箱',companyField:'公司（选填）',phoneField:'电话（选填）',addressField:'测试收货地址',notesField:'备注（选填）',testCustomerNote:'仅填写测试信息。本次记录只保存在本机，不会发送给企业。',acknowledge:'我确认这是模拟请求，不会付款、发货或预留库存。',orderCreated:'模拟订单已保存',rfqCreated:'模拟询价已保存',recordNumber:'记录编号',createdAt:'创建时间',recordStatus:'状态',simulation_confirmed:'模拟订单已确认',simulation_received:'模拟询价已接收',not_dispatched:'未发货',not_requested:'无需付款',viewRecord:'查看记录',ownedSession:'仅当前浏览器会话可查看；清除 Cookie 后无法通过此会话找回。',bulkHint:'每行填写 SKU / OE / 制造商编号，末尾加数量；最多 30 行。',bulkPlaceholder:'CAT-TEST-BRAKE-A, 2\nSIM OE 002 100, 2\nCAT-TEST-UNKNOWN, 1',match:'匹配清单',chooseProduct:'选择对应商品',MATCHED:'已匹配',CHOOSE_MATCH:'多个匹配，请选择',NO_MATCH:'编号未找到',INVALID_BULK_LINE:'格式错误：编号后需填写数量',bulkAddCart:'选中商品加入购物车',bulkAddRFQ:'选中商品加入询价',bulkSelectRequired:'请至少选择一个匹配商品',bulkCartUnavailable:'缺价或缺货商品请加入询价单',allSpecifications:'完整规格',numberReferences:'编号与交叉引用',relationNotes:'替代关系与限制',back:'返回',retryReview:'返回重新核验',validation:'请检查标出的字段',INVALID_QUANTITY:'数量必须为 1–100000 的整数',BELOW_MOQ:'数量低于起订量',INVALID_MULTIPLE:'数量不符合订购倍数',INSUFFICIENT_STOCK:'数量超过当前可售库存',STOCK_UNKNOWN:'库存尚未确认，暂不能下单',PRICE_UNAVAILABLE:'价格尚未确认，请加入询价单',PRODUCT_UNAVAILABLE:'商品已下架或不可销售',MIXED_CURRENCY:'不同币种需要分别下单',SOURCE_UNAVAILABLE:'ERP 暂不可用，请稍后重新核验',QUOTE_CHANGED:'价格、库存或规则已变化，请重新核验并确认',QUOTE_EXPIRED:'本次核验已过期，请重新核验',CHECKOUT_BLOCKED:'有商品不满足下单条件，请修改清单',RFQ_BLOCKED:'请检查商品状态与询价数量',INVALID_CUSTOMER:'请填写有效的测试联系人和地址',INVALID_EMAIL:'请填写有效的测试邮箱',SESSION_REQUIRED:'会话已过期，请重新打开采购页面',DOCUMENT_NOT_FOUND:'当前会话无法查看此记录',IDEMPOTENCY_CONFLICT:'本次请求内容已变化，请重新核验',unexpectedError:'请求未完成，未确认成功，请重试',multiFitment:'适配资料见详情',maxCompare:'对比清单',type_gaskets:'密封垫套件',type_brake_pads:'制动片',type_oil_filter:'机油滤清器',type_ignition_coil:'点火线圈',type_shock_absorber:'减振器',type_cv_joint:'等速万向节',type_water_pump:'水泵',type_mirror:'后视镜',type_other:'其他',new:'新品',remanufactured:'再制造品',all:'全部',noOE:'OE 资料待补充',selectVehicle:'选择车辆确认适配',spec_source:'模拟规格',unknown:'适配未知',confirmed:'符合所选车型 · 模拟适配',not_compatible:'不符合所选车型',unknownStock:'库存待确认',outStock:'缺货',inStock:'有货',noFitmentGuarantee:'请核对安装位置和限制；未知不能视为适配。',fitmentRule2017:'仅 2017–2020 年款及 SIM-E16 发动机适用。',fitmentRuleE20:'此模拟规则明确排除 SIM-E20 发动机。',fitmentRuleE18:'仅 SIM-E18 发动机适用。',outsideYears:'不在明确限定的适用年款内。',relationRule:'合成替代关系；须核对年款、发动机与安装限制。',newlyDiscovered:'新同步商品',model:'车型',currentQuote:'当前估算',order:'订单',rfqRecord:'询价记录',noSelection:'未选择车辆',fitmentAuto:'选齐车辆条件后自动筛选适配商品',clearRecent:'清除最近搜索',buyBox:'采购信息',compareDifferent:'比较编号、规格与供货状态',materials:'规格',stockNotReserved:'库存未预留',stockUpdated:'最新库存',unavailableAction:'请询价确认',confirmSelection:'确认清单',photoIllustration:'类别示意 · 非实物照片'
  });
  Object.assign(dict.ru,{
    catalog:'КАТАЛОГ ДЕТАЛЕЙ',headline:'Точные детали. Удобные закупки.',intro:'Поиск по номеру. Проверка по автомобилю. Для сервиса, опта и личных покупок.',demo:'Демо-закупки · синтетические данные · без оплаты и доставки',shortDemo:'Демо-данные',grid:'Карточки',list:'Список',view:'Вид',sortBrand:'По бренду',sortStock:'Наличие сначала',sortRelevant:'По релевантности',conditionFilter:'Состояние',typeFilter:'Тип детали',positionFilter:'Положение',stockFilter:'Наличие',hasAlternatives:'Есть аналоги',front:'Передняя ось',rear:'Задняя ось',left:'Слева',right:'Справа','specified assembly':'Указанный узел',selectedVehicle:'Ваш автомобиль',clearVehicle:'Сбросить авто',vinNote:'VIN-декодирование не подключено. Используйте параметры автомобиля.',recent:'Недавние запросы',copy:'Копировать',copied:'Скопировано',copyFallback:'Выделите и скопируйте номер вручную',cart:'Корзина',rfq:'Запрос цены',bulk:'Быстрый заказ',compare:'Сравнение',history:'Мои записи',addCart:'В корзину',addRFQ:'В запрос цены',added:'Добавлено в список',compareAdded:'Добавлено к сравнению',compareLimit:'Можно сравнить до 4 товаров',quantity:'Количество',remove:'Удалить',clear:'Очистить',subtotal:'Сумма',total:'Итого за товары',partialTotal:'Итого по известным ценам',currencyNote:'Только товары; доставка и налоги не рассчитаны',noReservation:'Демо: без оплаты, отправки, резервирования и списания со склада ERP.',moq:'Мин. заказ',multiple:'Кратность',package:'Упаковка',unit:'Единица',unknownETA:'Срок поставки уточняется',priceTiers:'Оптовые и персональные цены — по запросу',openImage:'Увеличить фото',close:'Закрыть',selected:'Выбрано',procurement:'Центр закупок',continueShopping:'Продолжить подбор',emptyCart:'Корзина пока пуста',emptyRFQ:'В запросе пока нет товаров',emptyCompare:'Выберите 2–4 товара для сравнения',emptyHistory:'В этой сессии пока нет записей',refreshQuote:'Проверить цены и наличие',reviewChanges:'Цена, наличие или правила изменились. Проверьте список.',quoteReady:'Актуальные цены и наличие проверены',checkout:'Тестовые данные доставки',confirmOrder:'Создать демо-заказ',submitRFQ:'Отправить демо-запрос',reviewStep:'1 · Проверка товаров',customerStep:'2 · Тестовые данные',confirmStep:'3 · Подтверждение',nameField:'Контактное лицо',emailField:'Email',companyField:'Компания (необязательно)',phoneField:'Телефон (необязательно)',addressField:'Тестовый адрес доставки',notesField:'Примечание (необязательно)',testCustomerNote:'Используйте только тестовые данные. Запись сохраняется локально и не отправляется компании.',acknowledge:'Это демо-запрос: без оплаты, доставки и резервирования.',orderCreated:'Демо-заказ сохранён',rfqCreated:'Демо-запрос сохранён',recordNumber:'Номер записи',createdAt:'Дата создания',recordStatus:'Статус',simulation_confirmed:'Демо-заказ подтверждён',simulation_received:'Демо-запрос получен',not_dispatched:'Не отправлено',not_requested:'Оплата не требуется',viewRecord:'Открыть запись',ownedSession:'Доступно только в этой браузерной сессии. После удаления Cookie доступ будет потерян.',bulkHint:'Одна строка: SKU / OE / номер производителя и количество. До 30 строк.',bulkPlaceholder:'CAT-TEST-BRAKE-A, 2\nSIM OE 002 100, 2\nCAT-TEST-UNKNOWN, 1',match:'Найти товары',chooseProduct:'Выберите товар',MATCHED:'Найдено',CHOOSE_MATCH:'Несколько вариантов — выберите',NO_MATCH:'Номер не найден',INVALID_BULK_LINE:'Укажите количество после номера',bulkAddCart:'Выбранное в корзину',bulkAddRFQ:'Выбранное в запрос',bulkSelectRequired:'Выберите хотя бы один товар',bulkCartUnavailable:'Товары без цены или наличия добавьте в запрос',allSpecifications:'Характеристики',numberReferences:'Номера и кросс-ссылки',relationNotes:'Связи и ограничения',back:'Назад',retryReview:'Вернуться к проверке',validation:'Проверьте выделенные поля',INVALID_QUANTITY:'Количество: целое число от 1 до 100000',BELOW_MOQ:'Меньше минимального заказа',INVALID_MULTIPLE:'Количество не соответствует кратности',INSUFFICIENT_STOCK:'Недостаточно доступного остатка',STOCK_UNKNOWN:'Наличие не подтверждено — заказ недоступен',PRICE_UNAVAILABLE:'Цена не подтверждена — отправьте запрос',PRODUCT_UNAVAILABLE:'Товар снят с публикации или недоступен',MIXED_CURRENCY:'Оформите валюты отдельными заказами',SOURCE_UNAVAILABLE:'ERP недоступна. Повторите проверку позже.',QUOTE_CHANGED:'Цена, наличие или правила изменились. Проверьте заново.',QUOTE_EXPIRED:'Проверка устарела. Обновите цены и наличие.',CHECKOUT_BLOCKED:'Некоторые товары нельзя заказать. Исправьте список.',RFQ_BLOCKED:'Проверьте товары и количество в запросе.',INVALID_CUSTOMER:'Укажите корректные тестовые контактные данные и адрес.',INVALID_EMAIL:'Укажите корректный тестовый email.',SESSION_REQUIRED:'Сессия истекла. Откройте страницу закупок снова.',DOCUMENT_NOT_FOUND:'Запись недоступна в этой сессии.',IDEMPOTENCY_CONFLICT:'Содержимое запроса изменилось. Повторите проверку.',unexpectedError:'Запрос не завершён. Успех не подтверждён; повторите.',multiFitment:'Применяемость — в карточке',maxCompare:'Список сравнения',type_gaskets:'Комплект прокладок',type_brake_pads:'Колодки',type_oil_filter:'Масляный фильтр',type_ignition_coil:'Катушка зажигания',type_shock_absorber:'Амортизатор',type_cv_joint:'ШРУС',type_water_pump:'Водяной насос',type_mirror:'Зеркало',type_other:'Другое',new:'Новый',remanufactured:'Восстановленный',all:'Все',noOE:'OE пока не указан',selectVehicle:'Выберите автомобиль',spec_source:'Демо-характеристики',unknown:'Применяемость неизвестна',confirmed:'Подходит по условиям · демо',not_compatible:'Не подходит по условиям',unknownStock:'Наличие уточняется',outStock:'Нет в наличии',inStock:'В наличии',noFitmentGuarantee:'Проверьте положение и ограничения. Неизвестно не означает подходит.',fitmentRule2017:'Только 2017–2020 годы и двигатель SIM-E16.',fitmentRuleE20:'Двигатель SIM-E20 явно исключён в этом демо-правиле.',fitmentRuleE18:'Только двигатель SIM-E18.',outsideYears:'Год вне явно указанного диапазона.',relationRule:'Синтетическая связь: проверьте год, двигатель и ограничения установки.',newlyDiscovered:'Новый товар',model:'Модель',currentQuote:'Текущая оценка',order:'Заказ',rfqRecord:'Запрос цены',noSelection:'Автомобиль не выбран',fitmentAuto:'После выбора всех параметров покажем подходящие товары',clearRecent:'Очистить историю',buyBox:'Для закупки',compareDifferent:'Сравните номера, характеристики и наличие',materials:'Параметры',stockNotReserved:'Остаток не зарезервирован',stockUpdated:'Актуальное наличие',unavailableAction:'Уточните в запросе',confirmSelection:'Подтвердить список',photoIllustration:'Проверенных фотографий для показа пока нет'
  });
  Object.assign(dict.zh,{priceLabel:'售价',oeReferences:'OE 参考编号',crossReferences:'交叉引用编号',erpName:'ERP 商品名称',INVALID_ITEMS:'每单限 1–50 种商品，请检查清单。',INVALID_PARAMETER:'请求参数不正确，请重新操作。',INVALID_CUSTOMER:'请检查客户资料和字段长度。',JSON_REQUIRED:'请求格式错误，请刷新重试。',INTERNAL_ERROR:'暂时无法完成，请稍后重试。',INVALID_ORDER_RULES:'订购规则暂不可确认。',SESSION_REQUIRED:'会话已过期，请刷新后重试。',ORIGIN_REJECTED:'请求来源不符，请从本网站操作。',CSRF_REJECTED:'会话校验失败，请刷新重试。',INVALID_IDEMPOTENCY_KEY:'提交标识无效，请重新确认清单。',QUOTE_REQUIRED:'请先检查购物车并确认。',BULK_LIMIT:'一次请输入 1–30 行。'});
  Object.assign(dict.ru,{priceLabel:'Цена',oeReferences:'Номера OE',crossReferences:'Перекрёстные номера',erpName:'Название в ERP',INVALID_ITEMS:'В списке должно быть от 1 до 50 товаров.',INVALID_PARAMETER:'Неверные параметры. Повторите действие.',INVALID_CUSTOMER:'Проверьте данные клиента и длину полей.',JSON_REQUIRED:'Ошибка формата. Обновите страницу.',INTERNAL_ERROR:'Не удалось выполнить запрос. Повторите позже.',INVALID_ORDER_RULES:'Правила заказа пока недоступны.',SESSION_REQUIRED:'Сессия истекла. Обновите страницу.',ORIGIN_REJECTED:'Отправляйте запрос с этого сайта.',CSRF_REJECTED:'Проверка сессии не пройдена. Обновите страницу.',INVALID_IDEMPOTENCY_KEY:'Неверный идентификатор запроса.',QUOTE_REQUIRED:'Сначала проверьте корзину.',BULK_LIMIT:'Введите от 1 до 30 строк.'});
  const L=window.GDCatalogLanguages;
  function applyLanguages(){for(const l of ['zh','ru','en'])Object.assign(dict[l]||(dict[l]={}),L.patches[l]);}
  applyLanguages();
  let lang=document.documentElement.lang.startsWith('zh')?'zh':document.documentElement.lang==='en'?'en':'ru';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=k=>(!sourceResolved&&['demo','demoShort','vehicleHint','illustrationNote'].includes(k)?dict[lang].loading:dict[lang][k])||(/^[A-Z_]+$/.test(k)||/fetch|abort|network|Load failed/i.test(k)?dict[lang].unexpectedError:k);
  const loc=v=>typeof v==='object'&&v?(v[lang]||(lang==='en'?(v.code?({Piece:'pc',Set:'set',Container:'container',Bottle:'bottle'}[v.code]||v.code):v.scope||L.inline[v.zh]||''):v.ru||v.zh||'')):v||'';
  const title=p=>lang==='en'?String(p.names?.en||p.name).replaceAll('HandlРµ','Handle'):loc(p.names)||p.name;
  const price=p=>p.price?`${new Intl.NumberFormat(lang==='zh'?'zh-CN':lang==='en'?'en-GB':'ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(p.price.amount))} <small>${esc(p.price.currency)}</small>`:t('unknownPrice');
  const stock=p=>{const a=p.availability;return t(a.stock_status==='in_stock'?'inStock':a.stock_status==='out_of_stock'?'outStock':'unknownStock')+(a.quantity_available>0?' · '+a.quantity_available+' '+t('units'):'')};
  const valueMap={'ceramic':['陶瓷','Керамика'],'semi-metallic':['半金属','Полуметалл'],'low-metallic':['低金属','Низкометаллический'],'composite':['复合材料','Композит'],'graphite':['石墨','Графит'],'multi-layer-steel':['多层钢','Многослойная сталь'],'cellulose':['纤维素','Целлюлоза'],'synthetic-fiber':['合成纤维','Синтетическое волокно'],'mixed-fiber':['混合纤维','Смешанное волокно'],'steel':['钢','Сталь'],'alloy-steel':['合金钢','Легированная сталь'],'hardened-steel':['淬硬钢','Закалённая сталь'],'aluminium':['铝','Алюминий'],'gas':['充气式','Газовый'],'electric':['电动','Электрический'],'spin-on':['旋装式','Навинчиваемый']};
  const value=v=>typeof v==='boolean'?(lang==='en'?(v?'Yes':'No'):lang==='zh'?(v?'有':'无'):(v?'Да':'Нет')):(lang==='en'?dict.en[v]||String(v??'—'):valueMap[v]?.[lang==='zh'?0:1]||dict[lang][v]||String(v??'—'));
  Object.assign(specNames,{
  "filter_design": [
    "滤芯结构",
    "Конструкция фильтра"
  ],
  "outer_diameter_mm": [
    "外径 (mm)",
    "Наружный диаметр (мм)"
  ],
  "inner_diameter_mm": [
    "内径 B (mm)",
    "Внутренний диаметр B (мм)"
  ],
  "inner_diameter_1_mm": [
    "内径 C (mm)",
    "Внутренний диаметр C (мм)"
  ],
  "height_mm": [
    "高度 (mm)",
    "Высота (мм)"
  ],
  "supplied_with_seal": [
    "随附密封圈",
    "Уплотнение в комплекте"
  ],
  "anti_drain_valve": [
    "止回阀",
    "Противодренажный клапан"
  ],
  "anti_siphon_valve": [
    "防虹吸阀",
    "Антисифонный клапан"
  ],
  "bypass_valve": [
    "旁通阀",
    "Перепускной клапан"
  ],
  "type_code": [
    "厂家型号",
    "Обозначение производителя"
  ],
  "electrode_material_catalogue": [
    "电极材质（目录）",
    "Материал электродов по каталогу"
  ],
  "thread_length_mm": [
    "螺纹长度 (mm)",
    "Длина резьбы (мм)"
  ],
  "width_across_flats_mm": [
    "扳手对边 (mm)",
    "Размер ключа (мм)"
  ],
  "electrode_gap_mm": [
    "电极间隙 (mm)",
    "Зазор (мм)"
  ],
  "seat_type": [
    "密封座型式",
    "Тип посадки"
  ],
  "connection_type": [
    "接头型式",
    "Тип вывода"
  ],
  "interference_suppression": [
    "抗干扰标识",
    "Обозначение помехоподавления"
  ],
  "heat_range_code": [
    "热值代码",
    "Калильное число"
  ],
  "manufacturer_search_code": [
    "厂家检索码",
    "Поисковый номер"
  ],
  "tool_profile": [
    "工具型式",
    "Профиль ключа"
  ],
  "viscosity_grade": [
    "黏度等级",
    "Класс вязкости"
  ],
  "formulation": [
    "油品类型",
    "Тип масла"
  ],
  "net_volume_l": [
    "净含量 (L)",
    "Объём (л)"
  ],
  "market_variant": [
    "包装适用市场",
    "Рынок поставки"
  ],
  "disc_thickness_mm": [
    "公称厚度 (mm)",
    "Номинальная толщина (мм)"
  ],
  "minimum_thickness_mm": [
    "最小厚度 (mm)",
    "Минимальная толщина (мм)"
  ],
  "height_catalogue_mm": [
    "目录高度 (mm)",
    "Высота по каталогу (мм)"
  ],
  "height_engineering_drawing_mm": [
    "图纸高度 (mm)",
    "Высота по чертежу (мм)"
  ],
  "centering_diameter_mm": [
    "中心孔径 (mm)",
    "Центровочный диаметр (мм)"
  ],
  "bolt_circle_mm": [
    "螺栓分布圆直径 (mm)",
    "Диаметр окружности крепёжных отверстий (мм)"
  ],
  "hole_count": [
    "安装孔数",
    "Количество крепёжных отверстий"
  ],
  "disc_type": [
    "制动盘型式",
    "Тип диска"
  ]
});
  Object.assign(categories,{"engine-oil":["发动机油","Моторное масло"],"oil-filter-element":["机油滤芯","Масляный фильтрующий элемент"]});
  Object.assign(categories,{
    'body-panel':['车身板件','Кузовная панель'],'door-mirror-component':['后视镜配件','Деталь наружного зеркала'],
    'targa-roof-component':['Targa 车顶配件','Деталь крыши Targa'],'tail-light-housing':['尾灯壳','Корпус заднего фонаря'],
    'defender-floor-mat-kit':['Defender 脚垫套件','Комплект ковриков Defender'],'engine-air-filter':['发动机空气滤芯','Воздушный фильтр двигателя'],
    'cabin-air-filter':['空调滤芯','Салонный фильтр'],'vehicle-light-bulb':['车灯灯泡','Автомобильная лампа']
  });
  Object.assign(specNames,{
    tightening_torque_nm:['拧紧扭矩 (N·m)','Момент затяжки (Н·м)'],tightening_torque_range_nm:['拧紧扭矩范围 (N·m)','Диапазон момента затяжки (Н·м)'],spark_position_mm:['点火位置 (mm)','Положение искры (мм)'],heating_version:['预热型式','Тип нагрева'],supplied_with_nut:['随附螺母','С гайкой'],
    supplied_with_oil_drain_screw:['随附放油螺钉','Со сливной пробкой'],thread_size:['螺纹规格','Размер резьбы'],overall_length_mm:['总长 (mm)','Общая длина (мм)'],connector_type:['接头型式','Тип соединения'],plug_construction:['结构型式','Конструкция свечи'],
    belt_design:['带体结构','Конструкция ремня'],profile_designation:['断面规格','Обозначение профиля'],rib_count:['楔数','Количество ручьёв'],
    effective_length_mm:['有效长度 (mm)','Эффективная длина (мм)'],driven_accessory:['所驱动的附件','Приводимый агрегат'],
    mat_type:['脚垫类型','Тип ковриков'],seat_count:['座位数','Количество мест'],logo:['标识','Эмблема'],
    body_style:['车身型式','Тип кузова'],variant:['版本','Исполнение'],finish:['表面处理','Покрытие'],finish_code:['涂层代码','Код покрытия'],
    construction:['结构或材质','Конструкция / материал'],panel_type:['板件类型','Тип панели'],housing_type:['壳体种类','Тип корпуса'],
    component_type:['部件类型','Тип детали'],steering_layout:['驾驶位','Расположение руля'],factory_option_codes:['原厂装备代码','Коды оснащения'],
    catalogue_version:['目录版本','Версия в каталоге'],installation_position:['安装位置','Место установки'],installation_side:['安装侧','Сторона установки'],
    manufacturer_article_version:['厂家资料版本','Версия документа производителя'],outer_diameter_1_mm:['另一外径 (mm)','Второй наружный диаметр (мм)'],
    length_mm:['长度 (mm)','Длина (мм)'],width_mm:['宽度 (mm)','Ширина (мм)'],tool_profile:['工具型式','Профиль инструмента']
  });
  Object.assign(valueMap,{
    'passenger compartment':['乘员舱','Салон автомобиля'],'engine oil filter':['发动机机油滤清器','Масляный фильтр двигателя'],'Engine air filter element':['发动机空气滤芯','Воздушный фильтрующий элемент двигателя'],
    'Activated Carbon Filter':['活性炭滤芯','Фильтр с активированным углём'],'Metal-free filter element':['无金属滤芯','Безметалловый фильтрующий элемент'],
    'Particulate Filter':['颗粒物滤芯','Противопылевой фильтр'],'Flat seat':['平座','Плоское седло'],'Double Platinum':['双铂金','Двойная платина'],
    'Ventilated':['通风式','Вентилируемый'],'Front':['前桥','Передняя ось'],'LHD':['左舵','Левый руль'],'RHD':['右舵','Правый руль'],
    'Prime coated':['底漆','Грунтованное покрытие'],'thin sheet metal':['薄板金属','Тонколистовой металл'],'Fender':['翼子板','Крыло'],
    'Side panel':['侧围板','Боковая панель'],'Lid':['盖板','Крышка'],'Deep-sided rubber':['高边橡胶','Резиновые с высоким бортом'],
    'Premium carpet':['高级绒面','Ворсовые Premium'],'Tail light housing':['尾灯壳','Корпус заднего фонаря'],'US version':['美国版','Версия для США'],
    'Manually adjustable door mirror base':['手动后视镜底座','Основание зеркала с ручной регулировкой'],
    'Electrically adjustable door mirror base':['电动后视镜底座','Основание зеркала с электрорегулировкой'],
    'Lower door mirror cover':['后视镜下盖','Нижняя накладка зеркала'],'Door mirror housing':['后视镜壳体','Корпус наружного зеркала'],
    'Complete Targa roof':['Targa 完整车顶','Крыша Targa в сборе'],'Roof anti-theft protection':['车顶防盗装置','Защита крыши от кражи'],
    'smooth outer cover':['平滑外面层','Гладкое наружное покрытие'],'embossed outer cover':['压纹外面层','Тиснёное наружное покрытие'],
    'Fog light':['雾灯','Противотуманная фара'],'Headlight / fog light':['大灯／雾灯','Фара / противотуманная фара']
  });
  Object.assign(specNames,{net_weight_g:['产品净重（g）','Масса нетто (г)'],gross_weight_g:['商品毛重（g）','Масса брутто (г)']});
  Object.assign(specNames,{
  "generation": [
    "车型代际",
    "Поколение автомобиля"
  ],
  "carpet_mass_g_m2": [
    "绒面单位面积质量（g/m²）",
    "Поверхностная плотность ворсового покрытия (г/м²)"
  ],
  "waterproof_backing": [
    "背衬防水性",
    "Водостойкость основы"
  ],
  "finish": [
    "表面处理／饰色",
    "Отделка / цвет"
  ]
});
  Object.assign(valueMap,{
  "L663": [
    "L663",
    "L663"
  ],
  "Waterproof": [
    "防水",
    "Водонепроницаемая"
  ],
  "Ebony": [
    "乌木黑（Ebony）",
    "Чёрный Ebony"
  ],
  "Market exclusions differ by catalogue edition": [
    "包装市场限制见各版厂家目录",
    "Ограничения по рынкам указаны для каждого выпуска каталога"
  ]
});
  Object.assign(categories,{
  "genuine-o-ring-seal": [
    "原厂 O 形密封圈",
    "Оригинальное уплотнительное кольцо круглого сечения"
  ],
  "lambda-sensor": [
    "氧传感器",
    "Датчик кислорода"
  ]
});
  Object.assign(specNames,{
  "seal_type": [
    "密封件型式",
    "Тип уплотнения"
  ],
  "inner_diameter_mm": [
    "内径（mm）",
    "Внутренний диаметр (мм)"
  ],
  "cross_section_mm": [
    "截面直径（mm）",
    "Диаметр сечения (мм)"
  ],
  "illustration_position": [
    "原厂图板／位置",
    "Заводская иллюстрация / позиция"
  ],
  "installation_assembly": [
    "安装总成",
    "Узел установки"
  ],
  "sensor_design": [
    "传感器结构与信号型式",
    "Конструкция и тип сигнала"
  ],
  "wire_count": [
    "导线数",
    "Количество проводов"
  ],
  "pin_count": [
    "针脚数",
    "Количество выводов"
  ],
  "cable_length_mm": [
    "导线长度（mm）",
    "Длина кабеля (мм)"
  ],
  "installation_form": [
    "安装形式",
    "Тип установки"
  ]
});
  Object.assign(valueMap,{
  "O-ring": [
    "O 形密封圈",
    "Уплотнительное кольцо круглого сечения"
  ],
  "Crankcase": [
    "曲轴箱",
    "Картер двигателя"
  ],
  "Cylinder head": [
    "气缸盖",
    "Головка блока цилиндров"
  ],
  "Camshaft drive": [
    "凸轮轴传动机构",
    "Привод распределительных валов"
  ],
  "Oil pump": [
    "机油泵",
    "Масляный насос"
  ],
  "Engine lubrication": [
    "发动机润滑系统",
    "Система смазки двигателя"
  ],
  "Crankcase ventilation": [
    "曲轴箱通风系统",
    "Вентиляция картера"
  ],
  "Engine cooling": [
    "发动机冷却系统",
    "Система охлаждения двигателя"
  ],
  "Air cleaner": [
    "空气滤清器总成",
    "Воздушный фильтр в сборе"
  ],
  "Fuel rail": [
    "燃油分配管",
    "Топливная рампа"
  ],
  "Intake distributor": [
    "进气分配器",
    "Распределитель впускного воздуха"
  ],
  "Clutch": [
    "离合器",
    "Сцепление"
  ],
  "Manual transmission housing": [
    "手动变速箱壳体",
    "Картер механической коробки передач"
  ],
  "Manual transmission shift mechanism": [
    "手动变速箱换挡机构",
    "Механизм переключения передач"
  ],
  "Tiptronic ATF cooler and lines": [
    "Tiptronic 变速箱油冷却器及管路",
    "Охладитель ATF Tiptronic и трубопроводы"
  ],
  "Air conditioner": [
    "空调总成",
    "Система кондиционирования"
  ],
  "Refrigerant circuit": [
    "空调制冷剂回路",
    "Контур хладагента"
  ],
  "Crankcase / Engine lubrication": [
    "曲轴箱／发动机润滑系统",
    "Картер двигателя / Система смазки двигателя"
  ],
  "before_catalyst": [
    "催化器前",
    "Перед катализатором"
  ],
  "after_catalyst": [
    "催化器后",
    "После катализатора"
  ],
  "universal": [
    "通用安装型",
    "Универсальное исполнение"
  ],
  "direct_fit": [
    "直接安装型",
    "Прямой монтаж"
  ],
  "Heated, Finger-type Sensor, Switching-type Oxygen Sensor": [
    "加热式指形开关型氧传感器",
    "Подогреваемый пальчиковый датчик кислорода переключающего типа"
  ]
});
  Object.assign(valueMap,{'Heated, Planar Sensor, Thread pre-greased, Switching-type Oxygen Sensor':['加热式平面开关型氧传感器，螺纹预润滑','Подогреваемый планарный датчик переключающего типа с предварительно смазанной резьбой']});
  Object.assign(specNames,{
  "ground_electrode_core": [
    "接地电极芯材",
    "Материал сердечника бокового электрода"
  ],
  "ground_electrode_design": [
    "结构说明（接地电极）",
    "Конструкция бокового электрода"
  ],
  "ground_electrode_count": [
    "接地电极数量",
    "Число боковых электродов"
  ],
  "insulator_material": [
    "绝缘体材质",
    "Материал изолятора"
  ],
  "ground_electrode_tip_material": [
    "接地电极端部材质",
    "Материал наконечника бокового электрода"
  ],
  "center_electrode_tip_material": [
    "中心电极端部材质",
    "Материал наконечника центрального электрода"
  ],
  "rated_voltage_v": [
    "额定电压",
    "Номинальное напряжение"
  ],
  "rated_power_kw": [
    "额定功率",
    "Номинальная мощность"
  ],
  "tooth_count": [
    "驱动齿数",
    "Число зубьев шестерни"
  ],
  "rotation_direction": [
    "旋转方向（厂家图例）",
    "Направление вращения по каталогу"
  ],
  "flange_diameter_mm": [
    "安装定位直径（图纸 ØA）",
    "Посадочный диаметр (ØA на чертеже)"
  ],
  "threaded_mounting_holes": [
    "螺纹安装孔（数量与螺纹）",
    "Резьбовые крепёжные отверстия"
  ],
  "unthreaded_mounting_holes": [
    "安装通孔（数量与孔径）",
    "Гладкие крепёжные отверстия"
  ],
  "terminal_30": [
    "端子 30（蓄电池正极）",
    "Клемма 30 (плюс АКБ)"
  ],
  "terminal_50": [
    "端子 50（电磁开关）",
    "Клемма 50 (тяговое реле)"
  ],
  "drawing_dimension_b_mm": [
    "厂家图纸尺寸 B",
    "Размер B по чертежу"
  ],
  "drawing_dimension_c_mm": [
    "厂家图纸尺寸 C",
    "Размер C по чертежу"
  ],
  "drawing_dimension_d_mm": [
    "厂家图纸尺寸 D",
    "Размер D по чертежу"
  ]
});
  Object.assign(valueMap,{
  "Aligned welded ground electrode": [
    "定向焊接接地电极",
    "Ориентированный приваренный боковой электрод"
  ],
  "Copper": [
    "铜",
    "Медь"
  ],
  "Cup": [
    "杯形接头",
    "Чашечный контакт"
  ],
  "Nickel": [
    "镍",
    "Никель"
  ],
  "Platinum": [
    "铂金",
    "Платина"
  ],
  "Iridium": [
    "铱金",
    "Иридий"
  ],
  "Ceramic": [
    "陶瓷",
    "Керамика"
  ],
  "Nickel-Yttrium": [
    "镍钇合金",
    "Никель-иттриевый сплав"
  ],
  "clockwise": [
    "顺时针",
    "По часовой стрелке"
  ]
});
  Object.assign(categories,{
  "starter": [
    "起动机",
    "Стартер"
  ]
});
  Object.assign(categories,{
    'genuine-bmw-grille':['BMW 原厂格栅','Оригинальная решётка BMW'],
    'genuine-bmw-body-badge':['BMW 原厂车身标牌','Оригинальная эмблема BMW'],
    'genuine-bmw-decorative-trim':['BMW 原厂饰件','Оригинальная декоративная деталь BMW'],
    'genuine-bmw-cargo-liner':['BMW 原厂行李厢衬垫','Оригинальный коврик багажника BMW'],
    'genuine-body-trim':['原厂车身饰件','Оригинальная деталь отделки кузова'],
    'round-engine-air-filter':['圆筒式发动机空气滤芯','Цилиндрический воздушный фильтр двигателя'],
    'fuel-filter-element':['燃油滤芯','Фильтрующий элемент топливного фильтра'],
    'inline-fuel-filter':['管路式燃油滤清器','Проточный топливный фильтр']
  });
  Object.assign(specNames,{
    connector_requirement:['插头要求','Требования к разъёму'],badge_marking:['标牌文字或标识','Надпись или обозначение эмблемы'],
    mounting_area:['安装区域','Зона установки'],manufacturer_description:['厂家商品名称','Наименование в каталоге'],
    manufacturer_selection_note:['厂家选型说明','Примечание изготовителя'],catalogue_inner_diameter_mm:['厂家标注内径 (mm)','Внутренний диаметр по каталогу (мм)']
  });
  Object.assign(valueMap,{'Universal fit, reuse original connector; no vehicle-specific plug supplied':['通用型，沿用旧传感器的原车插头','Универсальный датчик, используйте штатный разъём старого датчика']});
  Object.assign(categories,{
    "genuine-bmw-exhaust-silencer": ["BMW 原厂排气消声器", "Оригинальный глушитель BMW"],
    "genuine-bmw-engine-line": ["BMW 原厂发动机管路", "Оригинальный трубопровод двигателя BMW"],
    "genuine-bmw-coolant-expansion-tank": ["BMW 原厂冷却液膨胀罐", "Оригинальный расширительный бачок BMW"],
    "genuine-bmw-direction-indicator": ["BMW 原厂转向灯", "Оригинальный указатель поворота BMW"],
    "genuine-bmw-headlamp-unit": ["BMW 原厂前照灯总成", "Оригинальная блок-фара BMW"],
    "genuine-bmw-lift-support": ["BMW 原厂支撑杆", "Оригинальный газовый упор BMW"],
    "round-engine-air-filter": ["圆筒式发动机空气滤芯", "Круглый воздушный фильтр двигателя"],
    "fuel-filter-element": ["燃油滤芯", "Топливный фильтрующий элемент"],
    "inline-fuel-filter": ["管路式燃油滤清器", "Прямоточный топливный фильтр"],
    "genuine-body-trim": ["原厂车身饰件", "Оригинальные детали отделки кузова"]
  });
  Object.assign(specNames,{
    "force_n": ["支撑力 (N)", "Усилие (Н)"],
    "lighting_technology": ["照明技术", "Тип источника света"],
    "circuit": ["所属系统", "Контур"],
    "line_function": ["管路用途", "Назначение трубопровода"],
    "catalogue_inner_diameter_mm": ["厂家标注内径（mm）", "Внутренний диаметр по каталогу (мм)"],
    "included_product_count": ["该订货单元内含件数", "Количество изделий в артикуле"],
    "supplied_with_gasket": ["附带密封垫", "Уплотнение в комплекте"],
    "fuel_type": ["适用燃料", "Вид топлива"],
    "inlet_diameter_mm": ["进油口直径（mm）", "Диаметр входного штуцера (мм)"],
    "outlet_diameter_mm": ["出油口直径（mm）", "Диаметр выходного штуцера (мм)"],
    "return_pipe_connector_diameter_mm": ["回油管接口直径（mm）", "Диаметр штуцера обратной магистрали (мм)"],
    "freciousplus": ["FreciousPlus 系列", "Серия FreciousPlus"],
    "activated_carbon_filter": ["活性炭滤材", "Фильтр с активированным углём"],
    "biofunctional_cabin_filter": ["生物功能型座舱过滤", "Биофункциональная фильтрация в салоне"],
    "activated_carbon_filter_with_polyphenol": ["含多酚的活性炭滤材", "Активированный уголь с полифенолами"],
    "with_antibacterial_action": ["厂家标注抗菌作用", "Антибактериальное действие по данным производителя"],
    "with_fungicidal_effect": ["厂家标注抗真菌作用", "Фунгицидное действие по данным производителя"],
    "particulate_filter_pm_2_5": ["PM2.5 颗粒过滤", "Фильтрация частиц PM2.5"],
    "particulate_filter": ["颗粒过滤", "Противопылевая фильтрация"],
    "sustainable_feature_with_lignin": ["含木质素", "Содержит лигнин"],
    "sustainable_feature_with_recycled_activated_carbon": ["使用再生活性炭", "С регенерированным активированным углём"],
    "flame_retardant_filter_media": ["阻燃滤材", "Огнестойкий фильтрующий материал"],
    "with_foam_for_crankcase_ventilation": ["附带曲轴箱通风泡沫件", "С поролоновым элементом вентиляции картера"],
    "inner_diameter_2_mm": ["厂家第二附加内径（mm）", "Внутренний диаметр 2 (мм)"],
    "outer_diameter_2_mm": ["厂家第二附加外径（mm）", "Наружный диаметр 2 (мм)"],
    "width_1_mm": ["附加宽度 1（mm）", "Ширина 1 (мм)"],
    "length_1_mm": ["附加长度 1（mm）", "Длина 1 (мм)"],
    "height_2_mm": ["附加高度 2（mm）", "Высота 2 (мм)"],
    "finish_code": ["厂家饰面代码", "Код отделки изготовителя"],
    "finish": ["饰面或颜色", "Отделка или цвет"],
    "component_type": ["部件类型", "Тип детали"],
    "installation_assembly": ["原厂安装图组", "Монтажный узел в каталоге"],
    "illustration_position": ["图板与位置", "Иллюстрация и позиция"]
  });
  Object.assign(valueMap,{
    "Flat": ["板式", "Панельный"],
    "Round": ["圆筒式", "Цилиндрический"],
    "Air Filter": ["发动机空气滤芯", "Воздушный фильтр двигателя"],
    "Cabin Air Filter": ["空调滤芯", "Салонный фильтр"],
    "Fuel Filter": ["燃油滤清器", "Топливный фильтр"],
    "Oil Filter": ["机油滤清器", "Масляный фильтр"],
    "Filter element": ["滤芯", "Фильтрующий элемент"],
    "Filter element (metal free)": ["无金属滤芯", "Безметалловый фильтрующий элемент"],
    "Flat / Particulate": ["板式颗粒滤芯", "Панельный противопылевой фильтр"],
    "Flat / Activated carbon": ["板式活性炭滤芯", "Панельный угольный фильтр"],
    "Flat / Biofunctional": ["板式生物功能滤芯", "Панельный биофункциональный фильтр"],
    "Inline filter": ["管路式", "Прямоточный"],
    "Inline filter (conn. on top)": ["管路式，上部接口", "Прямоточный, патрубки сверху"],
    "For diesel": ["柴油", "Для дизельного топлива"],
    "For gasoline": ["汽油", "Для бензина"],
    "Black": ["黑色", "чёрный"],
    "Burgundy": ["酒红色", "бордовый"],
    "Graphite grey": ["石墨灰", "графитово-серый"],
    "Savanna": ["Savanna", "Savanna"],
    "Metropole blue": ["Metropole 蓝", "синий Metropole"],
    "Nephrite green": ["玉石绿", "нефритово-зелёный"],
    "Boxster red": ["Boxster 红", "красный Boxster"],
    "Brown": ["棕色", "коричневый"],
    "Brown/natural": ["棕色／自然色", "коричневый / натуральный"],
    "Cinnamon brown": ["肉桂棕", "коричный"],
    "Marine blue": ["海蓝色", "морской синий"],
    "Classic grey": ["经典灰", "классический серый"],
    "Blue": ["蓝色", "синий"],
    "Dark grey/natural": ["深灰／自然色", "тёмно-серый / натуральный"],
    "Cobalt blue": ["钴蓝", "кобальтово-синий"],
    "Dark green": ["深绿", "тёмно-зелёный"],
    "Greyish green": ["灰绿", "серо-зелёный"],
    "Magenta": ["洋红", "пурпурный"],
    "Satin black": ["缎面黑", "сатиновый чёрный"],
    "Cashmere beige": ["羊绒米色", "кашемировый бежевый"],
    "Prime coated": ["底漆饰面", "грунтованный"],
    "Mahogany": ["桃花心木色", "махагон"],
    "Cork": ["软木色", "пробковый"],
    "Champagne": ["香槟色", "шампань"],
    "Grey-beige": ["灰米色", "серо-бежевый"],
    "Space grey": ["太空灰", "космический серый"],
    "Midnight blue": ["午夜蓝", "полуночно-синий"],
    "Chestnut brown": ["栗棕色", "каштановый"],
    "Light grey": ["浅灰色", "светло-серый"],
    "Can-can-red": ["Can-can 红", "красный Can-can"],
    "Matador red": ["Matador 红", "красный Matador"],
    "Carrara grey": ["Carrara 灰", "серый Carrara"],
    "Dark grey": ["深灰色", "тёмно-серый"],
    "Linen": ["亚麻色", "льняной"],
    "Sherwood green": ["Sherwood 绿", "зелёный Sherwood"],
    "Linings": ["内外饰衬板", "Облицовки"],
    "Door trim panel / Rooflining": ["车门饰板／顶棚衬里", "Обивка двери / обивка потолка"],
    "Door trim panel / Accessories": ["车门饰板及附件", "Обивка двери и принадлежности"],
    "Interior equipment / Doors": ["车门内饰", "Отделка салона — двери"],
    "Centre console": ["中央控制台", "Центральная консоль"],
    "Dashboard trim": ["仪表板饰件", "Облицовка приборной панели"],
    "Centre console / Centre": ["中央控制台中段", "Центральная часть консоли"],
    "Dashboard trim / with / Retaining frame": ["仪表台饰件及固定框", "Отделка панели приборов с крепёжной рамкой"],
    "Interior equipment / Front": ["前部内饰", "Передняя отделка салона"],
    "Accessories / Dashboard trim": ["仪表台饰件及附件", "Принадлежности отделки панели приборов"],
    "Linings / Footwell / Detachable carpets": ["脚部空间衬件及可拆地毯", "Облицовки пространства для ног и съёмные коврики"],
    "Interior equipment / Rear": ["后部内饰", "Задняя отделка салона"],
    "Centre console / Front": ["中央控制台前段", "Передняя часть центральной консоли"],
    "Cassette box / Centre console": ["中央控制台磁带盒", "Кассетница центральной консоли"],
    "Linings / Rear": ["后部衬件", "Задние облицовки"],
    "Dashboard": ["仪表台", "Панель приборов"],
    "Dashboard / with / Installation parts": ["仪表台及安装件", "Панель приборов с монтажными деталями"],
    "Dashboard trim / with / Installation parts": ["仪表台饰件及安装件", "Отделка панели приборов с монтажными деталями"],
    "Glove compartment / Sun visors": ["手套箱／遮阳板", "Вещевой ящик / солнцезащитные козырьки"],
    "Lining / Door sill": ["门槛内衬", "Облицовка порога"],
    "Carpet / Linings": ["地毯及衬件", "Ковровое покрытие и облицовки"],
    "Package box / Rear": ["后部置物盒", "Задний вещевой ящик"],
    "Interior equipment / Carpet / Linings": ["车内地毯与衬件", "Ковровое покрытие и облицовки салона"],
    "Cassette box": ["磁带盒", "Кассетница"],
    "Glove compartment": ["手套箱", "Вещевой ящик"],
    "Linings / Engine compartment": ["发动机舱衬件", "Облицовки моторного отсека"],
    "Lining / Inner front": ["前部内衬", "Внутренняя передняя облицовка"],
    "Luggage compartment": ["行李厢", "Багажный отсек"],
    "Lining / FRONT luggage compartment": ["前行李厢内衬", "Облицовка переднего багажника"],
    "Rooflining": ["顶棚内衬", "Обивка потолка"],
    "Sun visors": ["遮阳板", "Солнцезащитные козырьки"],
    "Interior equipment / Adhesive carpets": ["车内粘合地毯", "Приклеиваемое ковровое покрытие салона"],
    "Sill cover": ["门槛饰盖", "Накладка порога"],
    "Door trim panel": ["车门内饰板", "Обивка двери"],
    "Trim cover / Door sill": ["门槛装饰盖件", "Декоративная накладка порога"],
    "Glove compartment / Sun visor": ["手套箱／遮阳板", "Вещевой ящик / солнцезащитный козырёк"],
    "Dashboard trim / with / Ashtray / And / Trim cover": ["仪表台饰件、烟灰缸及饰盖", "Отделка приборной панели, пепельница и крышка"],
    "Cover strip / Decorative fittings / Logo": ["装饰条、装饰件及标识", "Накладные планки, декоративные элементы и эмблема"],
    "Sun visors / Linings / A-pillar": ["遮阳板及 A 柱衬件", "Солнцезащитные козырьки и облицовки передней стойки"],
    "Moulding / Exterior equipment": ["车身外部饰条", "Наружные молдинги"],
    "Dashboard trim / Ashtray / Trim cover": ["仪表台饰件、烟灰缸及饰盖", "Отделка приборной панели, пепельница и крышка"],
    "Decorative fittings": ["装饰件", "Декоративные элементы"],
    "Lining / Engine compartment": ["发动机舱衬件", "Облицовка моторного отсека"],
    "Luggage compartment / Front": ["前行李厢", "Передний багажный отсек"],
    "Dashboard / Centre console": ["仪表台／中央控制台", "Панель приборов / центральная консоль"],
    "Interior equipment / FRONT luggage compartment": ["前行李厢内饰", "Внутренняя отделка переднего багажника"],
    "Interior equipment / Roof": ["车顶内饰", "Внутренняя отделка крыши"],
    "Footwell / Carpet": ["脚部空间地毯", "Ковровое покрытие пространства для ног"],
    "Lining / Inner rear": ["后部内衬", "Внутренняя задняя облицовка"],
    "Luggage compartment / Rear": ["后行李厢", "Задний багажный отсек"],
    "Luggage compartment cover": ["行李厢盖板", "Крышка багажного отсека"],
    "Lining / Rear": ["后部衬件", "Задняя облицовка"],
    "Luggage compartment trim": ["行李厢饰件", "Отделка багажного отсека"],
    "Cover": ["盖板", "Накладка"],
    "Lining": ["饰板", "Облицовка"],
    "Panel": ["面板", "Панель"],
    "Trim": ["装饰件", "Декоративная накладка"],
    "Gearshift knob": ["换挡手柄球头", "Рукоятка рычага переключения передач"],
    "Gearshift lever knob": ["换挡手柄球头", "Рукоятка рычага переключения передач"],
    "Handle": ["拉手", "Ручка"],
    "Lid": ["盖", "Крышка"],
    "Support frame": ["支承框", "Опорная рамка"],
    "Side vent": ["侧出风口", "Боковой дефлектор"],
    "Moulding": ["装饰条", "Молдинг"],
    "Backrest cover": ["靠背面套", "Чехол спинки сиденья"],
    "Rosette": ["装饰圈", "Декоративная розетка"],
    "Backrest cushion cover": ["靠背坐垫面套", "Обивка подушки спинки"],
    "Seat cover": ["座椅面套", "Чехол сиденья"],
    "Trim for switch": ["开关饰框", "Накладка выключателя"],
    "Tray": ["置物盘", "Лоток"],
    "Inner door release": ["车门内开启手柄", "Внутренняя ручка открывания двери"],
    "Center console": ["中央控制台", "Центральная консоль"],
    "Cap": ["饰盖", "Колпачок"],
    "Glove compartment cover": ["手套箱盖", "Крышка вещевого ящика"],
    "Backrest shell": ["靠背壳体", "Корпус спинки"],
    "Defroster trim": ["除霜风口饰件", "Накладка дефростера"],
    "Sun visor": ["遮阳板", "Солнцезащитный козырёк"],
    "Shelf": ["置物板", "Полка"],
    "Carpet": ["地毯", "Ковровое покрытие"],
    "Loudspeaker grille": ["扬声器格栅", "Решётка динамика"],
    "Speaker grille": ["扬声器格栅", "Решётка динамика"],
    "Covering": ["覆盖饰件", "Облицовка"],
    "Insert": ["嵌件", "Вставка"],
    "Shift gate": ["换挡槽面板", "Накладка селектора"],
    "Cover for cushion": ["坐垫面套", "Чехол подушки сиденья"],
    "Frame": ["框架", "Рамка"],
    "Cap with symbol": ["带符号饰盖", "Колпачок с символом"],
    "Ashtray": ["烟灰缸", "Пепельница"],
    "Handle liner": ["拉手衬件", "Облицовка ручки"],
    "Centre nozzle": ["中央出风口", "Центральное сопло обдува"],
    "Convertible top covering": ["敞篷顶面料", "Покрытие складного верха"],
    "Side section": ["侧饰件", "Боковая секция"],
    "Grille frame": ["格栅框", "Рамка решётки"],
    "Cowl": ["护罩", "Кожух"],
    "Trim cover": ["装饰盖板", "Декоративная крышка"],
    "Retaining frame": ["固定框", "Крепёжная рамка"],
    "Hub cap": ["轮毂盖", "Колпак колеса"],
    "Bag": ["收纳袋", "Сумка"],
    "Knob": ["旋钮", "Ручка"],
    "Logo": ["标识", "Эмблема"],
    "Cowl panel covering": ["挡风玻璃下饰罩", "Облицовка панели передка"],
    "Door sill": ["车门门槛", "Порог двери"],
    "Door pocket": ["车门储物格", "Дверной карман"],
    "Pocket": ["储物袋", "Карман"],
    "Door handle": ["车门拉手", "Дверная ручка"],
    "Pull handle": ["拉手", "Ручка"],
    "Door pocket lid": ["门储物格盖", "Крышка дверного кармана"],
    "Armrest": ["扶手", "Подлокотник"],
    "Arm rest": ["扶手", "Подлокотник"],
    "Headrest": ["头枕", "Подголовник"],
    "Headrest cover": ["头枕面套", "Чехол подголовника"],
    "Roof lining": ["顶棚内衬", "Обивка потолка"],
    "Headlining": ["顶棚内衬", "Обивка потолка"],
    "Carpet set": ["地毯套件", "Комплект коврового покрытия"],
    "Door panel": ["车门饰板", "Панель двери"],
    "Trim panel": ["装饰面板", "Облицовочная панель"],
    "Rear wall lining": ["后壁内衬", "Облицовка задней стенки"],
    "Door pull": ["车门拉手", "Ручка двери"],
    "Seat cushion cover": ["坐垫面套", "Чехол подушки сиденья"],
    "Cover strip": ["盖条", "Закрывающая планка"],
    "Edge protector": ["边缘护条", "Защита кромки"]
  });
  Object.assign(specNames,{
  "order_edition": [
    "厂家订货版本",
    "Редакция артикула"
  ],
  "seat_configuration": [
    "座椅版本",
    "Исполнение сидений"
  ],
  "row_mat_design": [
    "各排脚垫形态",
    "Исполнение ковриков по рядам"
  ]
});
  Object.assign(valueMap,{
  "deep sides in first row, standard second row": [
    "第一排高边、第二排标准型",
    "Передний ряд с высокими бортами, второй ряд стандартный"
  ]
});
  const specLabel=k=>lang==='en'?L.humanize(k):specNames[k]?.[lang==='zh'?0:1]||L.humanize(k);
  categories['accessory-drive-belt']=['发动机附件多楔带','Ремень навесных агрегатов'];
  const category=id=>lang==='en'?L.humanize(id.replaceAll('-',' ')):categories[id]?.[lang==='zh'?0:1]||id;
  Object.assign(dict.zh,{type_spark_plug:'火花塞',type_glow_plug:'预热塞',type_brake_disc:'制动盘',type_wheel_speed_sensor:'轮速传感器'});
  Object.assign(dict.ru,{type_spark_plug:'Свеча зажигания',type_glow_plug:'Свеча накаливания',type_brake_disc:'Тормозной диск',type_wheel_speed_sensor:'Датчик частоты вращения колеса'});
  const qualifier=q=>q?.startsWith('Only 2017')?t('fitmentRule2017'):q?.startsWith('SIM-E20')?t('fitmentRuleE20'):q?.startsWith('SIM-E18')?t('fitmentRuleE18'):q?.startsWith('Outside the verified')?(lang==='en'?'Outside the verified catalogue scope. Compatibility is not confirmed.':lang==='zh'?'此条件在已核实的目录范围之外，适配待确认。':'За пределами проверенного диапазона. Совместимость не установлена.'):q?.startsWith('Outside')?t('outsideYears'):q||'';
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  function translate(){const meta=document.querySelector('meta[name=description]');if(meta)meta.content=t('intro'); $$('[data-cat-text]').forEach(x=>x.textContent=t(x.dataset.catText));$$('[data-cat-placeholder]').forEach(x=>x.placeholder=t(x.dataset.catPlaceholder)); }
  function read(key,fallback=[]){if(!sourceResolved)return fallback;try{const v=JSON.parse(localStorage.getItem((realResearch?'gd-real-':'gd-')+key));return Array.isArray(fallback)?(Array.isArray(v)?v:fallback):(v||fallback)}catch(_){return fallback}}
  function write(key,data){try{localStorage.setItem((realResearch?'gd-real-':'gd-')+key,JSON.stringify(data))}catch(_){toast(t('unexpectedError'))}window.dispatchEvent(new CustomEvent('gd:lists'));}
  function items(key){const rows=read(key);return Array.isArray(rows)?rows.filter(x=>x&&typeof x.product_id==='string'&&Number.isInteger(x.quantity)&&x.quantity>0).slice(0,50):[]}
  function add(key,p,quantity,validateOnly=false){quantity=Number(quantity);const rule=p.order_rules||{minimum_order_quantity:1,order_multiple:1};if(!Number.isInteger(quantity)||quantity<1||quantity>100000)throw Error('INVALID_QUANTITY');let rows=items(key);const existing=rows.find(x=>x.product_id===p.product_id);const total=quantity+(existing?.quantity||0);if(total>100000)throw Error('INVALID_QUANTITY');if(key!=='cart'&&rule.minimum_order_quantity!=null&&total<rule.minimum_order_quantity)throw Error('BELOW_MOQ');if(key!=='cart'&&rule.order_multiple!=null&&total%rule.order_multiple)throw Error('INVALID_MULTIPLE');if(!existing&&rows.length>=50)throw Error('INVALID_ITEMS');if(validateOnly)return;if(existing)existing.quantity=total;else rows.push({product_id:p.product_id,sku:p.sku,quantity:total,observed_price:p.price?.amount??null,observed_available:p.availability?.quantity_available??null});if(rows.length>50)throw Error('INVALID_ITEMS');write(key,rows);toast(t(key==='rfq'?'rfqAdded':'added'))}
  function toast(message){let x=$('#procurement-toast');if(!x){x=document.createElement('div');x.id='procurement-toast';x.role='status';document.body.append(x)}x.textContent=message;x.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>x.classList.remove('show'),3500)}
  let realResearch=false,sourceResolved=false;
  function projectContext(meta){
    if(!sourceResolved){sourceResolved=true;translate();bar();}
    if(realResearch||meta?.source_system!=='real-manufacturer-research')return;
    realResearch=true;
    Object.assign(dict.zh,{noReservation:'询价仅用于确认报价和供货，本页不预留库存。'});
    Object.assign(dict.ru,{noReservation:'Запрос служит для уточнения цены и поставки. Товар не резервируется.'});
    Object.assign(dict.zh,{demo:'真实厂家商品 · 本地研究预览 · 商业授权待确认',demoShort:'真实商品资料 · 价格 / 库存待确认',shortDemo:'本地研究',illustrationNote:'照片旁标明图中件号及已核实的差异。',illustration:'暂无对应产品图片',missingImage:'暂无对应产品图片',vehicleHint:'适配依据厂家目录；请核对资料地区、年份及发动机。',confirmed:'厂家目录所列适配 · 购前需核验',oeNote:'仅显示有来源依据的编号，未知项保持空白。',fitmentsNote:'依据厂家目录，须同时核对年份、发动机及地区。',spec_source:'厂家原始规格',updated:'商品资料同步于',relationRule:'没有已核验的替代关系时，不推断互换。',tryOE:'按厂家件号查找',unknownPrice:'询价 · 价格待确认',bulkPlaceholder:'请输入真实制造商件号与数量',moq:'起订量（待确认）',multiple:'订购倍数（待确认）'});
    Object.assign(dict.ru,{demo:'Реальные товары · локальное исследование · коммерческие права не подтверждены',demoShort:'Реальные данные · цена и остаток неизвестны',shortDemo:'Локальное исследование',illustrationNote:'У фотографии указаны артикул снятой детали и проверенные различия.',illustration:'Нет соответствующих изображений товара',missingImage:'Нет соответствующих изображений товара',vehicleHint:'По каталогу производителя; проверьте регион, год и двигатель.',confirmed:'Указано в каталоге; проверьте перед покупкой',oeNote:'Только подтвержденные номера.',fitmentsNote:'Проверьте год, двигатель и регион каталога.',spec_source:'Данные производителя',updated:'Данные обновлены',relationRule:'Взаимозаменяемость не предполагается.',tryOE:'Поиск по номеру производителя',unknownPrice:'Запрос цены',moq:'Минимум — уточнить',multiple:'Кратность — уточнить'});
    applyLanguages();translate();bar();window.dispatchEvent(new Event('gd:source'));
    document.querySelectorAll('[data-catalog-oe]').forEach(el=>{if(/^SIM/.test(el.dataset.catalogOe||''))el.hidden=true});
  }
  async function api(path,params){const control=new AbortController(),timer=setTimeout(()=>control.abort(),18000);try{const response=await fetch('/api/catalog'+path+(params?.toString()?'?'+params:''),{signal:control.signal,cache:'no-store',credentials:'omit'});const body=await response.json();projectContext(body.meta);if(!response.ok)throw Object.assign(new Error(body.error?.code||'unexpectedError'),{status:response.status});return body}finally{clearTimeout(timer)}}
  async function resolveContext(){const response=await fetch('/health',{cache:'no-store',credentials:'omit'});const body=await response.json();if(!response.ok)throw Object.assign(new Error(body.error?.code||'unexpectedError'),{status:response.status});projectContext(body);return body}
  let sessionPromise;
  async function session(){if(!sessionPromise)sessionPromise=fetch('/api/commerce/session',{cache:'no-store',credentials:'same-origin'}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error?.code||'unexpectedError');return b.data}).catch(e=>{sessionPromise=null;throw e});return sessionPromise}
  async function commerce(path,body){const began=performance.now();const s=await session();const control=new AbortController(),timer=setTimeout(()=>control.abort(),25000);try{const response=await fetch('/api/commerce'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':s.csrf_token}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin',signal:control.signal,cache:'no-store'});const result=await response.json();if(!response.ok){if(response.status===401)sessionPromise=null;throw Object.assign(new Error(result.error?.code||'unexpectedError'),{status:response.status,details:result.error?.details})}console.info('GD_COMMERCE_METRIC '+JSON.stringify({operation:path.split('/')[1],duration_ms:Math.round(performance.now()-began),status:response.status}));return result.data}finally{clearTimeout(timer)}}
  function bar(){const x=$('#procurement-bar');if(!x)return;x.innerHTML=`<a class="procurement-home" href="products.html">${t('catalog')}</a><nav aria-label="${t('procurement')}"><a href="procurement.html?view=bulk">${t('bulk')}</a><a href="/customer?quote=1">${t('rfq')} <b>${items('rfq').length}</b></a><a href="procurement.html?view=cart">${t('cart')} <b>${items('cart').length}</b></a><a href="procurement.html?view=compare">${t('compare')} <b>${read('compare').length}</b></a></nav>`}
  window.addEventListener('yx:language',e=>{lang=e.detail.language;translate();bar();window.dispatchEvent(new Event('gd:language'))});window.addEventListener('gd:lists',bar);
  window.GD={t,esc,loc,title,price,stock,value,specLabel,category,qualifier,$,$$,translate,read,write,items,add,toast,api,commerce,resolveContext,bar,get lang(){return lang},dict};translate();bar();
})();
