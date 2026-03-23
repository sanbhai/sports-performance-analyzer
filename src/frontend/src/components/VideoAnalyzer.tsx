import { Progress } from "@/components/ui/progress";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EVENT_CONFIG } from "../types";
import type { EventType } from "../types";

declare global {
  interface Window {
    tf: any;
    poseDetection: any;
  }
}

const TFJS_SCRIPTS = [
  "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-core@4.22.0/dist/tf-core.min.js",
  "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgl@4.22.0/dist/tf-backend-webgl.min.js",
  "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-converter@4.22.0/dist/tf-converter.min.js",
  "https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js",
];

let vaScriptsLoaded = false;
let vaScriptsLoading = false;
let vaLoadCallbacks: Array<() => void> = [];

function ensureTFLoaded(): Promise<void> {
  if (vaScriptsLoaded || (window.tf && window.poseDetection)) {
    vaScriptsLoaded = true;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (vaScriptsLoading) {
      vaLoadCallbacks.push(resolve);
      return;
    }
    vaScriptsLoading = true;
    const loadNext = (i: number) => {
      if (i >= TFJS_SCRIPTS.length) {
        vaScriptsLoaded = true;
        vaScriptsLoading = false;
        resolve();
        for (const cb of vaLoadCallbacks) cb();
        vaLoadCallbacks = [];
        return;
      }
      const src = TFJS_SCRIPTS[i];
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        loadNext(i + 1);
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = () => loadNext(i + 1);
      script.onerror = () => reject(new Error(`Failed to load: ${src}`));
      document.head.appendChild(script);
    };
    loadNext(0);
  });
}

type HipPoint = { x: number; y: number };
type PoseFrame = { time: number; keypoints: any[] };

function getHip(keypoints: any[]): HipPoint | null {
  const left = keypoints[11];
  const right = keypoints[12];
  const leftOk = left && (left.score ?? 0) > 0.25;
  const rightOk = right && (right.score ?? 0) > 0.25;
  if (leftOk && rightOk)
    return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  if (leftOk) return { x: left.x, y: left.y };
  if (rightOk) return { x: right.x, y: right.y };
  return null;
}

function computeMeasurement(
  eventType: EventType,
  frames: PoseFrame[],
  duration: number,
  videoW: number,
  videoH: number,
): number {
  if (frames.length === 0) return 0;

  const baselineCount = Math.max(1, Math.floor(frames.length * 0.1));

  if (eventType === "high-jump") {
    const baselineYs = frames
      .slice(0, baselineCount)
      .map((f) => getHip(f.keypoints)?.y)
      .filter((y): y is number => y !== undefined);
    if (!baselineYs.length) return 0;
    const baselineY = baselineYs.reduce((a, b) => a + b, 0) / baselineYs.length;
    const minY = frames.reduce((min, f) => {
      const hip = getHip(f.keypoints);
      return hip && hip.y < min ? hip.y : min;
    }, baselineY);
    const pixelDiff = baselineY - minY;
    return Math.max(0, Math.round((pixelDiff / videoH) * 200));
  }

  if (eventType === "sprint") {
    const firstFrame = frames.find((f) => getHip(f.keypoints) !== null);
    let lastFrame: PoseFrame | null = null;
    for (let i = frames.length - 1; i >= 0; i--) {
      if (getHip(frames[i].keypoints) !== null) {
        lastFrame = frames[i];
        break;
      }
    }
    if (!firstFrame || !lastFrame) return Math.round(duration * 100) / 100;
    return Math.max(
      0.1,
      Math.round((lastFrame.time - firstFrame.time) * 100) / 100,
    );
  }

  if (eventType === "broad-jump") {
    const baselineXs = frames
      .slice(0, baselineCount)
      .map((f) => getHip(f.keypoints)?.x)
      .filter((x): x is number => x !== undefined);
    if (!baselineXs.length) return 0;
    const baselineX = baselineXs.reduce((a, b) => a + b, 0) / baselineXs.length;
    const maxXDiff = frames.reduce((max, f) => {
      const hip = getHip(f.keypoints);
      return hip ? Math.max(max, Math.abs(hip.x - baselineX)) : max;
    }, 0);
    return Math.max(0, Math.round((maxXDiff / videoW) * 150));
  }

  if (eventType === "reaction") {
    const baselineHips = frames
      .slice(0, baselineCount)
      .map((f) => getHip(f.keypoints))
      .filter((h): h is HipPoint => h !== null);
    if (!baselineHips.length || !frames[0]) return 0;
    const baselineY =
      baselineHips.reduce((s, h) => s + h.y, 0) / baselineHips.length;
    const baselineX =
      baselineHips.reduce((s, h) => s + h.x, 0) / baselineHips.length;
    for (const frame of frames.slice(baselineCount)) {
      const hip = getHip(frame.keypoints);
      if (hip) {
        const dy = Math.abs(hip.y - baselineY);
        const dx = Math.abs(hip.x - baselineX);
        if (dy > videoH * 0.04 || dx > videoW * 0.04) {
          return Math.round((frame.time - frames[0].time) * 1000);
        }
      }
    }
    return Math.round(duration * 1000);
  }

  return 0;
}

interface Props {
  videoSrc: string;
  eventType: EventType;
  onComplete: (value: number, unit: string) => void;
  onCancel: () => void;
}

export function VideoAnalyzer({
  videoSrc,
  eventType,
  onComplete,
  onCancel,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cancelledRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState("Loading AI model...");
  const [error, setError] = useState<string | null>(null);

  const config = EVENT_CONFIG[eventType];
  const configUnitRef = useRef(config.unit);
  configUnitRef.current = config.unit;

  useEffect(() => {
    cancelledRef.current = false;
    let detector: any = null;

    const run = async () => {
      try {
        setStatusMsg("Loading AI model...");
        setProgress(5);
        await ensureTFLoaded();
        await window.tf?.ready();

        if (cancelledRef.current) return;

        detector = await window.poseDetection?.createDetector(
          window.poseDetection?.SupportedModels?.MoveNet,
          {
            modelType:
              window.poseDetection?.movenet?.modelType?.SINGLEPOSE_LIGHTNING,
          },
        );

        if (cancelledRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas) return;

        setStatusMsg("Loading video...");
        setProgress(12);

        await new Promise<void>((resolve, reject) => {
          if (video.readyState >= 1) {
            resolve();
            return;
          }
          video.onloadedmetadata = () => resolve();
          video.onerror = () => reject(new Error("Video failed to load"));
          setTimeout(() => reject(new Error("Video load timeout")), 15000);
        });

        if (cancelledRef.current) return;

        const duration = video.duration;
        if (!duration || Number.isNaN(duration) || !Number.isFinite(duration)) {
          throw new Error("Could not read video duration.");
        }

        const targetFrames = Math.min(
          100,
          Math.max(20, Math.floor(duration * 12)),
        );
        const frameStep = duration / targetFrames;
        const poseData: PoseFrame[] = [];

        setStatusMsg("Analyzing video frames...");

        for (let i = 0; i < targetFrames; i++) {
          if (cancelledRef.current) return;

          const time = i * frameStep;
          video.currentTime = time;

          await new Promise<void>((resolve) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              resolve();
            };
            video.addEventListener("seeked", onSeeked);
          });

          if (cancelledRef.current) return;

          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          const ctx = canvas.getContext("2d");
          if (ctx) ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          try {
            if (detector) {
              const poses = await detector.estimatePoses(canvas);
              if (poses?.length > 0) {
                poseData.push({ time, keypoints: poses[0].keypoints });
              }
            }
          } catch {
            // skip frame
          }

          setProgress(12 + Math.round((i / targetFrames) * 78));
        }

        if (cancelledRef.current) return;

        setStatusMsg("Computing measurement...");
        setProgress(93);

        const result = computeMeasurement(
          eventType,
          poseData,
          duration,
          video.videoWidth || 640,
          video.videoHeight || 480,
        );

        setProgress(100);
        setStatusMsg("Done!");

        if (!cancelledRef.current) {
          setTimeout(() => {
            if (!cancelledRef.current)
              onCompleteRef.current(result, configUnitRef.current);
          }, 600);
        }
      } catch (e: any) {
        if (!cancelledRef.current) setError(e.message ?? "Analysis failed");
      } finally {
        try {
          detector?.dispose?.();
        } catch {
          /**/
        }
      }
    };

    run();

    return () => {
      cancelledRef.current = true;
    };
  }, [eventType]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col items-center justify-center h-full gap-6 p-8"
    >
      {/* Hidden processing elements */}
      <video
        ref={videoRef}
        src={videoSrc}
        className="hidden"
        muted
        playsInline
        crossOrigin="anonymous"
        preload="metadata"
      />
      <canvas ref={canvasRef} className="hidden" />

      {error ? (
        <div
          className="w-full max-w-sm text-center"
          data-ocid="video_analyzer.error_state"
        >
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-destructive"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <p className="text-sm font-semibold mb-1">Analysis Failed</p>
          <p className="text-xs text-muted-foreground mb-6">{error}</p>
          <button
            type="button"
            data-ocid="video_analyzer.cancel_button"
            onClick={onCancel}
            className="text-sm text-primary font-medium active:scale-95 transition-transform"
          >
            Go Back
          </button>
        </div>
      ) : (
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl" aria-hidden="true">
                {config.icon}
              </span>
            </div>
            <p className="text-sm font-semibold">{config.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Analyzing your video with AI
            </p>
          </div>

          <div className="space-y-2" data-ocid="video_analyzer.loading_state">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{statusMsg}</span>
              <span className="font-mono font-semibold text-primary tabular-nums">
                {progress}%
              </span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>

          <button
            type="button"
            data-ocid="video_analyzer.cancel_button"
            onClick={() => {
              cancelledRef.current = true;
              onCancel();
            }}
            className="mt-10 w-full text-sm text-muted-foreground active:scale-95 transition-transform"
          >
            Cancel
          </button>
        </div>
      )}
    </motion.div>
  );
}
