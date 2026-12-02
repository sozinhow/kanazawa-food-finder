import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const data = JSON.parse(readFileSync("src/restaurants.json", "utf8"));
const photos = JSON.parse(readFileSync("src/photos.json", "utf8"));
const areas = {
  金澤: [36.45, 36.68, 136.53, 136.81],
  富山: [36.48, 36.85, 137.03, 137.37],
  高山: [35.9, 36.4, 137.05, 137.65],
};
const unique = new Set();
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
  assert.ok(!r.reviewUrl || https(r.reviewUrl), r.id + " invalid reviews");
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
