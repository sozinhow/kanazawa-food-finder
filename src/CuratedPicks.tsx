import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  ChevronRight,
  MapPin,
  Navigation,
  Youtube,
} from "lucide-react";
import { mapsLink, regions } from "./model";
import type { Restaurant } from "./model";
import picks from "./picks.json";
import "./curated-picks.css";

type Pick = (typeof picks)[number];
const picksById = new Map(picks.map((pick) => [pick.id, pick]));

export function hasPickSource(id: string, url: string) {
  return picksById.get(id)?.sources.some((source) => source.url === url) ?? false;
}

function SourceLinks({ sources }: { sources: Pick["sources"] }) {
  return (
    <ul className="pick-links" aria-label="推介來源">
      {sources.map((source) => {
        const video = source.kind === "video";
        const Icon = video ? Youtube : BookOpen;
        return (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              <Icon size={16} aria-hidden="true" />
              <span>
                <b>{video ? "YouTube" : "文章"}</b> · {source.publisher}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function PickSources({ id }: { id: string }) {
  const pick = picksById.get(id);
  if (!pick) return null;
  return (
    <section className="pick-detail" aria-label="YouTube・在地推介">
      <h3>YouTube・在地推介</h3>
      <strong className="pick-dish">{pick.dish}</strong>
      <p className="pick-why">{pick.why}</p>
      <SourceLinks sources={pick.sources} />
    </section>
  );
}

type CuratedPicksProps = {
  catalog: Restaurant[];
  saved: string[];
  onToggle: (id: string) => void;
  onDetails: (id: string) => void;
};

export function CuratedPicks({
  catalog,
  saved,
  onToggle,
  onDetails,
}: CuratedPicksProps) {
  const [area, setArea] = useState("");
  const byId = new Map(catalog.map((place) => [place.id, place]));
  const entries = picks.flatMap((pick) => {
    const place = byId.get(pick.id);
    return place ? [{ place, pick }] : [];
  });
  const cities = new Set(entries.map(({ place }) => place.city));
  const visible = entries.filter(({ place }) => !area || place.city === area);
  return (
    <section className="curated-picks" aria-label="YouTube・在地推介">
      <div className="picks-heading">
        <div>
          <h2>YouTube・在地推介</h2>
          <p role="status">{visible.length} 間餐廳</p>
        </div>
        <label className="picks-region">
          地區
          <select
            value={area}
            onChange={(event) => setArea(event.target.value)}
          >
            <option value="">全部地區</option>
            {Object.keys(regions)
              .filter((city) => cities.has(city as Restaurant["city"]))
              .map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="picks-list">
        {visible.map(({ place, pick }) => {
          const isSaved = saved.includes(place.id);
          return (
            <article
              key={place.id}
              className="pick-card"
              aria-label={place.name}
            >
              <div className="pick-location">
                <MapPin size={15} aria-hidden="true" />
                <span>
                  {place.city} · {pick.stop}
                </span>
              </div>
              <button
                type="button"
                className="pick-bookmark"
                onClick={() => onToggle(place.id)}
                aria-label={(isSaved ? "取消收藏" : "收藏") + place.name}
                aria-pressed={isSaved}
              >
                <Bookmark
                  size={19}
                  fill={isSaved ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                {isSaved ? "已收藏" : "收藏"}
              </button>
              <h3>
                <button
                  type="button"
                  onClick={() => onDetails(place.id)}
                  aria-label={"查看" + place.name + "詳情"}
                >
                  {place.name}
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </h3>
              <strong className="pick-dish">{pick.dish}</strong>
              <p className="pick-why">{pick.why}</p>
              <SourceLinks sources={pick.sources} />
              <div className="pick-card-foot">
                <a
                  className="pick-rating"
                  href={place.reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  食べログ <b>{place.tabelogRating.toFixed(2)}</b>
                </a>
                <a
                  href={mapsLink(place)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={place.name + " Google Maps 步行導航"}
                >
                  <Navigation size={15} aria-hidden="true" /> 步行導航
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
