/* Scroll-linked storytelling. Local assets only; works without a server. */
(() => {
  'use strict';
  const body = document.body;
  if (!body) return;
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const $ = selector => document.querySelector(selector);
  const hero = null;
  const canvas = $('#hero-energy');
  const manifesto = $('.manifesto');
  const wordSource = $('.word-reveal [data-i18n="manifestoText"]') || $('.word-reveal[data-i18n="manifestoText"]');
  const journey = $('#supply-journey');
  const steps = journey ? [...journey.querySelectorAll('.journey-step')] : [];
  const marquees = [...document.querySelectorAll('.brand-marquee')];
  const magnets = [...document.querySelectorAll('.magnetic')];
  let paused = reducedMotion.matches || root.classList.contains('motion-paused');
  let words = [];
  let scrollFrame = 0;
  let canvasFrame = 0;
  let canvasVisible = false;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let lastCanvasPaint = 0;
  let elapsed = 0;
  let previousTime = 0;
  let lastJourneyIndex = -2;
  let compact = window.innerWidth <= 800 || coarsePointer.matches;
  let context = null;
  body.classList.add('cinematic-upgrade');
  if (canvas) {
    canvas.setAttribute('aria-hidden', 'true');
    try { context = canvas.getContext('2d', { alpha: true }); } catch (_) {}
  }

  function revealSentence() {
    if (!wordSource) return;
    // Keep one uninterrupted sentence in the accessibility tree. The visual
    // word spans are decorative and are rebuilt after the app translates.
    const previousSentence = wordSource.querySelector('.cinematic-sr-only');
    const source = wordSource.cloneNode(true);
    source.querySelectorAll('br').forEach(br => br.replaceWith(document.createTextNode(' ')));
    const sentence = (previousSentence ? previousSentence.textContent : source.textContent).replace(/\s+/g, ' ').trim();
    const accessible = document.createElement('span');
    accessible.className = 'cinematic-sr-only';
    accessible.textContent = sentence;
    const visual = document.createElement('span');
    visual.className = 'cinematic-words';
    visual.setAttribute('aria-hidden', 'true');
    let pieces;
    if (typeof Intl.Segmenter === 'function') {
      pieces = [...new Intl.Segmenter(root.lang || 'ru', { granularity: 'word' }).segment(sentence)].map(piece => piece.segment);
    } else {
      pieces = root.lang.startsWith('zh') ? Array.from(sentence) : sentence.split(/(\s+)/);
    }
    words = [];
    pieces.forEach(piece => {
      if (/^\s+$/.test(piece)) { visual.append(document.createTextNode(piece)); return; }
      // Closing punctuation stays with the preceding word when lines wrap.
      if (/^[.,!?:;，。！？：；、）»]+$/.test(piece) && words.length) {
        words[words.length - 1].append(document.createTextNode(piece));
        return;
      }
      const span = document.createElement('span');
      span.className = 'cinematic-word';
      span.textContent = piece;
      visual.append(span);
      words.push(span);
    });
    wordSource.replaceChildren(accessible, visual);
    wordSource.classList.add('is-segmented');
  }

  function updateJourney(viewportHeight) {
    if (!steps.length) return;
    const first = steps[0].getBoundingClientRect();
    const last = steps[steps.length - 1].getBoundingClientRect();
    const progress = paused ? 1 : clamp((viewportHeight * .66 - first.top) / Math.max(1, last.bottom - first.top + viewportHeight * .12));
    journey.style.setProperty('--journey-progress', progress.toFixed(4));
    const index = paused ? -1 : Math.min(steps.length - 1, Math.floor(progress * steps.length));
    if (index === lastJourneyIndex) return;
    lastJourneyIndex = index;
    steps.forEach((step, i) => {
      step.classList.toggle('is-active', i === index);
      step.classList.toggle('is-complete', paused || i < index);
      if (i === index) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
  }

  function updateScroll() {
    scrollFrame = 0;
    const viewportHeight = window.innerHeight;
    if (hero) {
      const rect = hero.getBoundingClientRect();
      const progress = paused ? 0 : clamp(-rect.top / Math.max(rect.height, 1));
      hero.style.setProperty('--hero-scroll-y', `${(progress * (compact ? 60 : 150)).toFixed(2)}px`);
      hero.style.setProperty('--hero-content-y', `${(progress * (compact ? 23 : 68)).toFixed(2)}px`);
      hero.style.setProperty('--hero-scroll-scale', (1.035 + progress * .065).toFixed(4));
      hero.style.setProperty('--hero-content-opacity', (1 - progress * .55).toFixed(3));
      hero.style.setProperty('--hero-energy-opacity', (1 - progress * .8).toFixed(3));
    }
    if (manifesto) {
      const rect = manifesto.getBoundingClientRect();
      const shared = window.GDCompanyMotion?.get("manifesto");
      const progress = paused ? 1 : shared ? clamp(shared.progress*2.5) : clamp((viewportHeight * .4 - rect.top) / Math.max(1, rect.height - viewportHeight * .6));
      const portal = clamp((progress - .08) / .86);
      manifesto.style.setProperty('--manifesto-progress', progress.toFixed(4));
      if (!window.GDCompanyMotion) manifesto.style.setProperty('--portal-inset', `${((1 - portal) * (compact ? 9 : 19)).toFixed(2)}%`);
      if (!window.GDCompanyMotion) manifesto.style.setProperty('--portal-scale', (1.14 - portal * .14).toFixed(4));
      words.forEach((word, index) => {
        const illuminated = paused ? 1 : clamp(progress * (words.length + 5) - index - .5);
        word.style.setProperty('--word-strength', (.2 + illuminated * .8).toFixed(3));
      });
    }
    updateJourney(viewportHeight);
  }

  function queueScroll() {
    if (!scrollFrame && !document.hidden) scrollFrame = requestAnimationFrame(updateScroll);
  }

  // A restrained field of machined-looking arcs and travelling orange traces.
  // The left text column is clipped out of the canvas altogether.
  const arcPoint = (position, lane) => {
    const angle = (-164 + position * 302) * Math.PI / 180;
    const radiusX = canvasWidth * (.255 + lane * .026);
    const radiusY = canvasHeight * (.29 + lane * .034);
    const x = Math.cos(angle) * radiusX;
    const y = Math.sin(angle) * radiusY;
    const tilt = -.32;
    return {
      x: canvasWidth * .755 + x * Math.cos(tilt) - y * Math.sin(tilt),
      y: canvasHeight * .525 + x * Math.sin(tilt) + y * Math.cos(tilt)
    };
  };

  function drawArc(start, end, lane) {
    context.beginPath();
    const count = Math.max(5, Math.ceil((end - start) * 120));
    for (let i = 0; i <= count; i++) {
      const point = arcPoint(start + (end - start) * i / count, lane);
      if (!i) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y);
    }
    context.stroke();
  }

  function paintCanvas(time) {
    if (!context || !canvasWidth || !canvasHeight) return;
    context.clearRect(0, 0, canvasWidth, canvasHeight);
    context.save();
    context.beginPath();
    context.rect(canvasWidth * (compact ? .49 : .43), canvasHeight * .08, canvasWidth * .58, canvasHeight * .86);
    context.clip();
    const lanes = compact ? 2 : 4;
    for (let lane = 0; lane < lanes; lane++) {
      context.lineWidth = .65;
      context.strokeStyle = `rgba(196,204,191,${lane % 2 ? .055 : .10})`;
      drawArc(0, 1, lane);
      const head = (time * (.028 + lane * .006) + lane * .24 + .16) % 1;
      const tail = Math.max(0, head - .15);
      const from = arcPoint(tail, lane);
      const to = arcPoint(head, lane);
      const glow = context.createLinearGradient(from.x, from.y, to.x + .01, to.y + .01);
      glow.addColorStop(0, 'rgba(243,74,37,0)');
      glow.addColorStop(.72, 'rgba(243,74,37,.45)');
      glow.addColorStop(1, 'rgba(248,119,76,.9)');
      context.strokeStyle = glow;
      context.lineWidth = lane % 2 ? 1 : 1.5;
      drawArc(tail, head, lane);
      context.fillStyle = 'rgba(251,168,123,.8)';
      context.fillRect(to.x - .85, to.y - .85, 1.7, 1.7);
    }
    const count = compact ? 8 : 20;
    for (let i = 0; i < count; i++) {
      const x = canvasWidth * (.47 + ((i * .173 + time * .003 * (i % 2 ? 1 : -1) + 10) % .54));
      const y = canvasHeight * (.16 + ((i * .217 + time * .009 + 10) % .66));
      const opacity = .12 + (Math.sin(time * .5 + i * 2.1) + 1) * .07;
      context.fillStyle = `rgba(${i % 4 ? '190,201,184' : '243,94,51'},${opacity})`;
      context.fillRect(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
      if (!compact && i % 7 === 0) {
        context.strokeStyle = `rgba(190,201,184,${opacity * .6})`;
        context.lineWidth = .5;
        context.beginPath();context.moveTo(x - 5, y);context.lineTo(x + 5, y);
        context.moveTo(x, y - 5);context.lineTo(x, y + 5);context.stroke();
      }
    }
    context.restore();
  }

  function canvasTick(now) {
    canvasFrame = 0;
    if (paused || document.hidden || !canvasVisible || !context) { previousTime = 0; return; }
    if (previousTime) elapsed += Math.min((now - previousTime) / 1000, .08);
    previousTime = now;
    if (now - lastCanvasPaint >= (compact ? 50 : 1000 / 30)) {
      paintCanvas(elapsed);
      lastCanvasPaint = now;
    }
    canvasFrame = requestAnimationFrame(canvasTick);
  }

  function syncCanvas() {
    if (!context) return;
    if (!paused && !document.hidden && canvasVisible) {
      if (!canvasFrame) canvasFrame = requestAnimationFrame(canvasTick);
    } else {
      if (canvasFrame) cancelAnimationFrame(canvasFrame);
      canvasFrame = 0;
      previousTime = 0;
    }
  }

  function sizeCanvas() {
    if (!context || !hero) return;
    const rect = hero.getBoundingClientRect();
    canvasWidth = Math.round(rect.width);
    canvasHeight = Math.round(rect.height);
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.15 : 1.5);
    canvas.width = Math.round(canvasWidth * ratio);
    canvas.height = Math.round(canvasHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintCanvas(elapsed);
  }

  function resetMagnet(button) {
    button.style.setProperty('--magnetic-x', '0px');
    button.style.setProperty('--magnetic-y', '0px');
  }

  magnets.forEach(button => {
    button.addEventListener('pointermove', event => {
      if (paused || coarsePointer.matches || event.pointerType === 'touch') return;
      const rect = button.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left - rect.width / 2) * .1, -7, 7);
      const y = clamp((event.clientY - rect.top - rect.height / 2) * .1, -5, 5);
      button.style.setProperty('--magnetic-x', `${x.toFixed(2)}px`);
      button.style.setProperty('--magnetic-y', `${y.toFixed(2)}px`);
    }, { passive: true });
    button.addEventListener('pointerleave', () => resetMagnet(button), { passive: true });
    button.addEventListener('blur', () => resetMagnet(button));
  });

  function applyMotion(nextPaused) {
    paused = Boolean(nextPaused || reducedMotion.matches);
    body.classList.toggle('cinematic-paused', paused);
    lastJourneyIndex = -2;
    if (paused) {
      // A paused entrance must still expose every piece of company information.
      document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
      magnets.forEach(resetMagnet);
      if (hero) { hero.style.setProperty('--hero-x', '0px'); hero.style.setProperty('--hero-y', '0px'); }
    }
    updateScroll();
    syncCanvas();
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.target === hero) { canvasVisible = entry.isIntersecting; syncCanvas(); }
      if (entry.target.classList.contains('brand-marquee')) entry.target.classList.toggle('is-in-view', entry.isIntersecting);
    }), { threshold: 0 });
    if (hero) observer.observe(hero);
    marquees.forEach(element => observer.observe(element));
  } else {
    // Safe static decoration on older browsers; the document remains readable.
    marquees.forEach(element => element.classList.add('is-in-view'));
  }

  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', () => {
    compact = window.innerWidth <= 800 || coarsePointer.matches;
    sizeCanvas();
    queueScroll();
  }, { passive: true });
  window.addEventListener('yx:motion', event => applyMotion(event.detail && event.detail.paused));
  window.addEventListener('yx:language', () => { revealSentence(); queueScroll(); });
  reducedMotion.addEventListener('change', () => applyMotion(reducedMotion.matches || root.classList.contains('motion-paused')));
  document.addEventListener('visibilitychange', () => {
    body.classList.toggle('cinematic-hidden', document.hidden);
    syncCanvas();
    if (document.hidden && scrollFrame) { cancelAnimationFrame(scrollFrame); scrollFrame = 0; }
    if (!document.hidden) queueScroll();
  });
  window.addEventListener('pageshow', () => { sizeCanvas(); queueScroll(); syncCanvas(); });
  document.fonts?.ready.then(queueScroll);
  revealSentence();
  sizeCanvas();
  body.classList.toggle('cinematic-hidden', document.hidden);
  applyMotion(paused);
})();
