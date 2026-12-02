import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const data = JSON.parse(readFileSync("src/restaurants.json", "utf8"));
const picks = JSON.parse(readFileSync("src/picks.json", "utf8"));
const photos = JSON.parse(readFileSync("src/photos.json", "utf8"));
const areas = {
  金澤: [36.45, 36.68, 136.53, 136.81],
  富山: [36.48, 36.85, 137.03, 137.37],
  高山: [35.9, 36.4, 137.05, 137.65],
  高岡: [36.69, 36.88, 136.94, 137.09],
  白川鄉: [36.21, 36.3, 136.86, 136.95],
  敦賀: [35.6, 35.68, 136.02, 136.12],
};
const unique = new Set();
const tabelogBranches = new Set();
const https = (s) => typeof s === "string" && new URL(s).protocol === "https:";
for (const r of data) {
  assert.ok(!unique.has(r.id), r.id + " duplicate ID");
  unique.add(r.id);
  const [south, north, west, east] = areas[r.city];
  assert.ok(
    r.lat >= south && r.lat <= north && r.lng >= west && r.lng <= east,
    r.name + " invalid coordinates",
  );
  assert.ok(
    r.name && r.ja && r.note && r.specialties.length && r.sources.length,
    r.id + " missing information",
  );
  assert.ok(
    r.sources.every((s) => s.label && https(s.url)) && https(r.photoPage),
    r.id + " missing source or photo link",
  );
  const branch = /^https:\/\/tabelog\.com\/[a-z]+\/A\d+\/A\d+\/(\d{8})\/$/.exec(
    r.reviewUrl,
  )?.[1];
  assert.ok(branch, r.id + " needs a Tabelog branch overview URL");
  assert.ok(
    Number.isFinite(r.tabelogRating) &&
      r.tabelogRating > 3.3 &&
      r.tabelogRating <= 5 &&
      Number(r.tabelogRating.toFixed(2)) === r.tabelogRating,
    r.id +
      " needs a Tabelog rating above 3.30 and at most 5, with at most two decimals",
  );
  const date = new Date(r.ratingCheckedOn);
  assert.ok(
    /^\d{4}-\d{2}-\d{2}$/.test(r.ratingCheckedOn) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === r.ratingCheckedOn,
    r.id + " needs a valid ISO rating verification date",
  );
  assert.ok(
    !tabelogBranches.has(branch),
    r.id + " duplicates a Tabelog branch",
  );
  tabelogBranches.add(branch);
  if (r.video)
    assert.ok(
      r.video.label &&
        [
          "youtube.com",
          "www.youtube.com",
          "youtu.be",
          "m.youtube.com",
        ].includes(new URL(r.video.url).host),
      r.id + " invalid video",
    );
  assert.ok([1, 2, 3].includes(r.priority));
  if (r.hours) {
    assert.equal(Object.keys(r.hours).length, 7, r.id + " incomplete week");
    for (let i = 0; i < 7; i++)
      for (const slot of r.hours[i]) {
        assert.equal(slot.length, 2);
        assert.ok(
          slot.every((t) => /^([01]\d|2[0-4]):[0-5]\d$/.test(t)),
          r.id + " invalid hours",
        );
      }
  } else assert.ok(r.hoursNote, r.id + " undocumented hours");
}
const selectedIds = new Set();
for (const pick of picks) {
  assert.ok(
    unique.has(pick.id) && !selectedIds.has(pick.id),
    "Unknown or duplicate pick: " + pick.id,
  );
  selectedIds.add(pick.id);
  assert.ok(
    pick.dish && pick.stop && pick.why && pick.sources.length,
    "Incomplete pick: " + pick.id,
  );
  for (const source of pick.sources) {
    assert.ok(
      source.publisher &&
        https(source.url) &&
        ["video", "article"].includes(source.kind),
      "Missing source for " + pick.id,
    );
    if (source.kind === "video") {
      const video = new URL(source.url);
      assert.ok(
        video.hostname === "www.youtube.com" &&
          video.pathname === "/watch" &&
          /^[\w-]{11}$/.test(video.searchParams.get("v") ?? ""),
        "Expected a YouTube video for " + pick.id,
      );
    }
  }
}
for (const photo of Object.values(photos)) {
  assert.ok(
    existsSync("public/" + photo.path) &&
      photo.credit &&
      photo.license &&
      https(photo.source),
    "incomplete photo attribution",
  );
}
console.log(
  "Validated " +
    unique.size +
    " unique restaurant records and " +
    Object.keys(photos).length +
    " attributed food photos.",
);
