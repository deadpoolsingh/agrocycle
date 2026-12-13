import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerItem {
  id: string | number;
  lat: number;
  lng: number;
  color: string;
  fillColor: string;
  radius?: number;
  popupHtml: string;
}

interface LeafletMapProps {
  markers: MapMarkerItem[];
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
}

export function LeafletMap({
  markers,
  heightClass = 'h-[460px]',
  center = [29.75, 76.6],
  zoom = 7,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngTuple[] = [];

    for (const item of markers) {
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: item.radius ?? 9,
        color: item.color,
        weight: 2,
        fillColor: item.fillColor,
        fillOpacity: 0.85,
      });
      marker.bindPopup(item.popupHtml);
      marker.addTo(group);
      bounds.push([item.lat, item.lng]);
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 9);
    } else {
      map.setView(center, zoom);
    }
  }, [markers, center, zoom]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-emerald-900/15 bg-emerald-50 ${heightClass}`}
    />
  );
}
