(() => {
  'use strict';
  const locales = {
    en: {
      origins: { china: 'China', europe: 'Europe (example)', japan: 'Japan (example)' },
      cities: { moscow: 'Moscow', spb: 'Saint Petersburg', kazan: 'Kazan', novosibirsk: 'Novosibirsk', vladivostok: 'Vladivostok' },
      ranges: {
        china: { moscow: [9, 16], spb: [10, 18], kazan: [11, 20], novosibirsk: [14, 25], vladivostok: [13, 23] },
        europe: { moscow: [15, 27], spb: [16, 29], kazan: [18, 31], novosibirsk: [21, 36], vladivostok: [22, 38] },
        japan: { moscow: [13, 24], spb: [14, 26], kazan: [16, 28], novosibirsk: [19, 33], vladivostok: [17, 30] }
      },
      days: 'days'
    },
    ru: {
      origins: { china: 'Китай', europe: 'Европа (пример)', japan: 'Япония (пример)' },
      cities: { moscow: 'Москва', spb: 'Санкт-Петербург', kazan: 'Казань', novosibirsk: 'Новосибирск', vladivostok: 'Владивосток' },
      ranges: {
        china: { moscow: [9, 16], spb: [10, 18], kazan: [11, 20], novosibirsk: [14, 25], vladivostok: [13, 23] },
        europe: { moscow: [15, 27], spb: [16, 29], kazan: [18, 31], novosibirsk: [21, 36], vladivostok: [22, 38] },
        japan: { moscow: [13, 24], spb: [14, 26], kazan: [16, 28], novosibirsk: [19, 33], vladivostok: [17, 30] }
      },
      days: 'дн.'
    },
    zh: {
      origins: { china: '中国', europe: '欧洲（示例）', japan: '日本（示例）' },
      cities: { moscow: '莫斯科', spb: '圣彼得堡', kazan: '喀山', novosibirsk: '新西伯利亚', vladivostok: '符拉迪沃斯托克' },
      ranges: {
        china: { moscow: [9, 16], spb: [10, 18], kazan: [11, 20], novosibirsk: [14, 25], vladivostok: [13, 23] },
        europe: { moscow: [15, 27], spb: [16, 29], kazan: [18, 31], novosibirsk: [21, 36], vladivostok: [22, 38] },
        japan: { moscow: [13, 24], spb: [14, 26], kazan: [16, 28], novosibirsk: [19, 33], vladivostok: [17, 30] }
      },
      days: '天'
    }
  };
  const sourcePoints = { china: [837, 159], europe: [528, 109], japan: [888, 148] };
  const cityPoints = {
    moscow: [604, 93], spb: [584, 82], kazan: [636, 93],
    novosibirsk: [730, 95], vladivostok: [867, 127]
  };
  const hub = [815, 181];
  const warehouse = [694, 92];

  function getLocale() {
    return document.documentElement.lang.startsWith('zh') ? 'zh' : document.documentElement.lang.startsWith('en') ? 'en' : 'ru';
  }

  function estimate(origin, city, language = getLocale()) {
    const locale = locales[language] || locales.ru;
    const range = locale.ranges[origin]?.[city];
    if (!range) return null;
    return {
      min: range[0],
      max: range[1],
      text: `${range[0]}–${range[1]} ${locale.days}`,
      origin: locale.origins[origin],
      city: locale.cities[city]
    };
  }

  window.YXShippingDemo = { estimate };

  const section = document.querySelector('#global-route');
  if (!section) return;

  const originSelect = section.querySelector('#demo-origin');
  const destinationSelect = section.querySelector('#demo-destination');
  const sourceNode = section.querySelector('#node-source');
  const destinationNode = section.querySelector('#node-destination');
  const etaOrigin = section.querySelector('#eta-origin');
  const etaCity = section.querySelector('#eta-city');
  const etaRange = section.querySelector('#eta-range');
  const stageTabs = [...section.querySelectorAll('[data-route-stage]')];
  const stageTitle = section.querySelector('#route-stage-title');
  const stageCopy = section.querySelector('#route-stage-copy');
  const stageCheck = section.querySelector('#route-stage-check');
  const stageNumber = section.querySelector('#route-stage-number');
  const stagePanel = section.querySelector('#route-stage-detail');
  let activeStage = 0;
  const stageRouteIds = ['route-source-to-hub', 'route-source-to-hub', 'route-hub-to-warehouse', 'route-warehouse-to-city'];
  const stageCheckKeys = ['logisticsStageCheck0', 'logisticsStageCheck1', 'logisticsStageCheck2', 'logisticsStageCheck3'];

  function curve(start, end, bend = 0.22) {
    const midX = (start[0] + end[0]) / 2;
    const midY = (start[1] + end[1]) / 2 - Math.abs(end[0] - start[0]) * bend;
    return `M${start[0]} ${start[1]} Q${midX} ${midY} ${end[0]} ${end[1]}`;
  }

  function render() {
    const locale = getLocale();
    const origin = originSelect.value;
    const city = destinationSelect.value;
    const estimateResult = estimate(origin, city, locale);
    const source = sourcePoints[origin];
    const destination = cityPoints[city];
    const originLabel = locales[locale].origins[origin];
    const cityLabel = locales[locale].cities[city];

    sourceNode.setAttribute('transform', `translate(${source[0]} ${source[1]})`);
    sourceNode.querySelector('text').textContent = originLabel;
    destinationNode.setAttribute('transform', `translate(${destination[0]} ${destination[1]})`);
    destinationNode.querySelector('text').textContent = cityLabel;

    section.querySelector('#route-source-to-hub').setAttribute('d', curve(source, hub, 0.12));
    section.querySelector('#route-hub-to-warehouse').setAttribute('d', curve(hub, warehouse, 0.36));
    section.querySelector('#route-warehouse-to-city').setAttribute('d', curve(warehouse, destination, 0.16));
    section.querySelector('#route-motion-path').setAttribute('href', `#${stageRouteIds[activeStage]}`);

    etaOrigin.textContent = originLabel;
    etaCity.textContent = cityLabel;
    etaRange.textContent = estimateResult ? estimateResult.text : '—';
    const mapSvg = section.querySelector('#demo-world-map');
    mapSvg.setAttribute('aria-label', `${originLabel} → China → Russia → ${cityLabel}`);
    section.querySelector('#map-svg-title').textContent = locale === 'zh'
      ? 'GD-STAR 全球物流路线演示'
      : locale === 'en' ? 'GD-STAR global logistics route demo'
        : 'Демонстрация глобального маршрута GD-STAR';
    section.querySelector('#map-svg-desc').textContent = locale === 'zh'
      ? '从示例采购地区经中国集货后运往俄罗斯目的地的示意路线。'
      : locale === 'en' ? 'Illustrative route from a sourcing region through China to a destination in Russia.'
        : 'Схема маршрута от региона закупки через консолидацию в Китае до пункта назначения в России.';
    section.querySelectorAll('[data-destination-card]').forEach(button => {
      const regionEstimate = estimate(origin, button.dataset.destinationCard, locale);
      button.setAttribute('aria-pressed', String(button.dataset.destinationCard === city));
      button.querySelector('[data-region-eta]').textContent = regionEstimate ? regionEstimate.text : '—';
    });
    renderStage(locale);
  }

  function renderStage(language = getLocale()) {
    const translations = window.YX_CONTENT[language] || window.YX_CONTENT.ru;
    const stage = activeStage;
    stageTabs.forEach((tab, index) => {
      const selected = index === stage;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      tab.classList.toggle('is-active', selected);
    });
    stagePanel.setAttribute('aria-labelledby', `route-stage-tab-${stage}`);
    stageNumber.textContent = `0${stage + 1} / 04`;
    stageTitle.textContent = translations[`logisticsStep${stage + 1}`];
    stageCopy.textContent = translations[`logisticsStep${stage + 1}Body`];
    stageCheck.textContent = translations[stageCheckKeys[stage]];
    section.querySelectorAll('.map-route').forEach(path => {
      path.classList.toggle('is-active', path.id === stageRouteIds[stage]);
    });
  }

  originSelect.addEventListener('change', render);
  destinationSelect.addEventListener('change', render);
  stageTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      activeStage = index;
      render();
    });
    tab.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      activeStage = (index + (event.key === 'ArrowRight' ? 1 : stageTabs.length - 1)) % stageTabs.length;
      stageTabs[activeStage].focus();
      render();
    });
  });
  section.querySelectorAll('[data-destination-card]').forEach(button => {
    button.addEventListener('click', () => {
      destinationSelect.value = button.dataset.destinationCard;
      destinationSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  window.addEventListener('gd:language', render);
  render();
})();
