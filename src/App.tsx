import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Clock3,
  Compass,
  ExternalLink,
  Heart,
  LocateFixed,
  Map,
  MapPin,
  Navigation,
  Play,
  SlidersHorizontal,
  Utensils,
  X,
  Camera,
  MessagesSquare,
  Layers2,
  ListFilter,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import {
  places,
  nearby,
  metres,
  opening,
  prettyDistance,
  radii,
  mapsLink,
  placeLink,
} from "./model";
import type { City, Point, Restaurant } from "./model";
import { useGPS } from "./gps";
import FoodMap from "./FoodMap";
import database from "./restaurants.json";
import photos from "./photos.json";

const rows = database as Restaurant[];
const cities = Object.keys(places) as City[];
const imageLibrary: Record<
  string,
  {
    path: string;
    credit: string;
    source: string;
    license: string;
    licenseUrl: string;
  }
> = photos;
const categories = [
  "全部",
  "海鮮",
  "拉麵",
  "牛肉",
  "甜品",
  "小食",
  "洋食",
  "日本料理",
  "其他",
].filter((c) => c === "全部" || rows.some((r) => r.category === c));
const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
const storageKey = "hokuriku-food:favourites:v1";
function initialFavourites(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(value)
      ? value.filter((v: unknown) => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}
function photoFor(r: Restaurant) {
  const text = [r.name, ...r.specialties].join(" ");
  const keywords: [RegExp, string][] = [
    [/Hanton|ハントン/i, "hanton"],
    [/可樂餅|コロッケ/, "croquette"],
    [/富山黑|黑拉麵|ブラック/, "blackramen"],
    [/海鮮丼|海鮮飯|魚生飯|刺身丼/, "seafood"],
    [/蕎麥|蕎麦/, "soba"],
    [/牛握|牛壽司|牛肉壽司/, "beef"],
    [/牛扒|燒肉|牛排/, "steak"],
    [/壽司|寿司|鮨/, "sushi"],
    [/天丼|天婦羅|天麩羅/, "tempura"],
    [/鰻/, "eel"],
    [/咖喱|咖哩/, "curry"],
    [/糰子|団子/, "treat"],
    [/豆腐/, "tofu"],
    [/雪糕|霜淇淋/, "ice"],
    [/刺身/, "sashimi"],
  ];
  const matches = keywords
    .filter(([pattern]) => pattern.test(text))
    .map(([, k]) => k);
  const category: Record<string, string> = {
    海鮮: "sashimi",
    拉麵: "ramen",
    牛肉: "beef",
    甜品: "sweet",
    小食: "croquette",
    洋食: "hanton",
    日本料理: "japanese",
    其他: "japanese",
  };
  return [...matches, category[r.category]]
    .map((k) => imageLibrary[k])
    .find(Boolean);
}
function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <b />
        <em />
      </span>
      <span>
        <strong>北陸食探</strong>
        <small>HOKURIKU FOOD EXPLORER</small>
      </span>
    </div>
  );
}
function HoursBadge({ r, now }: { r: Restaurant; now: Date }) {
  const state = opening(r.hours, now);
  return (
    <span className={"hours-badge " + state}>
      <i />
      {state === "open"
        ? "預計營業中"
        : state === "closed"
          ? "預計休息中"
          : "時間待確認"}
    </span>
  );
}
function Dialog({
  children,
  onClose,
  label,
}: {
  children: React.ReactNode;
  onClose: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const last = document.activeElement as HTMLElement | null;
    el.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      el.close();
      last?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="sheet">
        <button className="close" aria-label="關閉" onClick={onClose}>
          <X size={21} />
        </button>
        {children}
      </section>
    </dialog>
  );
}
function Venue({
  r,
  point,
  saved,
  toggle,
  onClose,
  now,
  live,
}: {
  r: Restaurant;
  point: Point;
  saved: boolean;
  toggle: () => void;
  onClose: () => void;
  now: Date;
  live: boolean;
}) {
  const photo = photoFor(r);
  return (
    <Dialog label={r.name} onClose={onClose}>
      {photo && (
        <figure className="detail-photo">
          <img src={"./" + photo.path} alt={r.category + "菜式示意相片"} />
          <figcaption>菜式示意相</figcaption>
        </figure>
      )}
      <div className="sheet-body">
        <div className="venue-loc">
          <MapPin size={14} />
          {r.city} <span> / </span> {r.category}
        </div>
        <h2>{r.name}</h2>
        <p className="jname" lang="ja">
          {r.ja}
        </p>
        <div className="detail-summary">
          <HoursBadge r={r} now={now} />
          <span>
            {live ? "距你" : "距示範位置"} {prettyDistance(metres(point, r))}
          </span>
        </div>
        <div className="detail-actions">
          <a
            className="primary-button"
            href={mapsLink(r)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation size={17} /> Google Maps 步行導航
          </a>
          <button
            className={"save-action " + (saved ? "selected" : "")}
            onClick={toggle}
            aria-pressed={saved}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
            {saved ? "已收藏" : "收藏"}
          </button>
        </div>
        <h3>值得試</h3>
        <div className="dishes">
          {r.specialties.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <p>{r.note}</p>
        <div className="facts">
          <div>
            <strong>參考價錢</strong>
            <span>{r.price || "未有已核實價錢，請查看店方餐牌。"}</span>
          </div>
          <div>
            <strong>營業時間</strong>
            <span>
              {r.hoursNote ||
                (!r.hours
                  ? "請先查閱店方公告。"
                  : "按日本時間估算，臨時休業及售罄以店方為準。")}
            </span>
          </div>
        </div>
        {r.hours && (
          <details className="week">
            <summary>查看每週營業時間（日本時間）</summary>
            {weekdays.map((day, i) => (
              <div key={day}>
                <span>星期{day}</span>
                <span>
                  {r.hours?.[i]?.map((slot) => slot.join(" – ")).join(" ／ ") ||
                    "休息"}
                </span>
              </div>
            ))}
          </details>
        )}
        <div className="resource-links">
          <a
            href={r.photoPage || r.sources[0].url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Camera />
            店舖實拍相片
            <ExternalLink />
          </a>
          <a
            href={r.reviewUrl || placeLink(r)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessagesSquare />
            {r.reviewUrl ? "食客評價" : "Google Maps 店舖及食評"}
            <ExternalLink />
          </a>
          {r.video && (
            <a href={r.video.url} target="_blank" rel="noopener noreferrer">
              <Play />
              YouTube 實訪 · {r.video.label}
              <ExternalLink />
            </a>
          )}
        </div>
        <details className="sources">
          <summary>資料及相片來源</summary>
          {r.sources.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.label}
            </a>
          ))}
          {photo && (
            <p>
              菜式示意相片由{" "}
              <a href={photo.source} target="_blank" rel="noopener noreferrer">
                {photo.credit}
              </a>{" "}
              拍攝。
              <a
                href={photo.licenseUrl || photo.source}
                target="_blank"
                rel="noopener noreferrer"
              >
                {photo.license}
              </a>
              ，已縮放及裁切顯示。
            </p>
          )}
        </details>
      </div>
    </Dialog>
  );
}
export default function App() {
  const gps = useGPS();
  const [city, setCity] = useState<City>("金澤"),
    [radius, setRadius] = useState(500),
    [category, setCategory] = useState("全部"),
    [order, setOrder] = useState("距離");
  const [library, setLibrary] = useState(false),
    [saved, setSaved] = useState(initialFavourites),
    [selected, setSelected] = useState<string | null>(null),
    [locations, setLocations] = useState(false);
  const [now, setNow] = useState(() => new Date()),
    [storageIssue, setStorageIssue] = useState(false),
    [pageSize, setPageSize] = useState(12);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const point = gps.fix || places[city],
    live = !!gps.fix;
  const closestCity = cities.reduce((a, b) =>
    metres(point, places[a]) < metres(point, places[b]) ? a : b,
  );
  const nearCity =
    metres(point, places[closestCity]) < 20000 ? closestCity : null;
  const nearestMarket = nearCity && metres(point, places[nearCity]) <= 450;
  const locationTitle = live
    ? nearCity
      ? nearestMarket
        ? nearCity + "・" + places[nearCity].label
        : nearCity + "附近"
      : "我嘅位置"
    : city + "・" + places[city].label;
  const area = live ? nearCity : city;
  const results = useMemo(
    () => nearby(rows, point, radius, category, order, saved, library),
    [point.lat, point.lng, radius, category, order, saved, library],
  );
  const mapItems = useMemo(
    () => (library ? results.filter((r) => r.distance <= radius) : results),
    [results, radius, library],
  );
  const selectedVenue = rows.find((r) => r.id === selected);
  useEffect(() => {
    setPageSize(12);
  }, [category, order, radius, library, city]);
  function toggle(id: string) {
    const next = saved.includes(id)
      ? saved.filter((v) => v !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageIssue(false);
    } catch {
      setStorageIssue(true);
    }
  }
  const closeDetails = useCallback(() => setSelected(null), []);
  function changeTab(favs: boolean) {
    setLibrary(favs);
    setCategory("全部");
  }
  const stale =
    !!gps.fix && (now.getTime() - gps.fix.timestamp > 120000 || !!gps.message);
  return (
    <>
      <header className="mast">
        <div className="mast-inner">
          <a
            href="#explore"
            className="brand-link"
            aria-label="北陸食探首頁"
            onClick={() => changeTab(false)}
          >
            <Brand />
          </a>
          <nav aria-label="主要導覽">
            <button
              className={!library ? "active" : ""}
              onClick={() => changeTab(false)}
              aria-pressed={!library}
            >
              <Compass />
              附近探索
            </button>
            <button
              className={library ? "active" : ""}
              onClick={() => changeTab(true)}
              aria-pressed={library}
            >
              <Bookmark />
              我的收藏{saved.length > 0 && <b>{saved.length}</b>}
            </button>
          </nav>
        </div>
      </header>
      <main id="explore">
        <section className="hero" aria-label="探索位置">
          <div className="hero-copy">
            <div className="hero-kicker">
              <MapPin size={15} />
              {area ? places[area].roman + "  /  JAPAN" : "GPS LOCATION"}
            </div>
            <h1>{locationTitle}</h1>
            <div className="hero-status">
              <button className="mode" onClick={() => setLocations(true)}>
                <i className={live ? "live" : ""} />
                {live ? (stale ? "上次 GPS 位置" : "即時 GPS") : "示範位置"}
                <ChevronDown size={14} />
              </button>
              <span>
                {live
                  ? stale
                    ? "等候更新"
                    : gps.fix && Number.isFinite(gps.fix.accuracy)
                      ? "精確度約 " + Math.round(gps.fix.accuracy) + " m"
                      : "位置已更新"
                  : "可切換三個城市"}
              </span>
            </div>
          </div>
          <button className="gps-button" onClick={gps.useLive}>
            <LocateFixed size={18} />
            {gps.pending ? "正在定位" : live ? "更新位置" : "用我位置"}
          </button>
        </section>
        {gps.message && (
          <p className="gps-message" role="status">
            <LocateFixed size={15} />
            {gps.message}
          </p>
        )}
        {storageIssue && (
          <p className="gps-message" role="status">
            瀏覽器未能儲存收藏，本次瀏覽仍可使用。
          </p>
        )}
        <div className="explorer">
          <aside className="map-panel">
            <div className="panel-head">
              <div>
                <Map size={20} />
                <h2>美食地圖</h2>
              </div>
              <span className="map-label">FOOD MAP</span>
            </div>
            <FoodMap
              point={point}
              radius={radius}
              items={mapItems}
              live={live}
              onSelect={setSelected}
            />
            <div className="range-box">
              <label>
                <Layers2 size={17} />
                搜尋半徑
              </label>
              <div className="range-options" aria-label="搜尋半徑">
                {radii.map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === radius}
                    className={n === radius ? "chosen" : ""}
                    onClick={() => setRadius(n)}
                  >
                    {prettyDistance(n)}
                  </button>
                ))}
              </div>
            </div>
            <div className="map-key">
              <span>
                <i className="key-position" />
                {live ? "GPS 位置" : "示範位置"}
              </span>
              <span>
                <i className="key-shop" />
                餐廳
              </span>
              <span className="key-distance">距離按直線計算</span>
            </div>
          </aside>
          <section
            className="listing"
            aria-label={library ? "我的收藏" : "附近餐廳"}
          >
            <div className="list-head">
              <div>
                <h2>{library ? "我的收藏" : "附近餐廳"}</h2>
                <span className="count">{results.length} 間</span>
              </div>
              <label className="sort">
                <ListFilter size={17} />
                <select
                  value={order}
                  aria-label="餐廳排序"
                  onChange={(e) => setOrder(e.target.value)}
                >
                  <option value="距離">距離最近</option>
                  <option value="推薦">推薦優先</option>
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
            <div className="filter-strip" aria-label="美食分類">
              {categories.map((c) => (
                <button
                  className={category === c ? "active" : ""}
                  key={c}
                  onClick={() => setCategory(c)}
                  aria-pressed={category === c}
                >
                  {c === "全部" && <SlidersHorizontal size={14} />} {c}
                </button>
              ))}
            </div>
            {library && (
              <p className="list-note">
                顯示所有已收藏餐廳，地圖標出搜尋範圍內嘅店。
              </p>
            )}
            {order === "推薦" && (
              <p className="list-note">
                先顯示你已收藏嘅店，再按地方特色同招牌菜排序。
              </p>
            )}
            <div className="venue-list">
              {results.slice(0, pageSize).map((r, i) => {
                const photo = photoFor(r),
                  fav = saved.includes(r.id);
                return (
                  <article key={r.id} className="venue-card">
                    <button
                      className="card-main"
                      onClick={() => setSelected(r.id)}
                      aria-label={"查看" + r.name + "詳情"}
                    >
                      <div className="card-photo">
                        {photo ? (
                          <img
                            src={"./" + photo.path}
                            alt=""
                            loading={i < 3 ? "eager" : "lazy"}
                          />
                        ) : (
                          <Utensils />
                        )}
                        <span className="map-number">{i + 1}</span>
                      </div>
                      <div className="card-copy">
                        <div className="card-meta">
                          <span className="food-type">{r.category}</span>
                          <span className="distance">
                            <Navigation size={12} />
                            {prettyDistance(r.distance)}
                          </span>
                        </div>
                        <h3>{r.name}</h3>
                        <p className="card-dishes">
                          {r.specialties.slice(0, 2).join("・")}
                        </p>
                        <div className="card-foot">
                          <HoursBadge r={r} now={now} />
                          {r.price && (
                            <span className="card-price">{r.price}</span>
                          )}
                        </div>
                      </div>
                    </button>
                    <button
                      className={"bookmark " + (fav ? "selected" : "")}
                      onClick={() => toggle(r.id)}
                      aria-pressed={fav}
                      aria-label={(fav ? "取消收藏" : "收藏") + r.name}
                    >
                      <Bookmark
                        size={19}
                        fill={fav ? "currentColor" : "none"}
                      />
                    </button>
                  </article>
                );
              })}
            </div>
            {!results.length && (
              <div className="empty">
                <span>{library ? <Heart /> : <Compass />}</span>
                <h3>
                  {library
                    ? saved.length
                      ? "呢個分類未有收藏"
                      : "未有收藏餐廳"
                    : "附近未有符合條件嘅餐廳"}
                </h3>
                <p>
                  {library
                    ? "撳餐廳旁邊嘅書籤，就可以喺呢度搵返。"
                    : live && !nearCity
                      ? "目前收錄金澤、富山同高山，可用示範位置預覽。"
                      : "可以試吓放大搜尋半徑，或者睇其他分類。"}
                </p>
                <button
                  className="outline-button"
                  onClick={() => {
                    if (library) changeTab(false);
                    else if (live && !nearCity) setLocations(true);
                    else {
                      setCategory("全部");
                      setRadius(2000);
                      if (radius === 2000 && category === "全部")
                        setLocations(true);
                    }
                  }}
                >
                  {library
                    ? "附近探索"
                    : live && !nearCity
                      ? "揀示範位置"
                      : radius === 2000 && category === "全部"
                        ? "切換位置"
                        : "顯示 2 km 內全部餐廳"}
                </button>
              </div>
            )}
            {results.length > pageSize && (
              <button
                className="more"
                onClick={() => setPageSize((n) => n + 12)}
              >
                顯示更多餐廳 <ChevronDown size={16} />
              </button>
            )}
          </section>
        </div>
        <footer>
          <span>
            <BookOpen size={16} />
            收錄金澤、富山及高山 {rows.length} 間餐廳
          </span>
          <span>
            <Camera size={14} />
            列表相片為菜式示意，店舖實拍見詳情
          </span>
          <span>
            <Clock3 size={14} />
            營業狀態按日本時間及已知時間表估算
          </span>
        </footer>
      </main>
      {locations && (
        <Dialog label="揀探索位置" onClose={() => setLocations(false)}>
          <div className="location-body">
            <div className="venue-loc">
              <Compass size={15} />
              探索位置
            </div>
            <h2>你想喺邊度搵食？</h2>
            <button
              className="location-item"
              onClick={() => {
                gps.useLive();
                setLocations(false);
              }}
            >
              <LocateFixed />
              <span>
                <strong>用我目前位置</strong>
                <small>行緊路時自動更新</small>
              </span>
              {live ? <Check /> : <ChevronRight />}
            </button>
            <h3>示範位置</h3>
            {cities.map((c) => (
              <button
                className="location-item"
                key={c}
                onClick={() => {
                  gps.useDemo();
                  setCity(c);
                  setLocations(false);
                }}
              >
                <MapPin />
                <span>
                  <strong>
                    {c}・{places[c].label}
                  </strong>
                  <small>{places[c].roman}</small>
                </span>
                {!live && city === c ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {selectedVenue && (
        <Venue
          r={selectedVenue}
          point={point}
          saved={saved.includes(selectedVenue.id)}
          toggle={() => toggle(selectedVenue.id)}
          onClose={closeDetails}
          now={now}
          live={live}
        />
      )}
    </>
  );
}
