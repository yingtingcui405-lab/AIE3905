(() => {
  'use strict';

  const moduleRoot = '/assets/modules/orders/';
  const styleFiles = [
    'style.css',
    'russia-demo.css',
    'warehouse-locator.css',
    'logistics-page.css'
  ];
  const scriptFiles = [
    'app.js',
    'map-content.js',
    'market-demo.js',
    'warehouse-locator.js'
  ];
  const statusText = {
    zh: { loading: '正在加载物流查询与运输演示…', error: '物流查询模块暂时无法加载，请刷新页面重试。' },
    ru: { loading: 'Загрузка поиска складов и демонстрации доставки…', error: 'Не удалось загрузить логистический модуль. Обновите страницу.' },
    en: { loading: 'Loading warehouse search and delivery demo…', error: 'The logistics module could not load. Refresh the page to try again.' }
  };
  const message = key => {
    const locale = (document.documentElement.lang || 'ru').slice(0, 2);
    return (statusText[locale] || statusText.en)[key];
  };

  function addStyles() {
    const firstStyle = document.head.querySelector('link[rel="stylesheet"]');
    styleFiles.forEach(file => {
      const href = moduleRoot + file;
      if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      if (firstStyle) document.head.insertBefore(link, firstStyle);
      else document.head.append(link);
    });
  }

  function loadScript(file) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = moduleRoot + file;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load logistics module: ${file}`));
      document.body.append(script);
    });
  }

  async function mount() {
    if (document.body.dataset.page !== 'logistics') return;
    const main = document.querySelector('#main');
    if (!main || document.querySelector('#orders-logistics')) return;

    const host = document.createElement('div');
    host.id = 'orders-logistics';
    host.className = 'demo-page';
    const status = document.createElement('p');
    status.className = 'logistics-integration-status';
    status.setAttribute('role', 'status');
    status.textContent = message('loading');
    host.append(status);
    main.append(host);
    addStyles();

    try {
      const response = await fetch(moduleRoot + 'logistics.html', { credentials: 'same-origin' });
      if (!response.ok) throw new Error(`Logistics page request failed: HTTP ${response.status}`);
      const html = await response.text();
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const sourceMain = parsed.querySelector('main.demo-page');
      if (!sourceMain) throw new Error('The logistics page has no demo content.');
      sourceMain.querySelectorAll(':scope > *').forEach(section => {
        host.append(document.importNode(section, true));
      });

      host.addEventListener('click', event => {
        if (!event.target.closest('[data-inquiry]')) return;
        document.querySelector('#site-header [data-inquiry]')?.click();
      });

      for (const file of scriptFiles) await loadScript(file);
      status.remove();
    } catch (error) {
      console.error('Unable to combine the company and customer logistics experience.', error);
      status.textContent = message('error');
      status.setAttribute('role', 'alert');
    }
  }

  window.addEventListener('load', () => {
    mount();
  }, { once: true });
})();
