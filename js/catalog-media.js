// Product photos and technical documents are independent API collections.
(() => {
  'use strict';
  const G = window.GD;
  const esc = G.esc;
  const text = (zh, ru, en) => G.lang === 'zh' ? zh : G.lang === 'en' ? en : ru;
  const photoTypes = new Set(['product_photo', 'packaging_photo', 'detail_photo']);
  const technicalTypes = new Set(['dimension_drawing', 'assembly_drawing', 'technical_drawing']);
  const imageStates = new WeakMap();

  function isLocalMedia(url) {
    return typeof url === 'string' && (
      /^\/media\/[a-f0-9]{64}\/(?:original|thumb|small|medium|large)$/.test(url) ||
      /^\/assets\/catalog\/gallery\/[a-f0-9]{64}\.(?:webp|jpg|jpeg|png)$/.test(url)
    );
  }

  function isPhotoFor(product, media) {
    if (!media || !photoTypes.has(media.media_type) || media.photo_verified !== true ||
        !isLocalMedia(media.url) || !media.actual_brand || !media.actual_mpn || !media.source) return false;
    if (media.scope === 'sku') {
      return media.actual_brand === product.brand && media.actual_mpn === product.manufacturer_part_number;
    }
    return media.scope === 'reference' && !!media.difference_zh && !!media.difference_ru;
  }

  function photos(product) {
    const seen = new Set();
    const records = Array.isArray(product?.image_fallbacks) ? product.image_fallbacks : [];
    return records.filter(m => {
      if (!isPhotoFor(product, m) || seen.has(m.url)) return false;
      seen.add(m.url);
      return true;
    });
  }

  function typeText(media) {
    return G.t(media.scope === 'reference' ? (media.reference_kind === 'same_type' ? 'photoReference' : 'photoSimilar') : 'photoExact');
  }
  function languages(zh, ru, en) {
    return '<span lang="' + G.lang + '">' + esc(text(zh, ru, en) || '') + '</span>';
  }

  function webLink(raw, label) {
    try {
      const url = /^\/assets\/catalog\/licenses\/[a-z0-9-]+\.html$/.test(raw) ? new URL(raw, location.origin) : new URL(raw);
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      return '<a href="' + esc(url.href) + '" target="_blank" rel="noopener noreferrer">' + esc(label || url.hostname) + '</a>';
    } catch { return ''; }
  }

  function caption(media, compact = false) {
    const unknown = v => v === '未核实' ? G.t('unverified') : v;
    const number = [unknown(media.actual_brand), unknown(media.actual_mpn)].filter(Boolean).join(' · ');
    const subject = '<span class="photo-subject">' + esc(G.t('picturedPart') + ': ' + number) + '</span>';
    const difference = media.scope === 'reference' ? '<p class="photo-difference">' + esc(text(media.difference_zh, media.difference_ru,
      media.difference_en || 'Reference photograph, not this model. Brand, dimensions, finish, side, connections, mounting and packaging may differ. Adjacent parts are not necessarily included. Use the listed part number and specifications for selection.')) + '</p>' : '';
    const rawCredit = String(media.credit || '');
    // Keep the photographer and licence names; localise the old bilingual edit annotations.
    const edits = /裁切|裁剪|кадриров|кадрирован|局部|фрагмент/.test(rawCredit);
    const credit = rawCredit.split(' · ').filter(x => !/[\u4e00-\u9fff]|без изменений|исходная фотография|полный кадр|фрагмент оригинала/.test(x)).join(' · ');
    const creditNote = edits ? text('已裁切', 'Кадрировано', 'Cropped') : text('原片', 'Без изменений', 'Unmodified photo');
    const source = webLink(String(G.loc(media.source) || ''), G.t('photoSource'));
    const license = webLink(media.license_url || media.license, media.license || G.t('license')) || esc(media.license || '');
    const details = '<details class="photo-provenance"><summary>' + esc(G.t('photoInfo')) + '</summary>' + subject + difference +
      '<p class="photo-credit">' + esc(credit) + ' · ' + esc(creditNote) + '</p><p>' + [source, license].filter(Boolean).join(' · ') + '</p></details>';
    return '<strong class="photo-badge">' + esc(typeText(media)) + '</strong>' + (compact ? details : subject + details);
  }

  function missing() {
    return '<div class="photo-missing" data-photo-missing>' +
      languages('暂无经核验可展示的实物照片', 'Проверенных фотографий для показа пока нет', 'No verified product photograph available') + '</div>';
  }

  function image(product, view, media, id = '') {
    return '<img ' + (id ? 'id="' + id + '" ' : '') + 'data-gallery-image="' + esc(product.product_id) +
      '" data-view="' + view + '" data-first="' + esc(media.url) + '" width="1000" height="1000" ' +
      (view === 'card' ? 'loading="lazy" ' : '') + 'decoding="async" alt="' +
      esc(typeText(media, G.lang) + ' · ' + (media.actual_brand === '未核实' ? G.t('unverified') : media.actual_brand) + ' ' + (media.actual_mpn === '未核实' ? G.t('unverified') : media.actual_mpn)) + '">';
  }

  function card(product, href, quiet = false) {
    const main = photos(product)[0];
    if (!main) return '<div class="gallery-card-figure">' + missing() + '</div>';
    const contents = image(product, 'card', main);
    return '<figure class="gallery-card-figure" data-gallery-frame>' +
      (href ? '<a class="catalog-card-image" href="' + esc(href) + '">' + contents + '</a>' : contents) +
      (quiet ? '' : '<figcaption data-image-caption>' + caption(main, true) + '</figcaption>') + '</figure>'; 
  }

  function stage(product, media) {
    return '<button class="product-main-image" type="button" data-zoom aria-label="' + esc(G.t('openImage')) + '">' +
      image(product, 'detail', media, 'product-main-image') + '<span>⌕ ' + esc(G.t('openImage')) + '</span></button>';
  }

  function gallery(product) {
    const items = photos(product);
    if (!items.length) return '<div class="product-gallery gallery-detail">' + missing() + '</div>';
    const main = items[0];
    const thumbs = items.length > 1 ? '<div class="product-thumbnails">' + items.map(media =>
      '<button type="button" data-gallery-thumb="' + esc(media.url) + '" aria-pressed="' + (media.url === main.url) +
      '" aria-label="' + esc(typeText(media, G.lang) + ' · ' + (media.actual_brand === '未核实' ? G.t('unverified') : media.actual_brand) + ' ' + (media.actual_mpn === '未核实' ? G.t('unverified') : media.actual_mpn)) + '">' +
      image(product, 'thumb', media) + '<span>' + esc(typeText(media)) +
      esc((media.actual_brand === '未核实' ? G.t('unverified') : media.actual_brand) + ' ' + (media.actual_mpn === '未核实' ? G.t('unverified') : media.actual_mpn)) + '</span></button>').join('') + '</div>' : '';
    return '<div class="product-gallery gallery-detail" data-gallery-frame><div id="media-stage">' + stage(product, main) +
      '</div><div id="media-caption" class="product-media-note" data-image-caption>' + caption(main) + '</div>' + thumbs + '</div>';
  }

  function technical(product) {
    const docs = (product.technical_documents || []).filter(m => technicalTypes.has(m.media_type) && isLocalMedia(m.url));
    if (!docs.length) return '';
    return '<section class="product-section" id="technical-documents" data-technical-documents><h2>' +
      languages('技术资料', 'Технические материалы', 'Technical documents') + '</h2>' + docs.map(doc => {
        const title = (G.lang === 'en' ? doc.alt_en : G.loc(doc.alt) || (G.lang === 'zh' ? doc.alt_zh : doc.alt_ru)) || product.manufacturer_part_number;
        // Open the actual technical record separately. No technical document enters
        // the photo viewer, its thumbnail strip or the photo fallback queue.
        return '<div class="technical-document"><a href="' + esc(doc.url) + '" target="_blank" rel="noopener">' +
          esc(title) + ' ↗</a> ' + webLink(doc.source, text('资料依据', 'Источник данных', 'Data source')) + '</div>';
      }).join('') + '</section>';
  }

  function setCaption(img, media) {
    const frame = img.closest('[data-gallery-frame]');
    const note = frame?.querySelector('[data-image-caption]');
    if (note) note.innerHTML = caption(media, img.dataset.view === 'card');
    if (img.dataset.view === 'detail') {
      frame?.querySelectorAll('[data-gallery-thumb]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.galleryThumb === media.url));
      });
    }
  }

  function bindOne(img, product) {
    if (imageStates.has(img)) return;
    const all = photos(product);
    const first = all.find(m => m.url === img.dataset.first);
    const view = img.dataset.view;
    const queue = view === 'thumb' ? (first ? [first] : []) : [first, ...all.filter(m => m !== first)].filter(Boolean);
    const state = {media: null};
    imageStates.set(img, state);
    let index = 0, original = false;

    function next() {
      const media = queue[index];
      if (!media) {
        state.media = null;
        if (view === 'thumb') img.closest('button')?.remove();
        else {
          const frame = img.closest('[data-gallery-frame]');
          if (frame) frame.innerHTML = missing();
          if (view === 'zoom') {
            const toggle = img.ownerDocument.querySelector('#product-zoom [data-toggle-zoom]');
            if (toggle) toggle.hidden = true;
          }
        }
        return;
      }
      state.media = media;
      img.dataset.scope = media.scope;
      img.dataset.mediaType = media.media_type;
      img.dataset.actualMpn = media.actual_mpn;
      img.alt = typeText(media, G.lang) + ' · ' + (media.actual_brand === '未核实' ? G.t('unverified') : media.actual_brand) + ' ' + (media.actual_mpn === '未核实' ? G.t('unverified') : media.actual_mpn);
      const small = view === 'card' || view === 'thumb';
      const requested = small && !original && isLocalMedia(media.thumbnail_url) ? media.thumbnail_url : media.url;
      img.src = requested;
      if (view !== 'thumb') setCaption(img, media);
      if (view === 'card') document.dispatchEvent(new CustomEvent('gd:photo',{detail:{id:product.product_id}}));
    }

    img.addEventListener('error', () => {
      if (!queue[index]) return;
      if (!original && img.getAttribute('src') !== queue[index].url) original = true;
      else { index++; original = false; }
      next();
    });
    next();
  }

  function bind(root, productById) {
    root.querySelectorAll('img[data-gallery-image]').forEach(img => bindOne(img, productById(img.dataset.galleryImage)));
  }

  function select(product, button) {
    const media = photos(product).find(m => m.url === button.dataset.galleryThumb);
    if (!media) return;
    const frame = button.closest('[data-gallery-frame]');
    frame.querySelector('#media-stage').innerHTML = stage(product, media);
    bind(frame, () => product);
  }

  function zoom(product, dialog, main) {
    const media = imageStates.get(main)?.media;
    if (!media) return false;
    dialog.innerHTML = '<div class="zoom-controls"><button type="button" data-toggle-zoom aria-pressed="false">' +
      esc(text('放大细节', 'Увеличить детали', 'Zoom in')) + '</button><button type="button" data-close-zoom>' + esc(G.t('close')) +
      ' ×</button></div><figure class="gallery-zoom" data-gallery-frame><div class="zoom-canvas" tabindex="0">' +
      image(product, 'zoom', media) + '</div><figcaption data-image-caption>' + caption(media) + '</figcaption></figure>';
    bind(dialog, () => product);
    return true;
  }

  function credits(items) {
    const seen = new Set();
    return items.map(product => {
      const img = document.querySelector('#catalog-grid [data-gallery-image="' + product.product_id + '"]');
      const media = (img && imageStates.get(img)?.media) || photos(product)[0];
      if (!media || seen.has(media.url)) return '';
      seen.add(media.url);
      return '<div class="catalog-photo-credit">' + caption(media) + '</div>';
    }).join('');
  }
  window.GDCatalogMedia = {card, gallery, technical, bind, select, zoom, credits};
})();
