import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  BookmarkPlus,
  ExternalLink,
  LocateFixed,
  Navigation,
  Trash2,
} from "lucide-react";
import { metres, prettyDistance } from "./model";
import type { Point } from "./model";
import {
  applyPersonalChanges,
  canonicalTabelogUrl,
  findKnownPlaces,
  makePersonalPlace,
  personalCategories,
  personalStorageKey,
  readPersonalPlaces,
  tabelogBranchId,
} from "./personalPlaces";
import type {
  KnownPlace,
  PersonalChange,
  PersonalPlace,
} from "./personalPlaces";
import "./personal-places.css";

const unavailable = "瀏覽器暫時無法儲存私人收藏，今次更改只會保留至關閉頁面。";
const damaged = "部分私人收藏資料無法讀取，已顯示可讀取嘅項目。";
function loadPlaces() {
  try {
    const saved = readPersonalPlaces(localStorage.getItem(personalStorageKey));
    return {
      places: saved.places,
      storageWarning: saved.damaged ? damaged : "",
    };
  } catch {
    return { places: [] as PersonalPlace[], storageWarning: unavailable };
  }
}

export function usePersonalPlaces() {
  const [view, setView] = useState(loadPlaces);
  const pending = useRef<PersonalChange[]>([]);
  const change = useCallback((action: PersonalChange) => {
    pending.current.push(action);
    try {
      const saved = readPersonalPlaces(
        localStorage.getItem(personalStorageKey),
      );
      const places = applyPersonalChanges(saved.places, pending.current);
      localStorage.setItem(
        personalStorageKey,
        JSON.stringify({ version: 1, places }),
      );
      pending.current = [];
      setView({ places, storageWarning: "" });
    } catch {
      setView((old) => ({
        places: applyPersonalChanges(old.places, [action]),
        storageWarning: unavailable,
      }));
    }
  }, []);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== personalStorageKey && event.key !== null) return;
      const latest = loadPlaces();
      if (latest.storageWarning === unavailable) return;
      setView({
        places: applyPersonalChanges(latest.places, pending.current),
        storageWarning: pending.current.length
          ? unavailable
          : latest.storageWarning,
      });
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return {
    ...view,
    add: (place: PersonalPlace) => change({ add: place }),
    remove: (id: string) => change({ remove: id }),
  };
}

type AddFavouriteProps = {
  catalog: KnownPlace[];
  savedIds: string[];
  onSaveKnown: (id: string) => void;
  places: PersonalPlace[];
  onAdd: (place: PersonalPlace) => void;
};

export function AddFavourite({
  catalog,
  savedIds,
  onSaveKnown,
  places,
  onAdd,
}: AddFavouriteProps) {
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const fieldId = useId();
  const catalogMatches = findKnownPlaces(catalog, query);
  const url = canonicalTabelogUrl(query);
  const savedPersonal =
    url &&
    places.find((p) => tabelogBranchId(p.reviewUrl) === tabelogBranchId(url));
  const reset = (message: string) => {
    setQuery("");
    setNotice(message);
  };
  return (
    <section className="personal-box personal-add" aria-label="加入心水餐廳">
      <h2>
        <BookmarkPlus size={20} aria-hidden="true" /> 加入心水餐廳
      </h2>
      <label htmlFor={fieldId}>餐廳名或食べログ分店連結</label>
      <input
        id={fieldId}
        type="search"
        placeholder="例如：西町大喜，或貼上分店連結"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setNotice("");
        }}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      {query.trim() &&
        (catalogMatches.length ? (
          <>
            <ul className="personal-results">
              {catalogMatches.slice(0, 8).map((p) => {
                const saved = savedIds.includes(p.id);
                return (
                  <li key={p.id}>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {[p.city, p.ja].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <button
                      type="button"
                      className="personal-button"
                      disabled={saved}
                      aria-label={saved ? `${p.name} 已收藏` : `收藏 ${p.name}`}
                      onClick={() => {
                        onSaveKnown(p.id);
                        reset(`已收藏「${p.name}」。`);
                      }}
                    >
                      {saved ? "已收藏" : "收藏"}
                    </button>
                  </li>
                );
              })}
            </ul>
            {catalogMatches.length > 8 && (
              <p className="personal-hint">
                搵到 {catalogMatches.length} 間，輸入更完整店名可以收窄結果。
              </p>
            )}
          </>
        ) : savedPersonal ? (
          <p className="personal-hint">
            「{savedPersonal.name}」已經喺你嘅私人收藏。
          </p>
        ) : url ? (
          <PersonalForm
            key={url}
            url={url}
            onSave={(p) => {
              onAdd(p);
              reset(`已加入「${p.name}」。`);
            }}
          />
        ) : (
          <p className="personal-hint">
            {/^(https?:|www\.)/i.test(query.trim())
              ? "請貼上以 https:// 開頭嘅食べログ餐廳分店連結。"
              : "搵唔到呢個店名。可以貼上食べログ分店連結，自行加入。"}
          </p>
        ))}
      {notice && (
        <p className="personal-hint" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}

function PersonalForm({
  url,
  onSave,
}: {
  url: string;
  onSave: (p: PersonalPlace) => void;
}) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState("");
  const [category, setCategory] = useState("其他");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [error, setError] = useState("");
  const [gpsMessage, setGpsMessage] = useState("");
  const [locating, setLocating] = useState(false);
  const geoRequest = useRef(0);
  useEffect(
    () => () => {
      geoRequest.current++;
    },
    [],
  );
  function locate() {
    if (!navigator.geolocation) {
      setGpsMessage("呢個瀏覽器未能取得位置，可以手動輸入座標。");
      return;
    }
    const request = ++geoRequest.current;
    setLocating(true);
    setGpsMessage("");
    function failed() {
      if (request !== geoRequest.current) return;
      setLocating(false);
      setGpsMessage("未能取得位置。可以手動輸入座標，或者留空。");
    }
    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (request !== geoRequest.current) return;
          setLat(position.coords.latitude.toFixed(6));
          setLng(position.coords.longitude.toFixed(6));
          setLocating(false);
          setGpsMessage("已填入你而家嘅位置。");
        },
        failed,
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
      );
    } catch {
      failed();
    }
  }
  return (
    <form
      className="personal-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const result = makePersonalPlace({
          name,
          url,
          rating,
          category,
          lat,
          lng,
        });
        if (result.place) onSave(result.place);
        else setError(result.error);
      }}
    >
      <a
        className="personal-verified-link"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        開啟食べログ核對店名同總評 <ExternalLink size={14} aria-hidden="true" />
      </a>
      <label>
        餐廳名
        <input
          value={name}
          required
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="personal-fields">
        <label>
          食べログ總評（手動輸入）
          <input
            type="text"
            inputMode="decimal"
            placeholder="3.31–5.00"
            value={rating}
            required
            onChange={(e) => setRating(e.target.value)}
          />
        </label>
        <label>
          美食分類
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {personalCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <details className="personal-coordinates">
        <summary>餐廳座標（選填）</summary>
        <p className="personal-hint">
          填咗座標，呢間店就可以喺附近清單出現。如果你已經到店，可以用而家嘅位置。
        </p>
        <div className="personal-fields">
          <label>
            緯度
            <input
              type="text"
              placeholder="36.7000"
              value={lat}
              disabled={locating}
              onChange={(e) => setLat(e.target.value)}
            />
          </label>
          <label>
            經度
            <input
              type="text"
              placeholder="137.2100"
              value={lng}
              disabled={locating}
              onChange={(e) => setLng(e.target.value)}
            />
          </label>
        </div>
        <button
          type="button"
          className="personal-location"
          onClick={locate}
          disabled={locating}
        >
          <LocateFixed size={15} aria-hidden="true" />
          {locating ? "定位中…" : "用我而家嘅位置"}
        </button>
        {gpsMessage && (
          <p role="status" className="personal-hint">
            {gpsMessage}
          </p>
        )}
      </details>
      {error && (
        <p role="alert" className="personal-error">
          {error}
        </p>
      )}
      <button type="submit" className="personal-submit" disabled={locating}>
        加入私人收藏
      </button>
    </form>
  );
}

type PersonalPlacesProps = {
  places: PersonalPlace[];
  onRemove: (id: string) => void;
  storageWarning?: string;
  title?: string;
  origin?: Point;
};
export function PersonalPlaces({
  places,
  onRemove,
  storageWarning,
  title = "私人收藏",
  origin,
}: PersonalPlacesProps) {
  return (
    <section className="personal-box personal-list" aria-label={title}>
      <h2>{title}</h2>
      {storageWarning && (
        <p className="personal-error" role="status">
          {storageWarning}
        </p>
      )}
      {places.length ? (
        <ul>
          {places.map((p) => {
            const position = p.point;
            const maps =
              position &&
              "https://www.google.com/maps/dir/?" +
                new URLSearchParams({
                  api: "1",
                  destination: `${position.lat},${position.lng}`,
                  travelmode: "walking",
                });
            return (
              <li key={p.id}>
                <div className="personal-row">
                  <h3>{p.name}</h3>
                  <button
                    className="personal-delete"
                    type="button"
                    aria-label={`移除 ${p.name}`}
                    onClick={() => onRemove(p.id)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
                <p className="personal-meta">
                  食べログ {p.tabelogRating.toFixed(2)}（手動輸入） ·{" "}
                  {p.category ?? "其他"}
                  {position
                    ? origin && " · " + prettyDistance(metres(position, origin))
                    : " · 未填座標"}
                </p>
                <div className="personal-links">
                  <a
                    href={p.reviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    食べログ分店 <ExternalLink size={13} aria-hidden="true" />
                  </a>
                  {maps && (
                    <a href={maps} target="_blank" rel="noopener noreferrer">
                      <Navigation size={14} aria-hidden="true" /> 步行導航
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="personal-hint">自行加入嘅餐廳會儲存喺呢個瀏覽器。</p>
      )}
    </section>
  );
}
