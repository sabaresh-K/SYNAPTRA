import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, Pause, Play, RefreshCw, Route, Truck } from 'lucide-react';
import { apiFetch, formatINR } from '../api.js';
import { INDIA_CITY_SUGGESTIONS } from './QuickCreateBar.jsx';

export default function RouteMapPanel({ orders = [], vehicles = [] }) {
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.orderId || '');
  const [originCity, setOriginCity] = useState('Chennai');
  const [destCity, setDestCity] = useState(orders[0]?.deliveryLocation || 'Bengaluru');
  const [transporterFilter, setTransporterFilter] = useState('');
  const [routeData, setRouteData] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState('BEST');
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [progressPct, setProgressPct] = useState(0);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);
  const truckMarkerRef = useRef(null);

  const transporterOptions = [...new Set(vehicles.map((v) => v.transporterName).filter(Boolean))];

  // Sync destination when user selects a different order
  function handleOrderChange(orderId) {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o.orderId === orderId);
    if (ord?.deliveryLocation) setDestCity(ord.deliveryLocation);
    if (ord?.transporterName) setTransporterFilter(ord.transporterName);
  }

  // Fetch Tamil Nadu / India Map Route Optimization from backend API (OSRM + India hubs)
  useEffect(() => {
    let active = true;
    async function loadRoutes() {
      if (!originCity.trim() || !destCity.trim()) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          from: originCity.trim(),
          to: destCity.trim(),
          ...(transporterFilter.trim() ? { transporter: transporterFilter.trim() } : {}),
        });
        const data = await apiFetch(`/routes/optimize?${params.toString()}`);
        if (active) {
          setRouteData(data);
          setSelectedRouteId('BEST');
          setProgressPct(0);
        }
      } catch (err) {
        console.error('Route optimization fetch failed:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    const timer = setTimeout(loadRoutes, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [originCity, destCity, transporterFilter, vehicles.length]);

  // Initialize Leaflet Map focused on Tamil Nadu / South India
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [11.5, 78.6],
      zoom: 6,
      zoomControl: true,
      attributionControl: true,
    });

    // Clear English/India street & highway map tiles (OpenStreetMap with Esri World Street fallback)
    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    let fallbackLoaded = false;
    osmLayer.on('tileerror', () => {
      if (fallbackLoaded || !mapRef.current) return;
      fallbackLoaded = true;
      map.removeLayer(osmLayer);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Tamil Nadu & India Maps',
        maxZoom: 18,
      }).addTo(map);
    });

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      truckMarkerRef.current = null;
    };
  }, []);

  const routes = routeData?.routes || [];
  const activeRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];
  const bestRoute = routes[0];

  // Draw Routes & Markers onto Leaflet Map
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer || !routeData || !routes.length) return;

    layer.clearLayers();
    const boundsPoints = [];

    // Draw alternates first so active/best route draws on top
    routes
      .filter((r) => r.id !== activeRoute?.id)
      .forEach((r) => {
        if (r.coordinates?.length) {
          L.polyline(r.coordinates, {
            color: '#a66bff',
            weight: 4,
            opacity: 0.78,
            dashArray: '8 8',
          })
            .bindPopup(`<strong>${r.name}</strong><br/>${r.distanceKm} km · ~${r.hours} hrs · ${formatINR(r.cost)}`)
            .addTo(layer);
          r.coordinates.forEach((pt) => boundsPoints.push(pt));
        }
      });

    // Draw selected/best highway corridor (Charcoal casing + Lemon centerline)
    if (activeRoute?.coordinates?.length) {
      L.polyline(activeRoute.coordinates, {
        color: '#171717',
        weight: 8,
        opacity: 0.95,
      }).addTo(layer);

      L.polyline(activeRoute.coordinates, {
        color: '#fff21a',
        weight: 4,
        opacity: 1,
      })
        .bindPopup(
          `<strong>${activeRoute.name}</strong><br/>${activeRoute.distanceKm} km · ~${activeRoute.hours} hrs · ${formatINR(activeRoute.cost)}<br/>Transporter: ${activeRoute.transporterName}`
        )
        .addTo(layer);

      activeRoute.coordinates.forEach((pt) => boundsPoints.push(pt));
    }

    const { origin, destination } = routeData;
    if (origin) {
      const originIcon = L.divIcon({
        className: 'cs01-map-pin',
        html: `<div style="background:#a66bff;color:#fff;border:2px solid #171717;border-radius:999px;padding:2px 8px;font:700 11px 'JetBrains Mono',monospace;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.25);">START: ${origin.name}</div>`,
        iconSize: [120, 24],
        iconAnchor: [40, 12],
      });
      L.marker([origin.lat, origin.lon], { icon: originIcon }).addTo(layer);
      boundsPoints.push([origin.lat, origin.lon]);
    }

    if (destination) {
      const destIcon = L.divIcon({
        className: 'cs01-map-pin',
        html: `<div style="background:#fff21a;color:#171717;border:2px solid #171717;border-radius:999px;padding:2px 8px;font:800 11px 'JetBrains Mono',monospace;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);">DEST: ${destination.name}</div>`,
        iconSize: [120, 24],
        iconAnchor: [40, 12],
      });
      L.marker([destination.lat, destination.lon], { icon: destIcon }).addTo(layer);
      boundsPoints.push([destination.lat, destination.lon]);
    }

    if (activeRoute?.coordinates?.length) {
      const startPt = activeRoute.coordinates[0];
      const truckIcon = L.divIcon({
        className: 'cs01-truck-pin',
        html: `<div style="width:28px;height:28px;border-radius:999px;background:#171717;border:2.5px solid #fff21a;display:flex;align-items:center;justify-content:center;color:#fff21a;font:800 11px monospace;box-shadow:0 4px 12px rgba(0,0,0,0.4);">TRK</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      truckMarkerRef.current = L.marker(startPt, { icon: truckIcon, zIndexOffset: 1000 }).addTo(layer);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [38, 38], maxZoom: 9 });
    }
  }, [routeData, activeRoute?.id]);

  // Animate moving truck marker along the Tamil Nadu / India road polyline
  useEffect(() => {
    const coords = activeRoute?.coordinates;
    if (!coords || coords.length < 2 || !playing) return;

    let step = 0;
    const totalSteps = 180;
    const interval = setInterval(() => {
      step = (step + 1) % totalSteps;
      const t = step / (totalSteps - 1);
      const exactIdx = t * (coords.length - 1);
      const idx = Math.floor(exactIdx);
      const frac = exactIdx - idx;
      const p1 = coords[idx];
      const p2 = coords[Math.min(coords.length - 1, idx + 1)];
      const lat = p1[0] + (p2[0] - p1[0]) * frac;
      const lon = p1[1] + (p2[1] - p1[1]) * frac;
      truckMarkerRef.current?.setLatLng([lat, lon]);
      if (step % 3 === 0) setProgressPct(Math.round(t * 100));
    }, 55);

    return () => clearInterval(interval);
  }, [activeRoute, playing]);

  return (
    <section className="panel" aria-labelledby="route-map-title">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.85rem' }}>
        <div>
          <h2 id="route-map-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Route size={18} color="#a66bff" /> TAMIL NADU & INDIA LIVE ROUTE OPTIMIZER MAP
          </h2>
          <div style={{ fontSize: '0.78rem', color: 'var(--fg-muted)' }}>
            Interactive India/Tamil Nadu road map powered by OpenStreetMap + OSRM Highway API. Compare best vs alternate paths and assign any transporter manually.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="badge badge-info" style={{ fontSize: '0.62rem' }}>
            {loading ? <RefreshCw size={11} /> : null} {routeData?.source === 'OSRM_TN_INDIA_ROAD_API' ? 'OSRM LIVE ROADS' : 'INDIA HIGHWAY CORRIDOR'}
          </span>
          <button type="button" className="btn btn-lemon" style={{ minHeight: 34, padding: '0 0.75rem', fontSize: '0.75rem' }} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={13} /> : <Play size={13} />}
            {playing ? 'Pause' : 'Drive'}
          </button>
        </div>
      </div>

      {/* Manual Route & Transporter Controls */}
      <div
        className="panel-alt"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.6rem',
          marginBottom: '0.9rem',
          padding: '0.7rem 0.85rem',
        }}
      >
        <div className="field">
          <label htmlFor="rm-order">Order Target</label>
          <select id="rm-order" value={selectedOrderId} onChange={(e) => handleOrderChange(e.target.value)}>
            {orders.map((o) => (
              <option key={o.orderId} value={o.orderId}>
                {o.orderId} ({o.deliveryLocation || 'Bengaluru'})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rm-from">Origin Hub (Manual TN / India)</label>
          <input id="rm-from" list="rm-india-cities" value={originCity} onChange={(e) => setOriginCity(e.target.value)} placeholder="e.g., Chennai" />
        </div>
        <div className="field">
          <label htmlFor="rm-to">Destination City (Manual TN / India)</label>
          <input id="rm-to" list="rm-india-cities" value={destCity} onChange={(e) => setDestCity(e.target.value)} placeholder="e.g., Madurai" />
        </div>
        <div className="field">
          <label htmlFor="rm-trans">Transporter (Manual)</label>
          <input id="rm-trans" list="rm-transporters-list" value={transporterFilter} onChange={(e) => setTransporterFilter(e.target.value)} placeholder="Any transporter / fleet" />
          <datalist id="rm-transporters-list">
            {transporterOptions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <datalist id="rm-india-cities">
          {INDIA_CITY_SUGGESTIONS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>

      <div className="route-map-grid">
        {/* Live Interactive Tamil Nadu & India Leaflet Map */}
        <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '2px solid #171717', boxShadow: '0 10px 26px rgba(23,23,23,0.14)' }}>
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 500,
              display: 'flex',
              gap: 6,
              pointerEvents: 'none',
            }}
          >
            {bestRoute && (
              <span className="badge badge-low" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }}>
                <Navigation size={11} /> {bestRoute.distanceKm} km · ~{bestRoute.hours}h ETA
              </span>
            )}
            <span className="badge" style={{ background: '#171717', color: '#fff21a', borderColor: '#a66bff' }}>
              EN ROUTE · {progressPct}%
            </span>
          </div>

          <div ref={mapContainerRef} style={{ width: '100%', height: 320 }} aria-label="Tamil Nadu and India Interactive Route Map" />
        </div>

        {/* Ranked Route Comparison Cards (Click to Highlight on Map) */}
        <div style={{ display: 'grid', gap: '0.55rem' }}>
          {routes.map((r) => {
            const selected = r.id === activeRoute?.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRouteId(r.id)}
                className="panel-flat"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: selected ? 'rgba(255, 242, 26, 0.28)' : '#faf8fe',
                  border: selected ? '2px solid #171717' : '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {r.isBest ? <Navigation size={13} /> : <MapPin size={13} color="#a66bff" />}
                    {r.name}
                  </span>
                  <span className={`badge ${r.isBest ? 'badge-low' : 'badge-info'}`} style={{ fontSize: '0.62rem' }}>
                    {r.isBest ? 'BEST ROUTE' : 'ALTERNATE'}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--fg-secondary)', marginTop: 4 }}>
                  {r.distanceKm} km · ~{r.hours} hrs · {formatINR(r.cost)}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--fg-muted)', marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Truck size={11} /> {r.transporterName} ({r.vehicle})
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
