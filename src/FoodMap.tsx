import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { LocateFixed, Minus, Plus } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { Point } from "./model";

type MapVenue = Point & { id: string; name: string; distance: number };
type Props = {
  point: Point;
  radius: number;
  items: MapVenue[];
  personalPins: MapVenue[];
  live: boolean;
  onSelect: (id: string) => void;
};
export default function FoodMap({
  point,
  radius,
  items,
  personalPins,
  live,
  onSelect,
}: Props) {
  const element = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    layers = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!element.current) return;
    const instance = L.map(element.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: true,
      zoomSnap: 0.25,
    });
    instance.attributionControl.setPrefix(false);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      },
    ).addTo(instance);
    let loaded = 0;
    tiles.on("loading", () => {
      loaded = 0;
    });
    tiles.on("tileload", () => {
      loaded++;
      setFailed(false);
    });
    tiles.on("tileerror", () => {
      if (!loaded) setFailed(true);
    });
    layers.current = L.layerGroup().addTo(instance);
    map.current = instance;
    const resize = new ResizeObserver(() => instance.invalidateSize());
    resize.observe(element.current);
    return () => {
      resize.disconnect();
      instance.remove();
      map.current = null;
      layers.current = null;
    };
  }, []);
  const frame = () => {
    const m = map.current;
    if (!m) return;
    const bounds = L.latLng(point.lat, point.lng).toBounds(radius * 2);
    m.fitBounds(bounds, { padding: [12, 12], maxZoom: 17, animate: false });
  };
  useEffect(() => {
    frame();
  }, [point.lat, point.lng, radius]);
  useEffect(() => {
    const group = layers.current;
    if (!group) return;
    group.clearLayers();
    L.circle([point.lat, point.lng], {
      radius,
      color: "#4578a1",
      weight: 1.5,
      opacity: 0.7,
      dashArray: "5 6",
      fillColor: "#4986a0",
      fillOpacity: 0.095,
      interactive: false,
    }).addTo(group);
    [...items, ...personalPins].forEach((r, i) => {
      if (r.distance > radius) return;
      const personal = i >= items.length;
      const badge = personal ? "♥" : String(i + 1);
      const icon = L.divIcon({
        className: "food-marker-shell",
        html:
          '<span class="food-marker' +
          (personal ? " personal-marker" : "") +
          '">' +
          badge +
          "</span>",
        iconSize: [30, 35],
        iconAnchor: [15, 33],
      });
      const marker = L.marker([r.lat, r.lng], {
        icon,
        title: r.name,
        alt: r.name,
        zIndexOffset: 100 - Math.min(i, 99),
      }).addTo(group);
      marker
        .getElement()
        ?.setAttribute(
          "aria-label",
          (personal ? "我的收藏" : badge) + " · " + r.name,
        );
      const label = document.createElement("span");
      label.textContent = r.name;
      marker.bindTooltip(label, { direction: "top", offset: [0, -29] });
      marker.on("click", () => select.current(r.id));
    });
    const user = L.divIcon({
      className: "position-shell",
      html: '<span class="position-dot"></span>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    L.marker([point.lat, point.lng], {
      icon: user,
      interactive: false,
      keyboard: false,
      zIndexOffset: 150,
      title: live ? "GPS 位置" : "示範位置",
    }).addTo(group);
  }, [point.lat, point.lng, radius, items, personalPins, live]);
  return (
    <div className="map-wrap">
      <div ref={element} className="map" aria-label="附近餐廳互動地圖" />
      <div className="map-controls">
        <button onClick={() => map.current?.zoomIn(1)} aria-label="放大地圖">
          <Plus size={18} />
        </button>
        <button onClick={() => map.current?.zoomOut(1)} aria-label="縮細地圖">
          <Minus size={18} />
        </button>
        <button onClick={frame} aria-label="返回搜尋範圍">
          <LocateFixed size={18} />
        </button>
      </div>
      {failed && (
        <span className="tile-warning">街道圖暫未能載入，餐廳位置仍然可用</span>
      )}
    </div>
  );
}
