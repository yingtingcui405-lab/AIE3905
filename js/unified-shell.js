/* Same-origin customer services. Product data, images and page animation remain unchanged. */
(() => {
  'use strict';
  const supported = ['zh', 'ru', 'en'];
  const words = {
    zh: { services: '账户与服务', account: '我的账户', signIn: '登录 / 注册', signedIn: '顾客已登录', guest: '访客浏览', support: '在线客服', inquiry: '询价单', staff: '员工入口', staffTitle: '协作工作台', staffIntro: '在同一个网站处理询价与客户咨询。请使用对应业务角色的员工账号登录。', orders: '订单工作台', ordersBody: '跟进客户询价、报价审核与发货状态。', supportDesk: '客服工作台', supportBody: '接入人工咨询，查看商品背景与服务记录。', enter: '进入工作台', permissions: '订单与客服沿用各自的员工权限；顾客账户不会自动获得员工权限。', back: '返回商品目录', staffEyebrow: 'GD-STAR / 员工服务' },
    ru: { services: 'Аккаунт и сервис', account: 'Мой аккаунт', signIn: 'Вход / Регистрация', signedIn: 'Вы вошли как покупатель', guest: 'Гостевой просмотр', support: 'Поддержка', inquiry: 'Запрос цены', staff: 'Сотрудникам', staffTitle: 'Рабочие кабинеты', staffIntro: 'Запросы покупателей и консультации в одном сайте. Войдите с учётной записью для своей роли.', orders: 'Работа с заказами', ordersBody: 'Запросы покупателей, проверка предложений и статусы отправки.', supportDesk: 'Работа с обращениями', supportBody: 'Консультации оператора, сведения о деталях и история обслуживания.', enter: 'Открыть кабинет', permissions: 'Доступ к заказам и поддержке проверяется отдельно. Аккаунт покупателя не даёт прав сотрудника.', back: 'Вернуться в каталог', staffEyebrow: 'GD-STAR / СОТРУДНИКАМ' },
    en: { services: 'Account & services', account: 'My account', signIn: 'Sign in / Register', signedIn: 'Signed in as a customer', guest: 'Browsing as a guest', support: 'Customer support', inquiry: 'Enquiry list', staff: 'Staff access', staffTitle: 'Work together.', staffIntro: 'Manage enquiries and customer conversations in one website. Sign in with the staff account for your role.', orders: 'Order workspace', ordersBody: 'Follow customer enquiries, quote reviews and shipment updates.', supportDesk: 'Support workspace', supportBody: 'Handle live conversations, product context and service history.', enter: 'Open workspace', permissions: 'Orders and support keep separate staff permissions. Customer accounts do not grant staff access.', back: 'Back to the catalogue', staffEyebrow: 'GD-STAR / STAFF SERVICES' }
  };
  let session = null;
  let pendingSession = null;
  let language = readLanguage();
  function readLanguage() {
    const fromURL = new URLSearchParams(location.search).get('lang');
    if (supported.includes(fromURL)) return fromURL;
    try { const saved = localStorage.getItem('yx-language') || localStorage.getItem('gd-lang'); if (supported.includes(saved)) return saved; } catch {}
    const html = document.documentElement.lang.split('-')[0];
    return supported.includes(html) ? html : 'ru';
  }
  function href(path) {
    const url = new URL(path, location.origin);
    url.searchParams.set('lang', language);
    return url.pathname + url.search + url.hash;
  }
  function links() {
    const w = words[language];
    return [ ['/account', session?.authenticated && session.accountType === 'customer' ? w.account : w.signIn, 'account'], ['/procurement.html?view=rfq', w.inquiry, 'inquiry'], ['/support', w.support, 'support'], ['/staff', w.staff, 'staff'] ];
  }
  function makeLink(path, label, key) {
    const a = document.createElement('a'); a.href = href(path); a.textContent = label; a.dataset.gdService = key;
    if (location.pathname === path.split('?')[0]) a.setAttribute('aria-current', 'page');
    return a;
  }
  function render() {
    const header = document.querySelector('#site-header');
    if (!header) return;
    const w = words[language];
    const signedIn = session?.authenticated && session.accountType === 'customer';
    let menu = header.querySelector('.gd-services');
    if (!menu) {
      menu = document.createElement('details'); menu.className = 'gd-services';
      const summary = document.createElement('summary');
      summary.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5"/><path d="M4.5 21v-3.5a7.5 7.5 0 0 1 15 0V21"/></svg><span class="gd-services-label"></span><i class="gd-session-dot" aria-hidden="true"></i>';
      menu.append(summary);
      const panel = document.createElement('nav'); panel.className = 'gd-services-panel'; menu.append(panel);
      const actions = header.querySelector('.header-actions') || header;
      const toggle = actions.querySelector('.menu-toggle'); actions.insertBefore(menu, toggle);
    }
    menu.classList.toggle('gd-customer-active', Boolean(signedIn));
    const summary = menu.querySelector('summary'); summary.setAttribute('aria-label', `${w.services} · ${signedIn ? w.signedIn : w.guest}`);
    summary.title = signedIn ? w.signedIn : w.services;
    menu.querySelector('.gd-services-label').textContent = signedIn ? w.account : w.services;
    const panel = menu.querySelector('.gd-services-panel'); panel.setAttribute('aria-label', w.services); panel.replaceChildren();
    const status = document.createElement('span'); status.className = 'gd-service-status'; status.textContent = signedIn ? w.signedIn : w.guest; panel.append(status);
    links().forEach(args => panel.append(makeLink(...args)));
    const mobile = header.querySelector('.mobile-nav');
    if (mobile) {
      let services = mobile.querySelector('.gd-mobile-services');
      if (!services) { services = document.createElement('div'); services.className = 'gd-mobile-services'; mobile.append(services); }
      services.replaceChildren();
      links().forEach(args => services.append(makeLink(...args)));
    }
    document.querySelectorAll('[data-gd-text]').forEach(el => { if (w[el.dataset.gdText]) el.textContent = w[el.dataset.gdText]; });
    document.querySelectorAll('[data-gd-route]').forEach(el => { el.href = href(el.dataset.gdRoute); });
    if (document.body.dataset.page === 'staff') document.title = `GD-STAR — ${w.staffTitle}`;
  }
  function changeLanguage(next) {
    if (!supported.includes(next)) return;
    language = next;
    try { localStorage.setItem('yx-language', next); localStorage.setItem('gd-lang', next); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) { url.searchParams.set('lang', next); history.replaceState(history.state, '', url); }
    render();
  }
  async function refreshSession() {
    if (pendingSession) return pendingSession;
    pendingSession = (async () => {
      try {
        const response = await fetch('/api/orders/session', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
        session = response.ok ? await response.json() : null;
      } catch { session = null; }
      finally { pendingSession = null; render(); }
    })();
    return pendingSession;
  }
  function staffShell() {
    if (document.body.dataset.page !== 'staff' || !window.GDSiteShell) return;
    const header = document.querySelector('#site-header');
    header.innerHTML = window.GDSiteShell.header(language, 'staff', true);
    document.querySelector('#site-footer').innerHTML = window.GDSiteShell.footer(language, 'staff', true);
    window.GDSiteShell.bindMenu(language);
    const set = next => { document.documentElement.lang = next === 'zh' ? 'zh-CN' : next; window.GDSiteShell.translate(next); changeLanguage(next); };
    header.querySelector('[data-language]').addEventListener('change', event => set(event.target.value));
    set(language);
    // Read the existing enquiry count without importing or altering the catalogue store.
    header.querySelectorAll('[data-inquiry-count]').forEach(el => { el.hidden = true; });
  }
  window.addEventListener('yx:language', event => changeLanguage(event.detail?.language));
  window.addEventListener('gd:shell-rendered', event => changeLanguage(event.detail?.language));
  window.addEventListener('gd:language', () => changeLanguage(window.GD?.lang || document.documentElement.lang.split('-')[0]));
  window.addEventListener('gd:session-changed', refreshSession);
  window.addEventListener('focus', refreshSession);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSession(); });
  document.addEventListener('click', event => {
    const menu = document.querySelector('.gd-services');
    if (menu?.open && !menu.contains(event.target)) menu.open = false;
    if (event.target.closest('.gd-mobile-services a')) { const toggle = document.querySelector('.menu-toggle'); if (toggle?.getAttribute('aria-expanded') === 'true') toggle.click(); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { const menu = document.querySelector('.gd-services[open]'); if (menu) { menu.open = false; menu.querySelector('summary').focus(); } }
  });
  // External modules may update html.lang without using the catalogue event.
  new MutationObserver(() => changeLanguage(document.documentElement.lang.split('-')[0])).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  window.GDUnifiedShell = { refreshSession, changeLanguage };
  staffShell(); render(); refreshSession();
})();
