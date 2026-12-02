import type { Point } from "./model";

type Fix = Point & { accuracy: number; timestamp: number };
export type GPSState = { fix: Fix | null; pending: boolean; message: string };
type GPS = Pick<Geolocation, "watchPosition" | "clearWatch">;
type Visibility = Pick<
  Document,
  "hidden" | "addEventListener" | "removeEventListener"
>;

const unsupported = "定位需要 HTTPS 同支援定位嘅瀏覽器，可先用示範位置探索。";
const denied = "可喺 Safari 網站設定允許位置權限，再撳「用我位置」。";
const unavailable = "暫時收唔到 GPS 訊號，可移到空曠位置再試。";

export function startGPSTracking(
  gps: GPS | undefined,
  page: Visibility,
  update: (state: GPSState) => void,
) {
  let watch: number | undefined;
  let generation = 0;
  let tracking = true;
  let disposed = false;
  let state: GPSState = { fix: null, pending: true, message: "" };

  function publish(next: GPSState) {
    state = next;
    update(next);
  }

  function stopWatch() {
    generation++;
    if (watch !== undefined) {
      gps?.clearWatch(watch);
      watch = undefined;
    }
  }

  function watchWhileVisible() {
    stopWatch();
    if (!tracking || disposed || page.hidden || !gps) return;
    const current = generation;
    const fail = (error: { code?: number }) => {
      if (current !== generation) return;
      if (error.code === 1) {
        stopWatch();
        publish({ fix: null, pending: false, message: denied });
      } else {
        publish({ ...state, pending: false, message: unavailable });
      }
    };
    try {
      const id = gps.watchPosition(
        (position) => {
          if (current !== generation) return;
          const { latitude: lat, longitude: lng, accuracy } = position.coords;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          publish({
            fix: { lat, lng, accuracy, timestamp: position.timestamp },
            pending: false,
            message: "",
          });
        },
        fail,
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
      );
      if (current === generation) watch = id;
      else gps.clearWatch(id);
    } catch (error) {
      fail({
        code:
          error instanceof DOMException && error.name === "SecurityError"
            ? 1
            : undefined,
      });
    }
  }

  function useLive() {
    if (disposed) return;
    tracking = true;
    if (!gps) {
      publish({ fix: null, pending: false, message: unsupported });
      return;
    }
    publish({ ...state, pending: true, message: "" });
    watchWhileVisible();
  }

  function useDemo() {
    if (disposed) return;
    tracking = false;
    stopWatch();
    publish({ fix: null, pending: false, message: "" });
  }

  page.addEventListener("visibilitychange", watchWhileVisible);
  useLive();
  return {
    useLive,
    useDemo,
    dispose() {
      disposed = true;
      page.removeEventListener("visibilitychange", watchWhileVisible);
      stopWatch();
    },
  };
}
