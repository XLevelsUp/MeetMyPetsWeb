"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Browser-only (loaded with ssr: false). Shows where the business is, with a pin in its own colour.
export default function BusinessMap({ lat, lng, colour, label }: { lat: number; lng: number; colour: string; label: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    // Wheel zoom and touch dragging are off so the page keeps scrolling past the map.
    const map = L.map(host.current, { center: [lat, lng], zoom: 16, scrollWheelZoom: false, dragging: !L.Browser.mobile });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    const fill = /^#[0-9a-f]{6}$/i.test(colour) ? colour : "#4056f4";
    const icon = L.divIcon({
      className: "",
      iconSize: [40, 50],
      iconAnchor: [20, 50],
      html: `<svg width="40" height="50" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39s13-12.2 13-23A13 13 0 0 0 3 16c0 10.8 13 23 13 23Z" fill="${fill}" stroke="#fff" stroke-width="2"/><circle cx="16" cy="16" r="5" fill="#fff"/></svg>`,
    });
    L.marker([lat, lng], { icon, interactive: false, keyboard: false }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [lat, lng, colour]);

  return (
    <div className="absolute inset-0 isolate">
      <div ref={host} role="region" aria-label={label} className="size-full" />
    </div>
  );
}
