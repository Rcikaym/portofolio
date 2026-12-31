import { useCallback, useEffect, useRef, useState } from "react";

const errors: Record<string, string> = {
  NotAllowedError: "Camera blocked. Allow camera access in site settings and try again.",
  NotFoundError: "No camera detected. Connect a camera and try again.",
  NotReadableError: "Camera unavailable. Close other apps using it and retry.",
  AbortError: "Camera unavailable. Check the connection and retry.",
  OverconstrainedError: "Camera settings unavailable. Choose another camera or quality.",
  SecurityError: "Camera access disabled. Check your browser settings.",
};
type Facing = "user" | "environment";
function lens(track: MediaStreamTrack): Facing | undefined {
  const mode = track.getSettings().facingMode;
  if (mode === "environment" || mode === "user") return mode;
  if (/back|rear|belakang|environment/i.test(track.label)) return "environment";
  if (/front|depan|facetime/i.test(track.label)) return "user";
}

const disconnected = "Camera disconnected. Reconnect it or try another device.";
const release = (stream: MediaStream | null) => stream?.getTracks().forEach(t => t.stop());

export function useCamera(active: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const current = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState("");
  const [facing, setFacing] = useState<Facing>("user");
  const [quality, setQuality] = useState(720);
  const [starting, setStarting] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [dimensions, setDimensions] = useState("");

  const stop = useCallback((message = "") => {
    generation.current++;
    release(current.current);
    current.current = null;
    if (video.current) video.current.srcObject = null;
    setStarting(false);
    setLive(false);
    setPending(false);
    setDimensions("");
    setError(message);
    setDevices([]);
    setDevice("");
  }, []);

  const discover = useCallback(async () => {
    const stream = current.current;
    if (!stream || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const list = (await navigator.mediaDevices.enumerateDevices())
        .filter(d => d.kind === "videoinput" && d.deviceId);
      if (current.current !== stream) return;
      const id = stream.getVideoTracks()[0].getSettings().deviceId;
      // Mobile browsers can expose only a subset of cameras, even with permission.
      if (stream.getVideoTracks()[0].readyState === "ended") return stop(disconnected);
      setDevices(list);
      const label = stream.getVideoTracks()[0].label;
      const found = list.find(d => id ? d.deviceId === id : label && d.label === label);
      if (found) setDevice(found.deviceId);
    } catch {
      // Some browsers grant a stream but restrict device enumeration.
      if (current.current === stream) setDevices([]);
    }
  }, [stop]);

  useEffect(() => {
    if (!active) return;
    const hide = () => stop();
    const visibility = () => { if (document.hidden) hide(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    navigator.mediaDevices?.addEventListener?.("devicechange", discover);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      navigator.mediaDevices?.removeEventListener?.("devicechange", discover);
      stop();
    };
  }, [active, discover, stop]);

  useEffect(() => {
    if (!starting || pending) return;
    const timer = window.setTimeout(() => stop("Preview timed out. Select a lower resolution and retry."), 12000);
    return () => clearTimeout(timer);
  }, [starting, pending, stop]);

  function ready() {
    const node = video.current;
    if (node && current.current && node.srcObject === current.current &&
        node.readyState >= 2 && node.videoWidth && node.videoHeight) {
      setDimensions(`${node.videoWidth}×${node.videoHeight}`);
      setLive(true);
      setStarting(false);
    }
  }

  async function enable(id = "", height = quality, target?: Facing) {
    if (!active || document.hidden) return;
    if (!window.isSecureContext) return stop("Insecure page. Open the HTTPS version to use Camera.");
    if (!navigator.mediaDevices?.getUserMedia) return stop("Camera unsupported. Try an updated browser.");
    const token = ++generation.current;
    // getUserMedia may never settle. Invalidate late grants even after retry.
    const timeout = window.setTimeout(() => {
      if (token === generation.current) stop("Camera request timed out. Check permissions or try a lower resolution.");
    }, 20000);
    setPending(true);
    setError("");
    const resolution = { height: { ideal: height }, width: { ideal: height === 480 ? 640 : height * 16 / 9 } };
    const track = current.current?.getVideoTracks()[0];
    try {
      if (!target && track && id === device) {
        if (height !== quality) await track.applyConstraints(resolution);
        if (token === generation.current) setQuality(height);
        return;
      }
      const oldId = track?.getSettings().deviceId || device;
      const oldLens = track && lens(track);
      const exclusive = track && (target || oldLens || (id && /back|rear|belakang|front|depan/i.test(
        devices.find(d => d.deviceId === id)?.label || "")));
      // iOS can reject a second lens while the first is still running.
      if (exclusive) {
        const old = current.current;
        current.current = null;
        release(old);
        if (video.current) video.current.srcObject = null;
        setLive(false);
        setDimensions("");
      }
      const request = async (source: MediaTrackConstraints) => {
        const acquire = (opts: MediaTrackConstraints) =>
          navigator.mediaDevices.getUserMedia({ video: { ...source, ...opts }, audio: false });
        try {
          return await acquire(resolution);
        } catch (e) {
          if ((e as Error).name !== "OverconstrainedError" || token !== generation.current) throw e;
          return acquire({});
        }
      };
      const byId = (exact: string) => request({ deviceId: { exact } });
      const switchLens = async (side: Facing) => {
        try {
          const stream = await request({ facingMode: { exact: side } });
          const next = stream.getVideoTracks()[0];
          const reported = next && lens(next);
          if (next && (reported ? reported === side : !oldId || next.getSettings().deviceId !== oldId)) return stream;
          release(stream);
          throw new DOMException("Wrong lens", "NotFoundError");
        } catch (e) {
          if (token !== generation.current || (e as Error).name === "NotAllowedError") throw e;
          const pattern = side === "environment" ? /back|rear|belakang/i : /front|depan/i;
          const other = devices.filter(d => d.deviceId !== oldId);
          const candidate = other.find(d => pattern.test(d.label)) ?? (other.length === 1 ? other[0] : null);
          if (!candidate) throw e;
          const fallback = await byId(candidate.deviceId);
          const next = fallback.getVideoTracks()[0];
          if (next && (lens(next) ?? side) === side && (!oldId || next.getSettings().deviceId !== oldId)) {
            return fallback;
          }
          release(fallback);
          throw e;
        }
      };
      let stream: MediaStream;
      let requested = id;
      let direction = target;
      try {
        stream = target ? await switchLens(target) : id ? await byId(id) : await request({ facingMode: "user" });
      } catch (e) {
        if (!exclusive || token !== generation.current || document.hidden || (e as Error).name === "NotAllowedError") throw e;
        requested = oldId;
        direction = oldLens ?? facing;
        stream = oldId ? await byId(oldId) : await request({ facingMode: direction });
        if (token === generation.current) setError("Could not switch cameras. Previous camera restored.");
      }
      const node = video.current;
      if (token !== generation.current || !node || document.hidden) return release(stream);
      const next = stream.getVideoTracks()[0];
      if (!next || next.readyState !== "live") {
        release(stream);
        throw new DOMException("Unavailable", "NotReadableError");
      }
      const previous = current.current;
      current.current = stream;
      next.onended = () => { if (current.current === stream) stop(disconnected); };
      setLive(false);
      setDimensions("");
      setDevice(next.getSettings().deviceId || requested);
      setFacing(lens(next) ?? direction ?? "user");
      setStarting(true);
      node.srcObject = stream;
      release(previous);
      void discover();
      void node.play().catch(e => {
        if (current.current === stream && e.name !== "AbortError") stop("Preview failed. Try again.");
      });
    } catch (e) {
      if (token === generation.current) {
        setError(errors[(e as Error).name] ?? "Camera initialization failed. Reconnect it and retry.");
      }
    } finally {
      clearTimeout(timeout);
      if (token === generation.current) setPending(false);
    }
  }

  const flip = () => enable("", quality, facing === "environment" ? "user" : "environment");
  return { facing, flip, video, streamRef: current, starting, ready, enable, stop, live, pending, error, devices, device,
    dimensions, quality, setQuality, generation };
}
