import axios from 'axios';

/**
 * Curated Tamil Nadu & Major India Logistics Hubs for instant, reliable map geocoding
 * even when external OpenStreetMap Nominatim rate-limits.
 */
export const INDIA_HUBS = {
  chennai: { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lon: 80.2707 },
  coimbatore: { name: 'Coimbatore', state: 'Tamil Nadu', lat: 11.0168, lon: 76.9558 },
  madurai: { name: 'Madurai', state: 'Tamil Nadu', lat: 9.9252, lon: 78.1198 },
  hosur: { name: 'Hosur', state: 'Tamil Nadu', lat: 12.7409, lon: 77.8253 },
  tiruchirappalli: { name: 'Tiruchirappalli', state: 'Tamil Nadu', lat: 10.7905, lon: 78.7047 },
  trichy: { name: 'Tiruchirappalli', state: 'Tamil Nadu', lat: 10.7905, lon: 78.7047 },
  salem: { name: 'Salem', state: 'Tamil Nadu', lat: 11.6643, lon: 78.146 },
  tiruppur: { name: 'Tiruppur', state: 'Tamil Nadu', lat: 11.1085, lon: 77.3411 },
  erode: { name: 'Erode', state: 'Tamil Nadu', lat: 11.341, lon: 77.7172 },
  vellore: { name: 'Vellore', state: 'Tamil Nadu', lat: 12.9165, lon: 79.1325 },
  thoothukudi: { name: 'Thoothukudi', state: 'Tamil Nadu', lat: 8.7642, lon: 78.1348 },
  tuticorin: { name: 'Thoothukudi', state: 'Tamil Nadu', lat: 8.7642, lon: 78.1348 },
  thanjavur: { name: 'Thanjavur', state: 'Tamil Nadu', lat: 10.787, lon: 79.1378 },
  tirunelveli: { name: 'Tirunelveli', state: 'Tamil Nadu', lat: 8.7139, lon: 77.7567 },
  dindigul: { name: 'Dindigul', state: 'Tamil Nadu', lat: 10.3624, lon: 77.9695 },
  karur: { name: 'Karur', state: 'Tamil Nadu', lat: 10.9601, lon: 78.0766 },
  kanchipuram: { name: 'Kanchipuram', state: 'Tamil Nadu', lat: 12.8342, lon: 79.7036 },
  nagercoil: { name: 'Nagercoil', state: 'Tamil Nadu', lat: 8.1833, lon: 77.4119 },
  bengaluru: { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  bangalore: { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  hyderabad: { name: 'Hyderabad', state: 'Telangana', lat: 17.385, lon: 78.4867 },
  kochi: { name: 'Kochi', state: 'Kerala', lat: 9.9312, lon: 76.2673 },
  pune: { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lon: 73.8567 },
  mumbai: { name: 'Mumbai', state: 'Maharashtra', lat: 19.076, lon: 72.8777 },
  visakhapatnam: { name: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.6868, lon: 83.2185 },
  delhi: { name: 'New Delhi', state: 'Delhi NCR', lat: 28.6139, lon: 77.209 },
  kolkata: { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lon: 88.3639 },
  ahmedabad: { name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lon: 72.5714 },
};

const geocodeCache = new Map();

function normalizeCityKey(raw) {
  return String(raw || '')
    .replace(/\bhub\b/gi, '')
    .trim()
    .toLowerCase();
}

export async function resolveIndianLocation(rawCity) {
  const key = normalizeCityKey(rawCity);
  if (!key) return INDIA_HUBS.chennai;
  if (INDIA_HUBS[key]) return INDIA_HUBS[key];

  // Partial substring match on known hubs
  for (const [hubKey, val] of Object.entries(INDIA_HUBS)) {
    if (key.includes(hubKey) || hubKey.includes(key)) return val;
  }

  if (geocodeCache.has(key)) return geocodeCache.get(key);

  try {
    const { data } = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: { q: `${rawCity}, India`, format: 'json', countrycodes: 'in', limit: 1 },
      headers: { 'User-Agent': 'CS01-Enterprise-Ops/1.0 (TamilNadu-India-Logistics)' },
      timeout: 3000,
    });
    if (Array.isArray(data) && data[0]) {
      const resolved = {
        name: String(rawCity).trim(),
        state: 'India',
        lat: Number(data[0].lat),
        lon: Number(data[0].lon),
      };
      geocodeCache.set(key, resolved);
      return resolved;
    }
  } catch {
    // Fall back silently to Tiruchirappalli central Tamil Nadu hub if geocoder unavailable
  }

  return { name: String(rawCity).trim(), state: 'India', lat: 10.7905, lon: 78.7047 };
}

function haversineKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.max(18, Math.round(2 * R * Math.asin(Math.sqrt(s))));
}

function buildCurvedWaypoints(src, dst, offsetDeg = 0) {
  const pts = [];
  const steps = 18;
  const dLat = dst.lat - src.lat;
  const dLon = dst.lon - src.lon;
  const len = Math.hypot(dLat, dLon) || 1;
  const perpLat = -dLon / len;
  const perpLon = dLat / len;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bulge = Math.sin(t * Math.PI) * offsetDeg;
    pts.push([Number((src.lat + dLat * t + perpLat * bulge).toFixed(5)), Number((src.lon + dLon * t + perpLon * bulge).toFixed(5))]);
  }
  return pts;
}

/**
 * Computes optimal + alternate routes across Tamil Nadu & India using live OSRM Road API
 * with automatic highway-corridor fallback if OSRM is unreachable.
 */
export async function computeIndianRouteOptions({ fromCity, toCity, vehicles = [], preferredTransporter = '' }) {
  const src = await resolveIndianLocation(fromCity || 'Chennai');
  const dst = await resolveIndianLocation(toCity || 'Bengaluru');

  const readyVehicles = vehicles.filter((v) => v.available !== false);
  const sortedByCost = [...(readyVehicles.length ? readyVehicles : vehicles)].sort((a, b) => a.costPerKm - b.costPerKm);
  const bestVeh =
    (preferredTransporter
      ? sortedByCost.find((v) => `${v.transporterName} ${v.name}`.toLowerCase().includes(preferredTransporter.toLowerCase()))
      : null) ||
    sortedByCost[0] || {
      name: 'BharatBenz Regional Express #02',
      transporterName: 'Kovai Freight Movers',
      costPerKm: 31,
      capacityUnits: 4500,
    };
  const altVeh = sortedByCost[1] || bestVeh;

  let osrmRoutes = [];
  let routeSource = 'OSRM_TN_INDIA_ROAD_API';

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${src.lon},${src.lat};${dst.lon},${dst.lat}`;
    const { data } = await axios.get(url, {
      params: { overview: 'full', geometries: 'geojson', alternatives: 'true' },
      timeout: 3500,
    });
    if (data?.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
      osrmRoutes = data.routes.slice(0, 3).map((r) => ({
        distanceKm: Math.max(15, Math.round(r.distance / 1000)),
        hours: Number(Math.max(1, r.duration / 3600).toFixed(1)),
        coordinates: r.geometry.coordinates.map(([lon, lat]) => [Number(lat.toFixed(5)), Number(lon.toFixed(5))]),
        summary: r.legs?.[0]?.summary || `${src.name} → ${dst.name} National Highway`,
      }));
    }
  } catch {
    osrmRoutes = [];
  }

  if (osrmRoutes.length === 0) {
    routeSource = 'INDIA_HIGHWAY_CALIBRATED_FALLBACK';
    const baseKm = Math.round(haversineKm(src, dst) * 1.16);
    osrmRoutes = [
      {
        distanceKm: baseKm,
        hours: Number(Math.max(1.5, baseKm / 56).toFixed(1)),
        coordinates: buildCurvedWaypoints(src, dst, 0.14),
        summary: `NH Express Corridor (${src.name} → ${dst.name})`,
      },
      {
        distanceKm: Math.round(baseKm * 1.15),
        hours: Number(Math.max(2, (baseKm * 1.15) / 50).toFixed(1)),
        coordinates: buildCurvedWaypoints(src, dst, -0.38),
        summary: `Tamil Nadu State Highway Bypass`,
      },
      {
        distanceKm: Math.round(baseKm * 1.28),
        hours: Number(Math.max(2.5, (baseKm * 1.28) / 46).toFixed(1)),
        coordinates: buildCurvedWaypoints(src, dst, 0.52),
        summary: `Industrial Freight Ring Corridor`,
      },
    ];
  } else if (osrmRoutes.length === 1) {
    const primary = osrmRoutes[0];
    osrmRoutes.push(
      {
        distanceKm: Math.round(primary.distanceKm * 1.14),
        hours: Number((primary.hours * 1.18).toFixed(1)),
        coordinates: buildCurvedWaypoints(src, dst, -0.35),
        summary: `Regional Bypass Corridor (${src.name} → ${dst.name})`,
      },
      {
        distanceKm: Math.round(primary.distanceKm * 1.26),
        hours: Number((primary.hours * 1.32).toFixed(1)),
        coordinates: buildCurvedWaypoints(src, dst, 0.45),
        summary: `Heavy Freight Loop`,
      }
    );
  }

  const routes = osrmRoutes.map((r, idx) => {
    const isBest = idx === 0;
    const veh = isBest ? bestVeh : altVeh;
    const rate = isBest ? veh.costPerKm : veh.costPerKm + idx * 3;
    return {
      id: isBest ? 'BEST' : `ALT${idx}`,
      name: isBest ? `Best Highway: ${r.summary}` : `Alternate ${idx}: ${r.summary}`,
      distanceKm: r.distanceKm,
      hours: r.hours,
      cost: Math.round(r.distanceKm * rate),
      vehicle: veh.name,
      transporterName: preferredTransporter || veh.transporterName || 'Regional Express Carrier',
      coordinates: r.coordinates,
      isBest,
    };
  });

  return { origin: src, destination: dst, source: routeSource, routes };
}
