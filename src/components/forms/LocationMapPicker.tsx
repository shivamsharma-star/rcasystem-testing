'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Crosshair, MapPin, Search } from 'lucide-react';

interface LocationResult {
  address: string;
  pincode?: string;
  city?: string;
  state?: string;
  lat: number;
  lng: number;
}

interface LeafletLikeMap {
  setView: (center: [number, number], zoom: number) => LeafletLikeMap;
  on: (event: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
}

interface LeafletLikeMarker {
  setLatLng: (coords: [number, number]) => void;
  getLatLng: () => { lat: number; lng: number };
  on: (event: string, cb: () => void) => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement) => LeafletLikeMap;
  tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: LeafletLikeMap) => void };
  marker: (coords: [number, number], opts?: Record<string, unknown>) => LeafletLikeMarker & { addTo: (m: LeafletLikeMap) => LeafletLikeMarker };
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

function loadLeafletAssets(): Promise<LeafletGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.L) return Promise.resolve(window.L);

  return new Promise((resolve, reject) => {
    if (!document.getElementById('rca-leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'rca-leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existing = document.getElementById('rca-leaflet-js') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () =>
        window.L ? resolve(window.L) : reject(new Error('Map failed to load'))
      );
      return;
    }

    const script = document.createElement('script');
    script.id = 'rca-leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () =>
      window.L ? resolve(window.L) : reject(new Error('Map failed to initialize'));
    script.onerror = () => reject(new Error('Could not load interactive map script'));
    document.body.appendChild(script);
  });
}

export function LocationMapPicker({
  onSelectLocation,
  countryCode,
  hasExistingAddress = false,
}: {
  onSelectLocation: (loc: LocationResult) => void;
  countryCode?: string;
  hasExistingAddress?: boolean;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletLikeMap | null>(null);
  const markerRef = useRef<LeafletLikeMarker | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const [resolved, setResolved] = useState<LocationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [status, setStatus] = useState<string>('Click anywhere on the map or drag the pin to select your delivery location.');

  const reverseGeocodeAndApply = async (lat: number, lng: number, panMap = false) => {
    setBusy(true);
    setCoords({ lat, lng });
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    if (panMap && mapInstanceRef.current) mapInstanceRef.current.setView([lat, lng], 15);
    setStatus('Finding address for pinned location...');

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      if (!res.ok) throw new Error('Reverse lookup failed');
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          postcode?: string;
          city?: string;
          town?: string;
          village?: string;
          suburb?: string;
          state_district?: string;
          state?: string;
        };
      };
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.state_district || '';
      const loc: LocationResult = {
        address: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        pincode: addr.postcode || '',
        city,
        state: addr.state || '',
        lat,
        lng,
      };
      setResolved(loc);
      setStatus('Review the suggested address below — click Apply to use it.');
    } catch {
      const fallbackLoc: LocationResult = {
        address: `Pinned location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
      setResolved(fallbackLoc);
      setStatus('Map pin ready — click Apply only if you want to fill your address field.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadLeafletAssets()
      .then((L) => {
        if (cancelled || !mapContainerRef.current || mapInstanceRef.current) return;
        const map = L.map(mapContainerRef.current).setView([coords.lat, coords.lng], 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap',
          maxZoom: 19,
        }).addTo(map);

        const marker = L.marker([coords.lat, coords.lng], { draggable: true }).addTo(map);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          reverseGeocodeAndApply(pos.lat, pos.lng, false);
        });

        map.on('click', (e) => {
          reverseGeocodeAndApply(e.latlng.lat, e.latlng.lng, false);
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        setMapReady(true);
      })
      .catch(() => {
        setStatus('Interactive map could not load; use GPS or search below, or type your address manually.');
      });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchPlace = async () => {
    if (!query.trim()) return;
    setBusy(true);
    setStatus('Searching location...');
    try {
      const cc = countryCode && countryCode !== 'OTHER' ? `&countrycodes=${encodeURIComponent(countryCode.toLowerCase())}` : '';
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json${cc}&limit=1&addressdetails=1&q=${encodeURIComponent(
          query.trim()
        )}`
      );
      if (!res.ok) throw new Error('Search failed');
      const items = (await res.json()) as {
        lat: string;
        lon: string;
        display_name: string;
        address?: {
          postcode?: string;
          city?: string;
          town?: string;
          state?: string;
        };
      }[];
      if (!items.length) {
        setStatus('No matching location found in India. Try adding city or pincode.');
        return;
      }
      const first = items[0];
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      const addr = first.address || {};
      const loc: LocationResult = {
        address: first.display_name,
        pincode: addr.postcode || '',
        city: addr.city || addr.town || '',
        state: addr.state || '',
        lat,
        lng,
      };
      setCoords({ lat, lng });
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      if (mapInstanceRef.current) mapInstanceRef.current.setView([lat, lng], 15);
      setResolved(loc);
      setStatus('Location found. Click Apply below if you want to use it in your address fields.');
    } catch {
      setStatus('Location search unavailable—please click on the map or enter address manually.');
    } finally {
      setBusy(false);
    }
  };

  const useMyGps = () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported by this browser.');
      return;
    }
    setBusy(true);
    setStatus('Detecting your current GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        reverseGeocodeAndApply(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        setBusy(false);
        setStatus('Location permission denied. Click directly on the map or search your area.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-ui uppercase tracking-[0.14em] text-[var(--rca-gold-text)] inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          Interactive Delivery Map (Click Anywhere to Pin)
        </span>
        <button
          type="button"
          onClick={useMyGps}
          disabled={busy}
          className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-white px-3 py-1.5 font-ui uppercase text-[10px] tracking-[0.12em] hover:border-[var(--rca-ink)]"
        >
          <Crosshair className="h-3 w-3" />
          <span>Use Current GPS</span>
        </button>
      </div>

      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              searchPlace();
            }
          }}
          placeholder="Search street, landmark, area, or pincode..."
          className="flex-1 border border-[var(--rca-border-strong)] bg-white px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={searchPlace}
          disabled={busy}
          className="rca-btn-primary px-3.5 py-2 text-[10px]"
        >
          <Search className="h-3 w-3" />
          <span>Find</span>
        </button>
      </div>

      {/* Interactive Clickable Leaflet Map */}
      <div className="relative h-64 w-full overflow-hidden border border-[var(--rca-border)] bg-[var(--rca-surface-muted)]">
        <div ref={mapContainerRef} className="h-full w-full z-10" />
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center text-[11px] text-[var(--rca-ink-muted)]">
            Loading interactive map...
          </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--rca-ink-secondary)]">{status}</p>

      {resolved && (
        <div className="border border-[var(--rca-gold)] bg-white p-3 space-y-2.5 text-[11px]">
          <div className="flex items-start gap-2 text-[var(--rca-ink)]">
            <Check className="h-4 w-4 shrink-0 text-[var(--rca-success)] mt-0.5" />
            <span>
              <strong>Suggested:</strong> {resolved.address}
              {hasExistingAddress && (
                <span className="block text-[var(--rca-danger)] mt-0.5">
                  Applying this will replace your manually typed address.
                </span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectRef.current(resolved);
                setStatus('Suggested address applied.');
                setResolved(null);
              }}
              className="rca-btn-primary px-3.5 py-1.5 text-[10px]"
            >
              {hasExistingAddress ? 'Replace typed address' : 'Apply this address'}
            </button>
            <button
              type="button"
              onClick={() => {
                setResolved(null);
                setStatus('Kept your manually entered address.');
              }}
              className="rca-btn-secondary px-3.5 py-1.5 text-[10px]"
            >
              Keep my address
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
