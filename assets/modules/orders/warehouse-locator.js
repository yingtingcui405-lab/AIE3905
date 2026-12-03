(() => {
  'use strict';

  const locations = [
    { id: 'yubei', nameKey: 'warehouseYubei', lat: 29.718, lon: 106.63 },
    { id: 'xiamen', nameKey: 'warehouseXiamen', lat: 24.48, lon: 118.09 },
    { id: 'hengyang', nameKey: 'warehouseHengyang', lat: 26.893, lon: 112.572 },
    { id: 'zunyi', nameKey: 'warehouseZunyi', lat: 27.725, lon: 106.928 },
    { id: 'shunde', nameKey: 'warehouseShunde', lat: 22.805, lon: 113.294 },
    { id: 'humen', nameKey: 'warehouseHumen', lat: 22.818, lon: 113.673 },
    { id: 'zhuhai', nameKey: 'warehouseZhuhai', lat: 22.271, lon: 113.577 },
    { id: 'panyu', nameKey: 'warehousePanyu', lat: 22.937, lon: 113.384 },
    { id: 'tianhe', nameKey: 'warehouseTianhe', lat: 23.13, lon: 113.36 },
    { id: 'huadu', nameKey: 'warehouseHuadu', lat: 23.404, lon: 113.22 }
  ];

  const root = document.querySelector('#warehouse-finder');
  if (!root) return;

  const mapElement = root.querySelector('#warehouse-map');
  const statusElement = root.querySelector('#warehouse-location-status');
  const locationForm = root.querySelector('#warehouse-location-form');
  const locationInput = root.querySelector('#warehouse-location-input');
  const placeResultsElement = root.querySelector('#warehouse-place-results');
  const locateButton = root.querySelector('#warehouse-use-location');
  const listElement = root.querySelector('#warehouse-list');
  const selectedElement = root.querySelector('#warehouse-selected');
  const directionsLink = root.querySelector('#warehouse-open-directions');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  mapElement.innerHTML = `
    <svg id="warehouse-map-svg" viewBox="0 0 256 156" role="application" aria-label="${text('warehouseMapLabel')}" preserveAspectRatio="none">
      <image id="warehouse-offline-map" href="/assets/modules/orders/world-countries.svg" x="0" y="0" width="1200" height="600" preserveAspectRatio="none"></image>
      <g id="warehouse-tile-layer"></g>
      <g id="warehouse-route-layer"></g>
      <g id="warehouse-marker-layer"></g>
    </svg>
    <div class="warehouse-map__controls" role="group" aria-label="${text('warehouseMapControls')}">
      <button type="button" data-map-zoom="in" aria-label="${text('warehouseZoomIn')}" title="${text('warehouseZoomIn')}">+</button>
      <button type="button" data-map-zoom="out" aria-label="${text('warehouseZoomOut')}" title="${text('warehouseZoomOut')}">−</button>
      <button type="button" data-map-zoom="fit" aria-label="${text('warehouseResetView')}" title="${text('warehouseResetView')}">⌖</button>
    </div>
    <span class="warehouse-map__attribution"></span>`;
  const mapSvg = mapElement.querySelector('#warehouse-map-svg');
  const offlineMap = mapElement.querySelector('#warehouse-offline-map');
  const tileLayer = mapElement.querySelector('#warehouse-tile-layer');
  const markerLayer = mapElement.querySelector('#warehouse-marker-layer');
  const routeLayerElement = mapElement.querySelector('#warehouse-route-layer');
  const attributionElement = mapElement.querySelector('.warehouse-map__attribution');
  let origin = null;
  let originPlace = null;
  let approximateOrigin = false;
  let selectedLocation = null;
  let lastStatus = { key: 'warehouseLocationPrompt', params: [] };
  let routeLayer = null;
  let routeCoordinates = null;
  let currentRoute = null;
  let routeController = null;
  let geocodeController = null;
  let requestId = 0;
  const markers = new Map();
  let originMarkerElement = null;
  let mapMode = 'tiles';
  let tileFallbackTimer = null;
  let tileRenderTimer = null;
  const tileImages = new Map();
  const activePointers = new Map();
  let gesture = null;
  const geocodeCache = new Map();
  const localPlaces = [
    { lat: 55.7558, lon: 37.6173, names: ['Moscow', 'Moskva', 'Москва', '莫斯科'] },
    { lat: 59.9343, lon: 30.3351, names: ['Saint Petersburg', 'St Petersburg', 'Санкт-Петербург', '圣彼得堡'] },
    { lat: 55.7961, lon: 49.1064, names: ['Kazan', 'Казань', '喀山'] },
    { lat: 55.0084, lon: 82.9357, names: ['Novosibirsk', 'Новосибирск', '新西伯利亚'] },
    { lat: 43.1155, lon: 131.8855, names: ['Vladivostok', 'Владивосток', '符拉迪沃斯托克', '海参崴'] },
    { lat: 39.9042, lon: 116.4074, names: ['Beijing', '北京', '北京市', 'Пекин'] },
    { lat: 31.2304, lon: 121.4737, names: ['Shanghai', '上海', 'Шанхай'] },
    { lat: 25.0399, lon: 102.7169, names: ['Kunming', '昆明', '昆明市', 'Куньмин'] },
    { lat: 24.3285, lon: 109.4240, names: ['Liuzhou', '柳州', '柳州市', 'Лючжоу'] },
    { lat: 22.5431, lon: 114.0579, names: ['Shenzhen', '深圳', 'Шэньчжэнь'] },
    { lat: 23.1291, lon: 113.2644, names: ['Guangzhou', '广州', 'Гуанчжоу'] },
    { lat: 23.1300, lon: 113.3600, names: ['Tianhe', '天河', 'Тяньхэ'] },
    { lat: 22.8050, lon: 113.2940, names: ['Shunde', '顺德', 'Шуньдэ'] },
    { lat: 22.8180, lon: 113.6730, names: ['Humen', '虎门', 'Хумэнь'] },
    { lat: 22.2710, lon: 113.5770, names: ['Zhuhai', '珠海', 'Чжухай'] },
    { lat: 22.9370, lon: 113.3840, names: ['Panyu', '番禺', 'Паньюй'] },
    { lat: 23.4040, lon: 113.2200, names: ['Huadu', '花都', 'Хуаду'] },
    { lat: 24.4800, lon: 118.0900, names: ['Xiamen', '厦门', 'Сямэнь'] },
    { lat: 26.8930, lon: 112.5720, names: ['Hengyang', '衡阳', 'Хэнъян'] },
    { lat: 27.7250, lon: 106.9280, names: ['Zunyi', '遵义', 'Цзуньи'] },
    { lat: 29.7180, lon: 106.6300, names: ['Chongqing', '渝北', '重庆', 'Чунцин'] }
  ];

  function locale() {
    const language = document.documentElement.lang.toLowerCase();
    return language.startsWith('zh') ? 'zh' : language.startsWith('en') ? 'en' : 'ru';
  }

  function text(key) {
    const dictionary = window.YX_CONTENT?.[locale()];
    const fallback = window.YX_CONTENT?.en;
    return dictionary?.[key] || fallback?.[key] || key;
  }

  function format(key, values = []) {
    return values.reduce((result, value, index) => result.replace(`{${index}}`, value), text(key));
  }

  function setStatus(key, state = 'idle', ...params) {
    lastStatus = { key, params };
    const displayParams = ['warehouseRouteReady', 'warehouseRouteReadyApproximate'].includes(key)
      ? params.map(parameter => locations.some(location => location.nameKey === parameter) ? text(parameter) : parameter)
      : params;
    statusElement.textContent = format(key, displayParams);
    statusElement.dataset.state = state;
  }

  function haversineMeters(from, to) {
    const radians = value => value * Math.PI / 180;
    const latitudeDelta = radians(to.lat - from.lat);
    const longitudeDelta = radians(to.lon - from.lon);
    const a = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(longitudeDelta / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistance(meters) {
    const kilometers = meters / 1000;
    const digits = kilometers < 10 ? 1 : 0;
    const formatted = new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(kilometers);
    return format('warehouseDistanceKm', [formatted]);
  }

  function formatDuration(seconds) {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return format('warehouseDurationMinutes', [String(minutes)]);
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder
      ? format('warehouseDurationHoursMinutes', [String(hours), String(remainder)])
      : format('warehouseDurationHours', [String(hours)]);
  }

  function localPlace(query) {
    const coordinateMatch = query.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,，;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (coordinateMatch) {
      const lat = Number(coordinateMatch[1]);
      const lon = Number(coordinateMatch[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        return { lat, lon, source: 'coordinates', label: query, city: query, address: '' };
      }
    }

    const normalize = value => value.normalize('NFKC').toLocaleLowerCase().replace(/[\s,，、.·\-_/]+/g, '');
    const normalizedQuery = normalize(query);
    const match = localPlaces
      .flatMap(place => place.names.map(name => ({ place, normalizedName: normalize(name) })))
      .filter(({ normalizedName }) => normalizedName.length >= 2 && normalizedQuery.includes(normalizedName))
      .sort((left, right) => right.normalizedName.length - left.normalizedName.length)[0];
    return match ? {
      lat: match.place.lat,
      lon: match.place.lon,
      source: 'city',
      label: query,
      city: query,
      address: ''
    } : null;
  }

  function rankedLocations() {
    return locations.map(location => ({
      ...location,
      directDistance: origin ? haversineMeters(origin, location) : null
    })).sort((a, b) => {
      if (!origin) return locations.findIndex(entry => entry.id === a.id) - locations.findIndex(entry => entry.id === b.id);
      return a.directDistance - b.directDistance;
    });
  }

  function toMapPoint(latitude, longitude) {
    if (mapMode === 'tiles') {
      const radians = Math.max(-85.05112878, Math.min(85.05112878, Number(latitude))) * Math.PI / 180;
      return {
        x: (Number(longitude) + 180) * (256 / 360),
        y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) * 128
      };
    }
    return {
      x: (Number(longitude) + 180) * (1200 / 360),
      y: (90 - Number(latitude)) * (600 / 180)
    };
  }

  function readViewBox() {
    return mapSvg.getAttribute('viewBox').split(/\s+/).map(Number);
  }

  function setViewBox(left, top, width, height, render = true) {
    const worldHeight = mapMode === 'tiles' ? 256 : 600;
    const worldWidth = mapMode === 'tiles' ? 256 : 1200;
    const rect = mapElement.getBoundingClientRect();
    const aspect = Math.max(0.5, rect.width / Math.max(rect.height, 1));
    const maximumHeight = worldHeight;
    const maximumWidth = Math.max(worldWidth, maximumHeight * aspect);
    width = Math.min(maximumWidth, Math.max(mapMode === 'tiles' ? 0.0008 : 0.2, width));
    height = width / aspect;
    if (height > maximumHeight) {
      height = maximumHeight;
      width = height * aspect;
    }
    top = Math.max(0, Math.min(worldHeight - height, top));
    mapSvg.setAttribute('viewBox', `${left} ${top} ${width} ${height}`);
    if (render) {
      renderMarkers();
      scheduleTileRender();
    }
  }

  function fitMap(points) {
    if (!points.length) return;
    const projected = points.map(point => toMapPoint(point.lat, point.lon));
    const bounds = projected.reduce((current, point) => ({
      minX: Math.min(current.minX, point.x),
      maxX: Math.max(current.maxX, point.x),
      minY: Math.min(current.minY, point.y),
      maxY: Math.max(current.maxY, point.y)
    }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
    const { minX, maxX, minY, maxY } = bounds;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const rect = mapElement.getBoundingClientRect();
    const aspect = Math.max(0.5, rect.width / Math.max(rect.height, 1));
    let width = Math.max((maxX - minX) * 1.45, mapMode === 'tiles' ? 13 : 180);
    let height = Math.max((maxY - minY) * 1.45, mapMode === 'tiles' ? 10 : 90);
    width = Math.max(width, height * aspect);
    height = width / aspect;
    setViewBox(centerX - width / 2, centerY - height / 2, width, height);
  }

  function mapScale() {
    const [, , viewWidth, viewHeight] = readViewBox();
    const rect = mapSvg.getBoundingClientRect();
    return Math.max(0.01, Math.min(rect.width / viewWidth, rect.height / viewHeight));
  }

  function scheduleTileRender() {
    if (mapMode !== 'tiles') return;
    window.clearTimeout(tileRenderTimer);
    tileRenderTimer = window.setTimeout(renderTiles, 80);
  }

  function hasLoadedTiles() {
    return [...tileLayer.children].some(tile => tile.dataset.mapLoaded === 'true');
  }

  function scheduleTileFallback() {
    window.clearTimeout(tileFallbackTimer);
    tileFallbackTimer = window.setTimeout(() => {
      if (mapMode === 'tiles' && !hasLoadedTiles()) activateOfflineMap();
    }, 10000);
  }

  function renderTiles() {
    if (mapMode !== 'tiles') return;
    const [left, top, width, height] = readViewBox();
    const zoom = Math.max(0, Math.min(19, Math.floor(Math.log2(mapScale()))));
    const tileCount = 2 ** zoom;
    const tileWorldSize = 256 / tileCount;
    const firstX = Math.floor(left / tileWorldSize);
    const lastX = Math.floor((left + width) / tileWorldSize);
    const firstY = Math.max(0, Math.floor(top / tileWorldSize));
    const lastY = Math.min(tileCount - 1, Math.floor((top + height) / tileWorldSize));
    const visible = new Set();
    for (let x = firstX; x <= lastX; x += 1) {
      const wrappedX = ((x % tileCount) + tileCount) % tileCount;
      for (let y = firstY; y <= lastY; y += 1) {
        const key = `${zoom}/${x}/${y}`;
        visible.add(key);
        let tile = tileImages.get(key);
        if (!tile) {
          tile = document.createElementNS(svgNamespace, 'image');
          tile.setAttribute('x', String(x * tileWorldSize));
          tile.setAttribute('y', String(y * tileWorldSize));
          tile.setAttribute('width', String(tileWorldSize));
          tile.setAttribute('height', String(tileWorldSize));
          tile.setAttribute('preserveAspectRatio', 'none');
          tile.addEventListener('load', () => {
            if (mapMode !== 'tiles') return;
            tile.dataset.mapLoaded = 'true';
            window.clearTimeout(tileFallbackTimer);
            attributionElement.textContent = text('warehouseMapAttribution');
          });
          tile.addEventListener('error', () => {
            if (mapMode !== 'tiles' || !tile.isConnected) return;
            if (tile.dataset.mapService === 'World_Street_Map') {
              setTileSource(tile, zoom, y, wrappedX, 'World_Imagery');
              return;
            }
            if (tile.dataset.mapService === 'World_Imagery') {
              setTileSource(tile, zoom, y, wrappedX, 'OpenStreetMap');
              scheduleTileFallback();
              return;
            }
            tile.dataset.mapFailed = 'true';
            tile.removeAttribute('href');
            scheduleTileFallback();
          });
          const useImagery = zoom >= 19 || (
            zoom >= 14
            && tileLongitude(wrappedX, zoom) >= 73
            && tileLongitude(wrappedX, zoom) <= 135
            && tileLatitude(y, zoom) >= 18
            && tileLatitude(y, zoom) <= 54
          );
          setTileSource(tile, zoom, y, wrappedX, useImagery ? 'World_Imagery' : 'World_Street_Map');
          tileImages.set(key, tile);
        } else {
          tile.setAttribute('x', String(x * tileWorldSize));
          tile.setAttribute('y', String(y * tileWorldSize));
        }
        tileLayer.append(tile);
      }
    }
    [...tileImages.entries()].forEach(([key, tile]) => {
      if (!visible.has(key)) tile.remove();
    });
    while (tileImages.size > 120) {
      const [oldestKey, oldestTile] = tileImages.entries().next().value;
      oldestTile.remove();
      tileImages.delete(oldestKey);
    }
    if (hasLoadedTiles()) window.clearTimeout(tileFallbackTimer);
    else scheduleTileFallback();
  }

  function setTileSource(tile, zoom, y, x, service) {
    tile.dataset.mapService = service;
    tile.dataset.mapLoaded = 'false';
    tile.dataset.mapFailed = 'false';
    tile.setAttribute('href', service === 'OpenStreetMap'
      ? `https://tile.openstreetmap.org/${zoom}/${y}/${x}.png`
      : `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/${zoom}/${y}/${x}`);
  }

  function tileLongitude(x, zoom) {
    return (x + 0.5) / (2 ** zoom) * 360 - 180;
  }

  function tileLatitude(y, zoom) {
    const mercator = Math.PI * (1 - 2 * (y + 0.5) / (2 ** zoom));
    return Math.atan(Math.sinh(mercator)) * 180 / Math.PI;
  }

  function redrawRoute() {
    if (!routeLayer || !routeCoordinates) return;
    routeLayer.setAttribute('points', routeCoordinates.map(([longitude, latitude]) => {
      const point = toMapPoint(latitude, longitude);
      return `${point.x},${point.y}`;
    }).join(' '));
  }

  function activateOfflineMap() {
    if (mapMode !== 'tiles') return;
    mapMode = 'offline';
    window.clearTimeout(tileFallbackTimer);
    window.clearTimeout(tileRenderTimer);
    tileLayer.replaceChildren();
    offlineMap.classList.add('is-visible');
    attributionElement.textContent = text('warehouseOfflineAttribution');
    const points = origin && selectedLocation
      ? [origin, selectedLocation]
      : locations;
    fitMap(points);
    redrawRoute();
  }

  function zoomAt(factor, clientX, clientY) {
    const [left, top, width, height] = readViewBox();
    const rect = mapSvg.getBoundingClientRect();
    const ratioX = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ratioY = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const focusX = left + ratioX * width;
    const focusY = top + ratioY * height;
    const nextWidth = width * factor;
    const nextHeight = nextWidth / (rect.width / rect.height);
    setViewBox(focusX - ratioX * nextWidth, focusY - ratioY * nextHeight, nextWidth, nextHeight);
  }

  function resetMapView() {
    fitMap(origin && selectedLocation ? [origin, selectedLocation] : locations);
  }

  function panView(start, current, baseView) {
    const rect = mapSvg.getBoundingClientRect();
    setViewBox(
      baseView[0] - (current.x - start.x) * baseView[2] / rect.width,
      baseView[1] - (current.y - start.y) * baseView[3] / rect.height,
      baseView[2],
      baseView[3]
    );
  }

  function pointerDistance(first, second) {
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  function pointerCenter(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  mapSvg.addEventListener('wheel', event => {
    event.preventDefault();
    zoomAt(event.deltaY < 0 ? 0.8 : 1.25, event.clientX, event.clientY);
  }, { passive: false });

  mapSvg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest?.('.warehouse-map-marker')) return;
    event.preventDefault();
    mapSvg.focus({ preventScroll: true });
    mapSvg.setPointerCapture(event.pointerId);
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 1) {
      gesture = { type: 'pan', start: { x: event.clientX, y: event.clientY }, view: readViewBox() };
    } else {
      const [first, second] = [...activePointers.values()];
      gesture = {
        type: 'pinch',
        startCenter: pointerCenter(first, second),
        startDistance: pointerDistance(first, second),
        view: readViewBox()
      };
    }
    mapElement.classList.add('is-panning');
  });

  mapSvg.addEventListener('pointermove', event => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!gesture) return;
    if (activePointers.size === 1 && gesture.type === 'pan') {
      const current = activePointers.get(event.pointerId);
      panView(gesture.start, current, gesture.view);
      return;
    }
    if (activePointers.size >= 2 && gesture.type === 'pinch') {
      const [first, second] = [...activePointers.values()];
      const rect = mapSvg.getBoundingClientRect();
      const center = pointerCenter(first, second);
      const ratioX = (gesture.startCenter.x - rect.left) / rect.width;
      const ratioY = (gesture.startCenter.y - rect.top) / rect.height;
      const factor = gesture.startDistance / Math.max(pointerDistance(first, second), 1);
      const width = gesture.view[2] * factor;
      const height = width / (rect.width / rect.height);
      const focusX = gesture.view[0] + ratioX * gesture.view[2];
      const focusY = gesture.view[1] + ratioY * gesture.view[3];
      setViewBox(
        focusX - ratioX * width - (center.x - gesture.startCenter.x) * width / rect.width,
        focusY - ratioY * height - (center.y - gesture.startCenter.y) * height / rect.height,
        width,
        height
      );
    }
  });

  function finishPointer(event) {
    activePointers.delete(event.pointerId);
    if (activePointers.size === 1) {
      const [remaining] = activePointers.values();
      gesture = { type: 'pan', start: { ...remaining }, view: readViewBox() };
    } else if (!activePointers.size) {
      gesture = null;
      mapElement.classList.remove('is-panning');
    }
  }

  mapSvg.addEventListener('pointerup', finishPointer);
  mapSvg.addEventListener('pointercancel', finishPointer);
  mapSvg.addEventListener('lostpointercapture', finishPointer);
  mapSvg.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') zoomAt(0.8, mapElement.getBoundingClientRect().left + mapElement.clientWidth / 2, mapElement.getBoundingClientRect().top + mapElement.clientHeight / 2);
    else if (event.key === '-' || event.key === '_') zoomAt(1.25, mapElement.getBoundingClientRect().left + mapElement.clientWidth / 2, mapElement.getBoundingClientRect().top + mapElement.clientHeight / 2);
    else if (event.key === 'Home') resetMapView();
    else return;
    event.preventDefault();
  });

  mapElement.querySelectorAll('[data-map-zoom]').forEach(button => {
    button.addEventListener('click', () => {
      const rect = mapSvg.getBoundingClientRect();
      if (button.dataset.mapZoom === 'fit') {
        resetMapView();
        return;
      }
      zoomAt(button.dataset.mapZoom === 'in' ? 0.65 : 1.55, rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
  });

  function createWarehouseMarker(location, index) {
    const group = document.createElementNS(svgNamespace, 'g');
    group.classList.add('warehouse-map-marker');
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    const leader = document.createElementNS(svgNamespace, 'line');
    leader.classList.add('warehouse-map-leader');
    const circle = document.createElementNS(svgNamespace, 'circle');
    const number = document.createElementNS(svgNamespace, 'text');
    number.setAttribute('text-anchor', 'middle');
    number.setAttribute('dy', '4');
    number.textContent = String(index + 1);
    const title = document.createElementNS(svgNamespace, 'title');
    title.textContent = `${text(location.nameKey)} · ${text('warehouseApproxArea')}`;
    group.append(leader, circle, number, title);
    const activate = () => selectLocation(location);
    group.addEventListener('click', activate);
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
    markerLayer.append(group);
    return group;
  }

  function renderMarkers() {
    const nearestId = origin ? rankedLocations()[0].id : null;
    const scale = mapScale();
    const pixelOffsets = {
      shunde: [-16, -12],
      humen: [17, -14],
      zhuhai: [-18, 12],
      panyu: [0, 20],
      tianhe: [18, 10],
      huadu: [0, -22]
    };
    locations.forEach(location => {
      const marker = markers.get(location.id);
      const point = toMapPoint(location.lat, location.lon);
      const [offsetX, offsetY] = pixelOffsets[location.id] || [0, 0];
      marker.setAttribute('transform', `translate(${point.x + offsetX / scale} ${point.y + offsetY / scale}) scale(${1 / scale})`);
      marker.classList.toggle('is-nearest', location.id === nearestId);
      marker.querySelector('title').textContent = `${text(location.nameKey)} · ${text(location.id === nearestId ? 'warehouseNearestLabel' : 'warehouseApproxArea')}`;
      marker.querySelector('circle').setAttribute('r', '12');
      marker.querySelector('text').setAttribute('font-size', '10');
      marker.querySelector('line').setAttribute('x1', '0');
      marker.querySelector('line').setAttribute('y1', '0');
      marker.querySelector('line').setAttribute('x2', String(-offsetX));
      marker.querySelector('line').setAttribute('y2', String(-offsetY));
      marker.querySelector('line').classList.toggle('is-visible', Boolean(offsetX || offsetY));
    });
    if (originMarkerElement) {
      const point = toMapPoint(origin.lat, origin.lon);
      originMarkerElement.setAttribute('transform', `translate(${point.x} ${point.y}) scale(${1 / scale})`);
      originMarkerElement.querySelector('circle').setAttribute('r', '8');
      originMarkerElement.querySelector('title').textContent = text('warehouseYourLocation');
    }
  }

  function renderList() {
    const ranked = rankedLocations();
    listElement.replaceChildren();
    ranked.forEach((location, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.locationId = location.id;
      button.setAttribute('aria-current', String(location.id === selectedLocation?.id));

      const number = document.createElement('span');
      number.className = 'warehouse-list__number';
      number.textContent = String(locations.findIndex(entry => entry.id === location.id) + 1).padStart(2, '0');
      const name = document.createElement('span');
      name.className = 'warehouse-list__name';
      name.textContent = text(location.nameKey);
      const distance = document.createElement('span');
      distance.className = 'warehouse-list__distance';
      distance.textContent = origin
        ? index === 0
          ? `${text('warehouseNearestLabel')} · ${formatDistance(location.directDistance)}`
          : formatDistance(location.directDistance)
        : text('warehouseApproxArea');

      button.append(number, name, distance);
      button.addEventListener('click', () => selectLocation(location));
      item.append(button);
      listElement.append(item);
    });
  }

  function makeMetric(label, value) {
    const wrapper = document.createElement('div');
    const caption = document.createElement('span');
    caption.textContent = label;
    const result = document.createElement('b');
    result.textContent = value;
    wrapper.append(caption, result);
    return wrapper;
  }

  function renderSelection(location, route = null) {
    selectedElement.replaceChildren();
    selectedElement.hidden = !location;
    directionsLink.hidden = !origin || !location;
    if (!location) return;

    const badge = document.createElement('span');
    badge.className = 'warehouse-selected__eyebrow';
    badge.textContent = location.id === rankedLocations()[0].id && origin
      ? text('warehouseNearestLabel')
      : text('warehouseApproxArea');
    const name = document.createElement('strong');
    name.textContent = text(location.nameKey);
    const note = document.createElement('p');
    note.textContent = text('warehouseApproxDisclaimer');
    const metrics = document.createElement('div');
    metrics.className = 'warehouse-selected__metrics';

    if (origin) {
      metrics.append(
        makeMetric(text('warehouseStraightDistance'), formatDistance(haversineMeters(origin, location))),
        makeMetric(
          route ? text('warehouseRoadRoute') : text('warehouseRouteEstimate'),
          route ? formatDistance(route.distance) : text('warehouseRoutePending')
        )
      );
      if (route) {
        metrics.append(makeMetric(text('warehouseDrivingTime'), formatDuration(route.duration)));
      }
    } else {
      const message = document.createElement('p');
      message.textContent = text('warehouseEnterOriginForRoute');
      selectedElement.append(badge, name, note, message);
      return;
    }

    selectedElement.append(badge, name, note, metrics);
    if (originPlace?.city) {
      const useDestinationButton = document.createElement('button');
      useDestinationButton.type = 'button';
      useDestinationButton.className = 'button button-light warehouse-order-destination';
      useDestinationButton.textContent = text('warehouseUseDestination');
      useDestinationButton.addEventListener('click', saveDestinationForOrder);
      const saveAddressButton = document.createElement('button');
      saveAddressButton.type = 'button';
      saveAddressButton.className = 'button button-outline warehouse-order-destination warehouse-save-address';
      saveAddressButton.textContent = text('warehouseSaveAddress');
      saveAddressButton.addEventListener('click', saveSelectedAddress);
      selectedElement.append(useDestinationButton, saveAddressButton);
    }
  }

  async function persistCustomerAddress(address) {
    try {
      await window.OrdersMapBridge.saveAddress(address);
      setStatus('warehouseAddressSaved', 'success');
    } catch (error) {
      console.error('Unable to save the selected destination to the customer account.', error);
      setStatus(error.status === 401 ? 'warehouseSignInToSave' : 'warehouseAddressSaveError', 'error');
    }
  }

  async function saveSelectedAddress() {
    if (!originPlace?.city) return;
    const address = {
      label: (originPlace.label || originPlace.city).slice(0, 80),
      city: String(originPlace.city).slice(0, 120),
      address: String(originPlace.address || '').slice(0, 240),
      postcode: String(originPlace.postcode || '').slice(0, 20),
      latitude: origin.lat,
      longitude: origin.lon
    };
    await persistCustomerAddress(address);
  }

  async function saveDestinationForOrder() {
    if (!originPlace?.city || !origin) return;
    try {
      await window.OrdersMapBridge.useAddress({
        label: (originPlace.label || locationInput.value.trim() || originPlace.city).slice(0, 80),
        city: String(originPlace.city).slice(0, 120),
        address: String(originPlace.address || '').slice(0, 240),
        postcode: String(originPlace.postcode || '').slice(0, 20),
        latitude: origin.lat,
        longitude: origin.lon
      });
    } catch (error) {
      console.error('Unable to use the mapped place for an inquiry.', error);
      setStatus(error.status === 401 ? 'warehouseSignInToSave' : 'warehouseDestinationSaveError', 'error');
    }
  }

  function renderDirectionsLink(location) {
    if (!origin || !location) {
      directionsLink.hidden = true;
      directionsLink.removeAttribute('href');
      return;
    }
    const route = `${origin.lat},${origin.lon};${location.lat},${location.lon}`;
    directionsLink.href = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(route)}`;
    directionsLink.hidden = false;
  }

  async function drawRoute(location) {
    if (!origin) {
      renderSelection(location);
      renderDirectionsLink(null);
      setStatus('warehouseEnterOriginForRoute');
      return;
    }

    requestId += 1;
    const currentRequest = requestId;
    routeController?.abort();
    const controller = new AbortController();
    routeController = controller;
    currentRoute = null;
    fitMap([origin, location]);
    setStatus('warehouseRouteLoading');
    renderSelection(location);
    renderDirectionsLink(location);
    let routeTimedOut = false;
    const routeTimeout = window.setTimeout(() => {
      routeTimedOut = true;
      controller.abort();
    }, 15000);

    const routeParams = new URLSearchParams({
      fromLat: String(origin.lat),
      fromLon: String(origin.lon),
      toLat: String(location.lat),
      toLon: String(location.lon)
    });
    try {
      const response = await fetch(`/api/orders/routes?${routeParams}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `Route service returned HTTP ${response.status}.`);
      if (payload.code !== 'Ok' || !payload.routes?.length) throw new Error('No driving route was returned.');
      if (currentRequest !== requestId) return;

      const route = payload.routes[0];
      routeLayer?.remove();
      routeLayer = document.createElementNS(svgNamespace, 'polyline');
      routeCoordinates = route.geometry.coordinates;
      redrawRoute();
      routeLayer.setAttribute('class', 'warehouse-route-line');
      routeLayer.setAttribute('aria-label', text('warehouseRoadRoute'));
      routeLayerElement.append(routeLayer);
      currentRoute = { locationId: location.id, distance: route.distance, duration: route.duration };
      fitMap([
        origin,
        location,
        ...route.geometry.coordinates.map(([longitude, latitude]) => ({ lat: latitude, lon: longitude }))
      ]);
      renderSelection(location, route);
      renderList();
      setStatus(approximateOrigin ? 'warehouseRouteReadyApproximate' : 'warehouseRouteReady', 'success', location.nameKey);
    } catch (error) {
      if ((error.name === 'AbortError' && !routeTimedOut) || currentRequest !== requestId) return;
      console.error('Unable to calculate the demo driving route.', error);
      renderSelection(location);
      setStatus('warehouseRouteError', 'error');
    } finally {
      window.clearTimeout(routeTimeout);
    }
  }

  function selectLocation(location) {
    selectedLocation = location;
    renderMarkers();
    renderList();
    drawRoute(location);
  }

  function selectNearest() {
    if (!origin) return;
    const nearest = rankedLocations()[0];
    selectedLocation = locations.find(location => location.id === nearest.id);
    renderMarkers();
    renderList();
    drawRoute(selectedLocation);
  }

  function setOrigin(point, statusKey, place = null) {
    const latitude = Number(point.lat);
    const longitude = Number(point.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      setStatus('warehouseGeocodeError', 'error');
      return;
    }
    origin = { lat: latitude, lon: longitude };
    originPlace = place;
    approximateOrigin = statusKey === 'warehouseLocalPlaceFound';
    geocodeController?.abort();
    requestId += 1;
    routeController?.abort();
    routeLayer?.remove();
    routeLayer = null;
    routeCoordinates = null;
    currentRoute = null;
    originMarkerElement?.remove();
    const mapPoint = toMapPoint(origin.lat, origin.lon);
    originMarkerElement = document.createElementNS(svgNamespace, 'g');
    originMarkerElement.classList.add('warehouse-user-marker');
    originMarkerElement.setAttribute('transform', `translate(${mapPoint.x} ${mapPoint.y})`);
    const dot = document.createElementNS(svgNamespace, 'circle');
    const title = document.createElementNS(svgNamespace, 'title');
    title.textContent = text('warehouseYourLocation');
    originMarkerElement.append(dot, title);
    markerLayer.append(originMarkerElement);
    setStatus(statusKey, 'success');
    selectNearest();
  }

  async function geocodeAddress(query) {
    const offlineResult = localPlace(query);
    if (offlineResult) return [offlineResult];
    const cacheKey = `${locale()}:${query.toLocaleLowerCase()}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);
    geocodeController = new AbortController();
    const controller = geocodeController;
    let geocodeTimedOut = false;
    const timeout = window.setTimeout(() => {
      geocodeTimedOut = true;
      controller.abort();
    }, 25000);
    try {
      const parameters = new URLSearchParams({ q: query, language: locale() });
      const response = await fetch(`/api/orders/places?${parameters}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `Place search returned HTTP ${response.status}.`);
      if (!Array.isArray(payload.places)) throw new Error('Place search returned an unexpected response.');
      const results = payload.places.filter(place => place
        && Number.isFinite(Number(place.lat)) && Math.abs(Number(place.lat)) <= 90
        && Number.isFinite(Number(place.lon)) && Math.abs(Number(place.lon)) <= 180)
        .map(place => ({
          ...place,
          lat: Number(place.lat),
          lon: Number(place.lon),
          city: String(place.city || query),
          label: String(place.label || query),
          address: String(place.address || ''),
          postcode: String(place.postcode || '')
        }));
      geocodeCache.set(cacheKey, results);
      if (geocodeCache.size > 30) geocodeCache.delete(geocodeCache.keys().next().value);
      return results;
    } catch (error) {
      if (error.name === 'AbortError' && !geocodeTimedOut) return undefined;
      if (error.name === 'AbortError') throw new Error('Place search request timed out.');
      throw error;
    } finally {
      window.clearTimeout(timeout);
      if (geocodeController === controller) geocodeController = null;
    }
  }

  function renderPlaceResults(results) {
    placeResultsElement.replaceChildren();
    placeResultsElement.hidden = results.length < 2;
    if (results.length < 2) return;
    const heading = document.createElement('p');
    heading.textContent = text('warehouseChooseSearchResult');
    const list = document.createElement('div');
    list.className = 'warehouse-place-results__list';
    results.forEach(place => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'warehouse-place-results__option';
      const title = document.createElement('strong');
      title.textContent = place.label;
      const subtitle = document.createElement('span');
      subtitle.textContent = `${place.city}${place.postcode ? ` · ${place.postcode}` : ''}`;
      button.append(title, subtitle);
      button.addEventListener('click', () => applyGeocodeResult(place));
      list.append(button);
    });
    placeResultsElement.append(heading, list);
  }

  function applyGeocodeResult(result) {
    placeResultsElement.replaceChildren();
    placeResultsElement.hidden = true;
    locationInput.value = result.label || result.city || locationInput.value;
    const statusKey = result.source === 'city'
      ? 'warehouseLocalPlaceFound'
      : result.source === 'coordinates' ? 'warehouseCoordinatesFound' : 'warehouseManualLocationFound';
    setOrigin(result, statusKey, result);
  }

  locationForm.addEventListener('submit', async event => {
    event.preventDefault();
    const query = locationInput.value.trim();
    if (!query) {
      setStatus('warehouseEnterLocation', 'error');
      locationInput.focus();
      return;
    }
    locationForm.querySelector('button[type="submit"]').disabled = true;
    placeResultsElement.replaceChildren();
    placeResultsElement.hidden = true;
    setStatus('warehouseGeocoding');
    try {
      const results = await geocodeAddress(query);
      if (results === undefined) return;
      if (!results.length) {
        setStatus('warehouseGeocodeNotFound', 'error');
        return;
      }
      renderPlaceResults(results);
      if (results.length === 1) applyGeocodeResult(results[0]);
      else setStatus('warehouseChooseSearchResult', 'success');
    } catch (error) {
      console.error('Unable to search the entered location.', error);
      setStatus('warehouseGeocodeError', 'error');
    } finally {
      locationForm.querySelector('button[type="submit"]').disabled = false;
    }
  });

  locateButton.addEventListener('click', () => {
    if (!navigator.geolocation) {
      setStatus('warehouseLocationUnsupported', 'error');
      return;
    }
    locateButton.disabled = true;
    setStatus('warehouseLocating');
    navigator.geolocation.getCurrentPosition(
      position => {
        locateButton.disabled = false;
        setOrigin({
          lat: position.coords.latitude,
          lon: position.coords.longitude
        }, 'warehouseCurrentLocationFound');
      },
      error => {
        locateButton.disabled = false;
        const key = error.code === 1
          ? 'warehouseLocationDenied'
          : error.code === 3 ? 'warehouseLocationTimeout' : 'warehouseLocationUnavailable';
        setStatus(key, 'error');
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    );
  });

  locations.forEach((location, index) => {
    markers.set(location.id, createWarehouseMarker(location, index));
  });
  fitMap(locations);
  renderList();
  attributionElement.textContent = text('warehouseMapAttribution');
  renderTiles();
  scheduleTileFallback();
  window.addEventListener('resize', renderMarkers, { passive: true });
  window.addEventListener('resize', scheduleTileRender, { passive: true });

  window.addEventListener('gd:language', () => {
    mapSvg.setAttribute('aria-label', text('warehouseMapLabel'));
    mapElement.querySelector('.warehouse-map__controls').setAttribute('aria-label', text('warehouseMapControls'));
    mapElement.querySelector('[data-map-zoom="in"]').setAttribute('aria-label', text('warehouseZoomIn'));
    mapElement.querySelector('[data-map-zoom="in"]').setAttribute('title', text('warehouseZoomIn'));
    mapElement.querySelector('[data-map-zoom="out"]').setAttribute('aria-label', text('warehouseZoomOut'));
    mapElement.querySelector('[data-map-zoom="out"]').setAttribute('title', text('warehouseZoomOut'));
    mapElement.querySelector('[data-map-zoom="fit"]').setAttribute('aria-label', text('warehouseResetView'));
    mapElement.querySelector('[data-map-zoom="fit"]').setAttribute('title', text('warehouseResetView'));
    attributionElement.textContent = text(mapMode === 'tiles' ? 'warehouseMapAttribution' : 'warehouseOfflineAttribution');
    setStatus(lastStatus.key, statusElement.dataset.state, ...lastStatus.params);
    renderMarkers();
    renderList();
    if (selectedLocation) {
      const route = currentRoute?.locationId === selectedLocation.id ? currentRoute : null;
      renderSelection(selectedLocation, route);
      renderDirectionsLink(selectedLocation);
    }
  });
})();
