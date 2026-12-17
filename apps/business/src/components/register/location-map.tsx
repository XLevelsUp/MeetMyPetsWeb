"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";

export type MapPoint = { lat: number; lng: number };

const INDIA: L.LatLngExpression = [22.5, 79];
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// A drawn pin (HTML, not Leaflet's default image icons, which bundlers break), tip at the exact point.
const PIN = L.divIcon({
  className: "",
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  html: '<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39s13-12.2 13-23A13 13 0 0 0 3 16c0 10.8 13 23 13 23Z" fill="#4056f4" stroke="#fff" stroke-width="2"/><circle cx="16" cy="16" r="5" fill="#fff"/></svg>',
});

// Browser-only (loaded with ssr: false). Click the map or drag the pin to place the business exactly.
export default function LocationMap({ point, onPick }: { point: MapPoint | null; onPick: (point: MapPoint) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!host.current || map.current) return;
    const m = L.map(host.current, { center: INDIA, zoom: 4 });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    m.on("click", (event: L.LeafletMouseEvent) => pick.current({ lat: event.latlng.lat, lng: event.latlng.lng }));
    map.current = m;
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const at: L.LatLngExpression = [point.lat, point.lng];
    if (!marker.current) {
      const pin = L.marker(at, { icon: PIN, draggable: true, keyboard: false });
      pin.on("dragend", () => {
        const where = pin.getLatLng();
        pick.current({ lat: where.lat, lng: where.lng });
      });
      marker.current = pin.addTo(m);
    } else {
      marker.current.setLatLng(at);
    }
    // Zoom in to street level the first time; after that only follow the pin without jumping the zoom.
    m.setView(at, Math.max(m.getZoom(), 17));
  }, [point]);

  return (
    <div
      ref={host}
      role="application"
      aria-label="Map: click or drag the pin to your business's exact spot"
      className="isolate h-72 w-full cursor-crosshair overflow-hidden rounded-control border md:h-80"
    />
  );
}
