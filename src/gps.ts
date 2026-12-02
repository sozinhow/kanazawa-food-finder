import { useCallback, useEffect, useRef, useState } from "react";
import { startGPSTracking, type GPSState } from "./gpsTracking";

export function useGPS() {
  const [state, setState] = useState<GPSState>({
    fix: null,
    pending: true,
    message: "",
  });
  const tracker = useRef<ReturnType<typeof startGPSTracking> | null>(null);
  useEffect(() => {
    const gps = window.isSecureContext ? navigator.geolocation : undefined;
    const active = startGPSTracking(gps, document, setState);
    tracker.current = active;
    return () => {
      active.dispose();
      tracker.current = null;
    };
  }, []);
  const useLive = useCallback(() => tracker.current?.useLive(), []);
  const useDemo = useCallback(() => tracker.current?.useDemo(), []);
  return { ...state, useLive, useDemo };
}
