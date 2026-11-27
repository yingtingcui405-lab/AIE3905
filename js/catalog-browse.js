/* Lightweight catalogue interactions; product facts stay in the catalogue API. */
(() => {
  'use strict';
  const G = window.GD;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rail = document.querySelector('#category-shortcuts');
  const hero = document.querySelector('.catalog-hero');
  const categoryPhotos = window.GDCatalogCategoryPhotos || {};
  const categoryIds = ['oil-filter-element','engine-air-filter','brake-disc','spark-plug','lambda-sensor','genuine-body-trim'];
  let visibleItems = [], lastCategories = [], lastCategoryMarkup = null, creditTimer;
  let pointerFrame = 0, pendingPointer = null;
  const seenProducts = new Set();
  const motionPaused = () => reduced.matches || document.visibilityState !== 'visible';
  function reveal(card, animate = false) {
    if (!animate) card.classList.remove('motion-ready');
    card.classList.add('is-visible');
    if (card.dataset.product) seenProducts.add(card.dataset.product);
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      reveal(entry.target, !motionPaused());
      observer.unobserve(entry.target);
    });
  }, {threshold: 0.04}) : null;

  function updateStats(categories) {
    const stats = document.querySelector('.catalog-hero-stats');
    const totalNode = document.querySelector('#catalog-total');
    const categoryNode = document.querySelector('#catalog-category-total');
    const valid = Array.isArray(categories) && categories.length > 0 &&
      categories.every(item => item && Number.isSafeInteger(item.count) && item.count >= 0);
    const total = valid ? categories.reduce((sum, item) => sum + item.count, 0) : NaN;
    if (stats) stats.hidden = !valid || !Number.isSafeInteger(total);
    if (!valid || !Number.isSafeInteger(total)) return;
    const locale = G.lang === 'zh' ? 'zh-CN' : G.lang === 'ru' ? 'ru-RU' : 'en-GB';
    const numbers = new Intl.NumberFormat(locale);
    if (totalNode) totalNode.textContent = numbers.format(total);
    if (categoryNode) categoryNode.textContent = numbers.format(categories.length);
  }
  function categoryCount(count) {
    const lang = G.lang === 'zh' ? 'zh-CN' : G.lang === 'ru' ? 'ru-RU' : 'en-GB';
    const form = new Intl.PluralRules(lang).select(count);
    const key = form === 'one' ? 'categoryItemOne' : form === 'few' ? 'categoryItemFew' : 'categoryItemMany';
    return `${new Intl.NumberFormat(lang).format(count)} ${G.t(key)}`;
  }
  function controls(categories, state) {
    lastCategories = Array.isArray(categories) ? categories : [];
    updateStats(lastCategories);
    if (rail) {
      const markup = categoryIds.map(id => {
        const item = lastCategories.find(c => c.id === id);
        if (!item) return '';
        const photo = categoryPhotos[id]?.image_fallbacks?.[0];
        const photoHTML = photo ? `<span class="category-photo" aria-hidden="true"><img src="${G.esc(photo.thumbnail_url || photo.url)}" alt="" width="300" height="180" decoding="async"></span>` : '';
        return `<button type="button" class="category-tile" data-category-shortcut="${id}" aria-pressed="${state.get('category') === id}">${photoHTML}<span class="category-copy"><span class="category-name">${G.esc(G.category(id))}</span><small class="category-count">${G.esc(categoryCount(item.count))}</small></span><svg class="category-selected" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8 3 3 5-6"/></svg></button>`;
      }).join('');
      // Avoid replacing a focused control during the ten-second data refresh.
      if (lastCategoryMarkup !== markup) {
        rail.innerHTML = markup; lastCategoryMarkup = markup;
        rail.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.hidden = true; }, {once: true}));
      }
    }
    const option = document.querySelector('#catalog-sort option[value="relevance"]');
    if (option) option.textContent = G.t(state.get('q') ? 'sortRelevant' : 'sortBrowse');
  }
  function updateCredits() {
    const el = document.querySelector('#catalog-photo-credits');
    if (el) el.innerHTML = window.GDCatalogMedia.credits([...visibleItems, ...Object.values(categoryPhotos)]);
  }
  function render(items) {
    visibleItems = items;
    observer?.disconnect();
    document.querySelectorAll('#catalog-grid .catalog-card').forEach((card, index) => {
      card.style.setProperty('--entry-delay', `${Math.min(index % 3, 2) * 55}ms`);
      // A refresh recreates the DOM; already viewed products must not fade out again.
      if (seenProducts.has(card.dataset.product) || !observer || motionPaused()) reveal(card);
      else { card.classList.add('motion-ready'); observer.observe(card); }
    });
    updateCredits();
  }
  document.addEventListener('gd:photo', () => { clearTimeout(creditTimer); creditTimer = setTimeout(updateCredits, 80); });
  function resetPointer() {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    pendingPointer = null;
    hero?.style.removeProperty('--pointer-x');
    hero?.style.removeProperty('--pointer-y');
  }
  function syncMotion() {
    const paused = motionPaused();
    document.body.classList.toggle('catalog-motion-paused', paused);
    if (paused) {
      resetPointer();
      observer?.disconnect();
      // Pausing must never leave products hidden behind an unfinished entrance.
      document.querySelectorAll('#catalog-grid .catalog-card.motion-ready').forEach(card => reveal(card));
    }
  }
  document.addEventListener('visibilitychange', syncMotion);
  if (reduced.addEventListener) reduced.addEventListener('change', syncMotion);
  else reduced.addListener(syncMotion);
  window.addEventListener('gd:language', () => { updateStats(lastCategories); syncMotion(); });
  if (hero && matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', event => {
      if (motionPaused()) return;
      pendingPointer = {x: event.clientX, y: event.clientY};
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        if (motionPaused() || !pendingPointer) return;
        const rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const clamp = value => Math.max(0, Math.min(100, value));
        hero.style.setProperty('--pointer-x', `${clamp((pendingPointer.x - rect.left) / rect.width * 100)}%`);
        hero.style.setProperty('--pointer-y', `${clamp((pendingPointer.y - rect.top) / rect.height * 100)}%`);
        pendingPointer = null;
      });
    }, {passive: true});
    hero.addEventListener('pointerleave', resetPointer);
  }
  updateStats([]);
  syncMotion();
  window.GDCatalogBrowse = {controls, render};
})();
