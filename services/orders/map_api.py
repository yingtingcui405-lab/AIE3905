from __future__ import annotations

import json
import math
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


PLACE_CACHE: dict[tuple[str, str], tuple[float, list[dict[str, Any]]]] = {}
ROUTE_CACHE: dict[tuple[float, float, float, float], tuple[float, dict[str, Any]]] = {}
PLACE_CACHE_LOCK = threading.Lock()
ROUTE_CACHE_LOCK = threading.Lock()
NOMINATIM_LOCK = threading.Lock()
NOMINATIM_LAST_REQUEST = 0.0


class MapProviderError(RuntimeError):
    pass


def _provider_json(url: str, language: str) -> object:
    language_header = {"zh": "zh-CN", "en": "en", "ru": "ru"}[language]
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "Accept-Language": language_header,
            "User-Agent": "GDSTARCoursePrototype/1.0 (local public-map lookup)",
        },
    )
    with urllib.request.urlopen(request, timeout=8) as response:
        return json.loads(response.read(2_000_000).decode("utf-8"))


def _photon_places(features: object, query: str) -> list[dict[str, Any]]:
    if not isinstance(features, list):
        raise ValueError("Photon returned an unexpected response.")
    candidates = []
    seen: set[tuple[float, float]] = set()
    city_types = {"city", "town", "village", "municipality"}
    compact_query = re.sub(r"[^\w]", "", query.casefold())
    query_tokens = re.findall(r"\w+", query.casefold(), flags=re.UNICODE)
    for feature in features:
        if not isinstance(feature, dict):
            continue
        geometry = feature.get("geometry")
        properties = feature.get("properties") or {}
        if not isinstance(properties, dict):
            properties = {}
        coordinates = geometry.get("coordinates") if isinstance(geometry, dict) else None
        if not isinstance(coordinates, list) or len(coordinates) < 2:
            continue
        try:
            lon, lat = float(coordinates[0]), float(coordinates[1])
        except (TypeError, ValueError):
            continue
        if not math.isfinite(lat) or not math.isfinite(lon) or abs(lat) > 90 or abs(lon) > 180:
            continue
        key = (round(lat, 5), round(lon, 5))
        if key in seen:
            continue
        locality = (
            properties.get("city")
            or properties.get("town")
            or properties.get("village")
            or properties.get("municipality")
            or properties.get("name")
            or query
        )
        street = " ".join(
            value
            for value in (str(properties.get(part) or "").strip() for part in ("housenumber", "street"))
            if value
        )
        label_parts = (
            street,
            str(locality).strip(),
            str(properties.get("state") or "").strip(),
            str(properties.get("country") or "").strip(),
        )
        label = ", ".join(dict.fromkeys(value for value in label_parts if value)) or query
        place_type = str(properties.get("type") or properties.get("osm_value") or "").lower()
        source = "city" if place_type in city_types else "address"
        searchable = "".join(
            re.sub(r"[^\w]", "", str(value).casefold())
            for value in properties.values()
            if isinstance(value, (str, int, float))
        )
        matching_tokens = sum(
            1 for token in query_tokens if re.sub(r"[^\w]", "", token) in searchable
        )
        relevance = 2 if compact_query and compact_query in searchable else (
            matching_tokens / len(query_tokens) if query_tokens else 0
        )
        if relevance < 0.5:
            continue
        seen.add(key)
        place = {
            "lat": lat,
            "lon": lon,
            "source": source,
            "label": str(label),
            "city": str(locality),
            "address": street or (str(label) if source == "address" else ""),
            "postcode": str(properties.get("postcode") or ""),
        }
        try:
            rank = float(properties.get("rank") or 0)
        except (TypeError, ValueError):
            rank = 0
        candidates.append((relevance, int(source == "city"), rank, place))
    candidates.sort(key=lambda candidate: candidate[:3], reverse=True)
    return [candidate[3] for candidate in candidates[:5]]


def _nominatim_places(results: object, query: str) -> list[dict[str, Any]]:
    if not isinstance(results, list):
        raise ValueError("Nominatim returned an unexpected response.")
    places = []
    seen: set[tuple[float, float]] = set()
    for result in results:
        if not isinstance(result, dict):
            continue
        try:
            lat, lon = float(result.get("lat")), float(result.get("lon"))
        except (TypeError, ValueError):
            continue
        if not math.isfinite(lat) or not math.isfinite(lon) or abs(lat) > 90 or abs(lon) > 180:
            continue
        key = (round(lat, 5), round(lon, 5))
        if key in seen:
            continue
        seen.add(key)
        address_data = result.get("address") or {}
        if not isinstance(address_data, dict):
            address_data = {}
        city = (
            address_data.get("city")
            or address_data.get("town")
            or address_data.get("village")
            or address_data.get("municipality")
            or address_data.get("county")
            or address_data.get("state")
            or query
        )
        street = " ".join(
            value
            for value in (str(address_data.get(part) or "").strip() for part in ("house_number", "road"))
            if value
        )
        label = str(result.get("display_name") or query)
        source = "address" if street else "city"
        places.append({
            "lat": lat,
            "lon": lon,
            "source": source,
            "label": label,
            "city": str(city),
            "address": street or (label if source == "address" else ""),
            "postcode": str(address_data.get("postcode") or ""),
        })
    return places[:5]


def search_places(term: object, language: object) -> list[dict[str, Any]]:
    if not isinstance(term, str):
        raise ValueError("Place query is required.")
    term = " ".join(term.split())
    if not 1 <= len(term) <= 180:
        raise ValueError("Place query must contain 1-180 characters.")
    if language not in {"zh", "en", "ru"}:
        raise ValueError("Unsupported search language.")
    language = str(language)
    cache_key = (language, term.casefold())
    with PLACE_CACHE_LOCK:
        cached = PLACE_CACHE.get(cache_key)
        if cached and cached[0] > time.time():
            return cached[1]

    errors = []
    places: list[dict[str, Any]] = []
    parameters = urllib.parse.urlencode({"q": term, "limit": "8"})
    try:
        photon = _provider_json(f"https://photon.komoot.io/api/?{parameters}", language)
        features = photon.get("features") if isinstance(photon, dict) else None
        places = _photon_places(features, term)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        errors.append(f"Photon: {error}")

    if not places:
        nominatim_language = {"zh": "zh-CN", "en": "en", "ru": "ru"}[language]
        parameters = urllib.parse.urlencode({
            "q": term,
            "format": "jsonv2",
            "limit": "5",
            "addressdetails": "1",
            "accept-language": nominatim_language,
        })
        global NOMINATIM_LAST_REQUEST
        try:
            with NOMINATIM_LOCK:
                delay = max(0.0, 1.1 - (time.monotonic() - NOMINATIM_LAST_REQUEST))
                if delay:
                    time.sleep(delay)
                NOMINATIM_LAST_REQUEST = time.monotonic()
                results = _provider_json(
                    f"https://nominatim.openstreetmap.org/search?{parameters}",
                    language,
                )
            places = _nominatim_places(results, term)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
            errors.append(f"Nominatim: {error}")

    if not places and errors:
        raise MapProviderError("Online place search is temporarily unavailable.")
    with PLACE_CACHE_LOCK:
        PLACE_CACHE[cache_key] = (time.time() + 21_600, places)
        if len(PLACE_CACHE) > 256:
            PLACE_CACHE.pop(next(iter(PLACE_CACHE)))
    return places


def driving_route(values: dict[str, object]) -> dict[str, Any]:
    try:
        coordinates = tuple(
            float(values.get(key, ""))
            for key in ("fromLat", "fromLon", "toLat", "toLon")
        )
    except (TypeError, ValueError) as error:
        raise ValueError("Route coordinates must be numbers.") from error
    from_lat, from_lon, to_lat, to_lon = coordinates
    if not all(math.isfinite(value) for value in coordinates) or any(
        abs(lat) > 90 or abs(lon) > 180
        for lat, lon in ((from_lat, from_lon), (to_lat, to_lon))
    ):
        raise ValueError("Route coordinates are outside valid ranges.")
    key = tuple(round(value, 6) for value in coordinates)
    with ROUTE_CACHE_LOCK:
        cached = ROUTE_CACHE.get(key)
        if cached and cached[0] > time.time():
            return cached[1]
    route_path = urllib.parse.quote(
        f"{from_lon},{from_lat};{to_lon},{to_lat}",
        safe=",;.-",
    )
    url = (
        f"https://router.project-osrm.org/route/v1/driving/{route_path}"
        "?overview=full&geometries=geojson&steps=false"
    )
    try:
        payload = _provider_json(url, "en")
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        raise MapProviderError("Online route service is temporarily unavailable.") from error
    if not isinstance(payload, dict):
        raise MapProviderError("Online route service returned an unexpected response.")
    if payload.get("code") == "Ok":
        with ROUTE_CACHE_LOCK:
            ROUTE_CACHE[key] = (time.time() + 1800, payload)
            if len(ROUTE_CACHE) > 128:
                ROUTE_CACHE.pop(next(iter(ROUTE_CACHE)))
    return payload
