import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCamera } from "../hooks/useCamera";
import { EVENT_CONFIG } from "../types";
import type { EventType } from "../types";
import { VideoAnalyzer } from "./VideoAnalyzer";

type MeasurePhase =
  | "idle"
  | "starting"
  | "calibrating"
  | "waiting"
  | "measuring"
  | "complete"
  | "saving"
  | "saved";

type VideoMode = "none" | "analyzing";
type RecordingState = "idle" | "recording";

interface Props {
  eventType: EventType;
  onSave: (value: number, unit: string) => void;
  onClose: () => void;
}

export function MeasureEvent({ eventType, onSave, onClose }: Props) {
  const {
    videoRef,
    canvasRef,
    cameraActive,
    tfReady,
    tfLoading,
    cameraError,
    startCamera,
    stopCamera,
    getPoses,
    drawPose,
  } = useCamera();

  const [phase, setPhase] = useState<MeasurePhase>("idle");
  const [countdown, setCountdown] = useState(3);
  const [result, setResult] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [reactionLight, setReactionLight] = useState<
    "waiting" | "ready" | "go" | "done"
  >("waiting");
  const [elapsedTime, setElapsedTime] = useState(0);

  // Video upload / recording state
  const [videoMode, setVideoMode] = useState<VideoMode>("none");
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [recordingElapsed, setRecordingElapsed] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingStartRef = useRef<number>(0);
  const videoSrcRef = useRef<string | null>(null);

  const phaseRef = useRef<MeasurePhase>("idle");
  const loopRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const baselineYRef = useRef<number | null>(null);
  const peakYRef = useRef<number | null>(null);
  const prevFrameRef = useRef<ImageData | null>(null);
  const reactionStartRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const broadStartXRef = useRef<number | null>(null);

  phaseRef.current = phase;

  const config = EVENT_CONFIG[eventType];

  const cleanup = useCallback(() => {
    if (loopRef.current) {
      cancelAnimationFrame(loopRef.current);
      loopRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopCamera();
  }, [stopCamera]);

  const cleanupVideo = useCallback(() => {
    if (videoSrcRef.current) {
      URL.revokeObjectURL(videoSrcRef.current);
      videoSrcRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recordingStreamRef.current) {
      for (const track of recordingStreamRef.current.getTracks()) track.stop();
      recordingStreamRef.current = null;
    }
    recordingChunksRef.current = [];
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
      cleanupVideo();
    };
  }, [cleanup, cleanupVideo]);

  // ── File upload handler ──────────────────────────────────────────────────
  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (videoSrcRef.current) URL.revokeObjectURL(videoSrcRef.current);
      const url = URL.createObjectURL(file);
      videoSrcRef.current = url;
      setVideoSrc(url);
      setVideoMode("analyzing");
      // Reset input so same file can be re-selected
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [],
  );

  // ── Record video handlers ────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      recordingStreamRef.current = stream;
      const mr = new MediaRecorder(stream, {
        mimeType: getSupportedMimeType(),
      });
      recordingChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recordingChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, {
          type: mr.mimeType || "video/webm",
        });
        if (videoSrcRef.current) URL.revokeObjectURL(videoSrcRef.current);
        const url = URL.createObjectURL(blob);
        videoSrcRef.current = url;
        setVideoSrc(url);
        setRecordingState("idle");
        setVideoMode("analyzing");
        cleanupVideo();
      };
      mr.start(100);
      mediaRecorderRef.current = mr;
      recordingStartRef.current = Date.now();
      recordingTimerRef.current = setInterval(() => {
        setRecordingElapsed((Date.now() - recordingStartRef.current) / 1000);
      }, 100);
      setRecordingElapsed(0);
      setRecordingState("recording");
    } catch (e: any) {
      console.error("Could not start recording:", e);
    }
  }, [cleanupVideo]);

  const stopRecording = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    if (recordingStreamRef.current) {
      for (const track of recordingStreamRef.current.getTracks()) track.stop();
      recordingStreamRef.current = null;
    }
  }, []);

  // ── Video analysis complete ──────────────────────────────────────────────
  const handleVideoComplete = useCallback(
    (value: number, unit: string) => {
      setResult(value);
      setVideoMode("none");
      setVideoSrc(null);
      // Auto-save: jump straight to "saving" → "saved"
      setPhase("saving");
      setTimeout(() => {
        onSave(value, unit);
        setPhase("saved");
      }, 500);
    },
    [onSave],
  );

  const handleVideoCancel = useCallback(() => {
    setVideoMode("none");
    setVideoSrc(null);
    if (videoSrcRef.current) {
      URL.revokeObjectURL(videoSrcRef.current);
      videoSrcRef.current = null;
    }
  }, []);

  // ── Motion score (for reaction detection) ───────────────────────────────
  const getMotionScore = useCallback((): number => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return 0;
    const tmpCanvas = document.createElement("canvas");
    tmpCanvas.width = 80;
    tmpCanvas.height = 60;
    const ctx = tmpCanvas.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(video, 0, 0, 80, 60);
    const currentFrame = ctx.getImageData(0, 0, 80, 60);
    if (!prevFrameRef.current) {
      prevFrameRef.current = currentFrame;
      return 0;
    }
    let diff = 0;
    for (let i = 0; i < currentFrame.data.length; i += 4) {
      diff += Math.abs(currentFrame.data[i] - prevFrameRef.current.data[i]);
    }
    prevFrameRef.current = currentFrame;
    return diff / (80 * 60);
  }, [videoRef, canvasRef]);

  const startMeasurement = useCallback(async () => {
    setPhase("starting");
    setStatusMsg("Starting camera...");
    await startCamera();

    if (eventType === "sprint") {
      setPhase("waiting");
      setStatusMsg("Move into frame and get ready...");
      let cd = 3;
      setCountdown(3);
      const cdInterval = setInterval(() => {
        cd -= 1;
        setCountdown(cd);
        if (cd <= 0) {
          clearInterval(cdInterval);
          setPhase("measuring");
          setStatusMsg("Sprint! Tap STOP when done.");
          startTimeRef.current = Date.now();
          timerRef.current = setInterval(() => {
            setElapsedTime((Date.now() - startTimeRef.current) / 1000);
          }, 50);
        }
      }, 1000);
    } else if (eventType === "high-jump") {
      setPhase("calibrating");
      setStatusMsg("Stand still — calibrating baseline...");
      const calStart = Date.now();
      let sumY = 0;
      let count = 0;
      const calLoop = async () => {
        if (phaseRef.current !== "calibrating") return;
        const pose = await getPoses();
        if (pose) {
          drawPose(pose);
          const hip = pose.keypoints[11] ?? pose.keypoints[12];
          if (hip && (hip.score ?? 0) > 0.3) {
            sumY += hip.y;
            count++;
          }
        }
        if (Date.now() - calStart < 2500) {
          loopRef.current = requestAnimationFrame(calLoop);
        } else {
          baselineYRef.current = count > 0 ? sumY / count : null;
          peakYRef.current = baselineYRef.current;
          setPhase("measuring");
          setStatusMsg("Jump now!");
          const measureLoop = async () => {
            if (phaseRef.current !== "measuring") return;
            const pose = await getPoses();
            if (pose) {
              drawPose(pose);
              const hip = pose.keypoints[11] ?? pose.keypoints[12];
              if (hip && (hip.score ?? 0) > 0.3) {
                if (peakYRef.current === null || hip.y < peakYRef.current)
                  peakYRef.current = hip.y;
              }
            }
            loopRef.current = requestAnimationFrame(measureLoop);
          };
          loopRef.current = requestAnimationFrame(measureLoop);
        }
      };
      loopRef.current = requestAnimationFrame(calLoop);
    } else if (eventType === "reaction") {
      setReactionLight("ready");
      setPhase("waiting");
      setStatusMsg("Watch for the green signal...");
      const delay = 1000 + Math.random() * 3000;
      setTimeout(() => {
        if (phaseRef.current !== "waiting") return;
        setReactionLight("go");
        reactionStartRef.current = Date.now();
        setPhase("measuring");
        setStatusMsg("Move!");
        prevFrameRef.current = null;
        const reactLoop = async () => {
          if (phaseRef.current !== "measuring") return;
          const motion = getMotionScore();
          if (motion > 8 && reactionStartRef.current !== null) {
            const reactionMs = Date.now() - reactionStartRef.current;
            setResult(reactionMs);
            setReactionLight("done");
            setPhase("complete");
            setStatusMsg("");
            if (loopRef.current) {
              cancelAnimationFrame(loopRef.current);
              loopRef.current = null;
            }
            return;
          }
          loopRef.current = requestAnimationFrame(reactLoop);
        };
        loopRef.current = requestAnimationFrame(reactLoop);
      }, delay);
    } else if (eventType === "broad-jump") {
      setPhase("calibrating");
      setStatusMsg("Stand at starting position — calibrating...");
      const calStart = Date.now();
      let sumX = 0;
      let count = 0;
      const calLoop = async () => {
        if (phaseRef.current !== "calibrating") return;
        const pose = await getPoses();
        if (pose) {
          drawPose(pose);
          const hip = pose.keypoints[11] ?? pose.keypoints[12];
          if (hip && (hip.score ?? 0) > 0.3) {
            sumX += hip.x;
            count++;
          }
        }
        if (Date.now() - calStart < 2500) {
          loopRef.current = requestAnimationFrame(calLoop);
        } else {
          broadStartXRef.current = count > 0 ? sumX / count : null;
          setPhase("measuring");
          setStatusMsg("Jump! We'll detect your landing.");
          const measureLoop = async () => {
            if (phaseRef.current !== "measuring") return;
            const pose = await getPoses();
            if (pose) drawPose(pose);
            loopRef.current = requestAnimationFrame(measureLoop);
          };
          loopRef.current = requestAnimationFrame(measureLoop);
        }
      };
      loopRef.current = requestAnimationFrame(calLoop);
    }
  }, [eventType, startCamera, getPoses, drawPose, getMotionScore]);

  const stopMeasurement = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (loopRef.current) {
      cancelAnimationFrame(loopRef.current);
      loopRef.current = null;
    }

    if (eventType === "sprint") {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      setResult(Math.round(elapsed * 100) / 100);
      setPhase("complete");
      setStatusMsg("");
    } else if (eventType === "high-jump") {
      const baseline = baselineYRef.current;
      const peak = peakYRef.current;
      const video = videoRef.current;
      if (baseline !== null && peak !== null && video) {
        const pixelDiff = baseline - peak;
        const videoH = video.videoHeight || 480;
        const heightCm = Math.round((pixelDiff / videoH) * 200);
        setResult(Math.max(0, heightCm));
      } else {
        setResult(0);
      }
      setPhase("complete");
      setStatusMsg("");
    } else if (eventType === "broad-jump") {
      setPhase("measuring");
      setStatusMsg("Now stand at landing position for 2s...");
      let sumX = 0;
      let count = 0;
      const landStart = Date.now();
      const landLoop = async () => {
        const pose = await getPoses();
        if (pose) {
          drawPose(pose);
          const hip = pose.keypoints[11] ?? pose.keypoints[12];
          if (hip && (hip.score ?? 0) > 0.3) {
            sumX += hip.x;
            count++;
          }
        }
        if (Date.now() - landStart < 2000) {
          loopRef.current = requestAnimationFrame(landLoop);
        } else {
          const landX = count > 0 ? sumX / count : null;
          const startX = broadStartXRef.current;
          const video = videoRef.current;
          if (landX !== null && startX !== null && video) {
            const pixelDiff = Math.abs(landX - startX);
            const videoW = video.videoWidth || 640;
            const distCm = Math.round((pixelDiff / videoW) * 150);
            setResult(Math.max(0, distCm));
          } else {
            setResult(0);
          }
          setPhase("complete");
          setStatusMsg("");
        }
      };
      loopRef.current = requestAnimationFrame(landLoop);
    }
  }, [eventType, videoRef, getPoses, drawPose]);

  const handleSave = useCallback(() => {
    if (result === null) return;
    setPhase("saving");
    setTimeout(() => {
      onSave(result, config.unit);
      setPhase("saved");
    }, 600);
  }, [result, config.unit, onSave]);

  const handleRetry = useCallback(() => {
    cleanup();
    cleanupVideo();
    setPhase("idle");
    setResult(null);
    setStatusMsg("");
    setReactionLight("waiting");
    setElapsedTime(0);
    setVideoMode("none");
    setVideoSrc(null);
    setRecordingState("idle");
    setRecordingElapsed(0);
    baselineYRef.current = null;
    peakYRef.current = null;
    prevFrameRef.current = null;
    reactionStartRef.current = null;
    broadStartXRef.current = null;
  }, [cleanup, cleanupVideo]);

  // ── Render: camera error ─────────────────────────────────────────────────
  if (cameraError && videoMode === "none" && recordingState === "idle") {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <svg
            aria-hidden="true"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-destructive"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <p className="text-sm text-muted-foreground">{cameraError}</p>
        <button
          type="button"
          data-ocid="measure.close_button"
          onClick={onClose}
          className="text-sm text-primary font-medium active:scale-95 transition-transform"
        >
          Go Back
        </button>
      </div>
    );
  }

  // ── Render: video analysis in progress ──────────────────────────────────
  if (videoMode === "analyzing" && videoSrc) {
    return (
      <VideoAnalyzer
        videoSrc={videoSrc}
        eventType={eventType}
        onComplete={handleVideoComplete}
        onCancel={handleVideoCancel}
      />
    );
  }

  // ── Render: result / save screens ────────────────────────────────────────
  if (phase === "complete" || phase === "saving" || phase === "saved") {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col items-center justify-center h-full gap-6 p-8"
      >
        <div className="text-center">
          <p className="text-sm font-medium text-muted-foreground mb-1">
            {config.label}
          </p>
          <div className="result-pop flex items-baseline gap-2 justify-center">
            <span className="text-7xl font-bold tabular-nums tracking-tight">
              {result !== null
                ? config.unit === "s"
                  ? result.toFixed(2)
                  : result
                : "—"}
            </span>
            <span className="text-2xl text-muted-foreground font-medium">
              {config.unit}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 w-full max-w-xs">
          {phase !== "saved" ? (
            <button
              type="button"
              data-ocid="measure.save_button"
              onClick={handleSave}
              disabled={phase === "saving"}
              className="w-full h-12 bg-primary text-primary-foreground rounded-lg font-semibold text-sm active:scale-95 transition-all disabled:opacity-60"
            >
              {phase === "saving" ? "Saving..." : "Save Result"}
            </button>
          ) : (
            <div
              data-ocid="measure.success_state"
              className="w-full h-12 bg-accent rounded-lg flex items-center justify-center gap-2 text-accent-foreground font-semibold text-sm"
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Saved!
            </div>
          )}
          <button
            type="button"
            data-ocid="measure.retry_button"
            onClick={handleRetry}
            className="w-full h-12 border border-border rounded-lg font-medium text-sm text-foreground active:scale-95 transition-transform"
          >
            Try Again
          </button>
          <button
            type="button"
            data-ocid="measure.close_button"
            onClick={onClose}
            className="text-sm text-muted-foreground active:scale-95 transition-transform"
          >
            Done
          </button>
        </div>
      </motion.div>
    );
  }

  // ── Render: recording UI ─────────────────────────────────────────────────
  if (recordingState === "recording") {
    const mins = Math.floor(recordingElapsed / 60);
    const secs = (recordingElapsed % 60).toFixed(1);
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex flex-col items-center justify-center h-full gap-8 p-8"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-4 h-4 rounded-full bg-destructive" />
            <div className="absolute inset-0 rounded-full bg-destructive animate-ping opacity-75" />
          </div>
          <p className="text-xs font-semibold text-destructive uppercase tracking-wider">
            Recording
          </p>
          <p className="text-4xl font-mono font-bold tabular-nums">
            {mins > 0 ? `${mins}:` : ""}
            {secs}s
          </p>
          <p className="text-xs text-muted-foreground text-center max-w-[200px]">
            Perform your {config.label.toLowerCase()}. Tap Stop when finished.
          </p>
        </div>

        <button
          type="button"
          data-ocid="measure.secondary_button"
          onClick={stopRecording}
          className="h-12 px-8 border-2 border-destructive text-destructive rounded-lg font-semibold text-sm active:scale-95 transition-transform"
        >
          Stop Recording
        </button>

        <button
          type="button"
          data-ocid="measure.cancel_button"
          onClick={() => {
            stopRecording();
            setRecordingState("idle");
          }}
          className="text-sm text-muted-foreground active:scale-95 transition-transform"
        >
          Cancel
        </button>
      </motion.div>
    );
  }

  // ── Render: main camera + idle UI ────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFileChange}
        data-ocid="measure.upload_button"
      />

      <div
        className="relative flex-1 bg-black overflow-hidden"
        style={{ minHeight: 280 }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
          style={{ pointerEvents: "none" }}
        />

        {eventType === "reaction" &&
          (phase === "waiting" || phase === "measuring") && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className={`w-32 h-32 rounded-full transition-colors duration-200 ${
                  reactionLight === "ready"
                    ? "bg-red-500 shadow-[0_0_40px_rgba(239,68,68,0.8)]"
                    : reactionLight === "go"
                      ? "bg-green-400 shadow-[0_0_40px_rgba(74,222,128,0.8)]"
                      : "bg-gray-600"
                }`}
              />
            </div>
          )}

        {eventType === "sprint" && phase === "measuring" && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full font-mono text-2xl font-bold">
            {elapsedTime.toFixed(2)}s
          </div>
        )}

        {eventType === "sprint" && phase === "waiting" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-white text-8xl font-bold drop-shadow-lg">
              {countdown > 0 ? countdown : "GO!"}
            </div>
          </div>
        )}

        {phase === "idle" && !cameraActive && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <p className="text-white/60 text-xs">Camera inactive</p>
          </div>
        )}

        {tfLoading && (
          <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
            Loading AI...
          </div>
        )}
        {cameraActive && !tfLoading && tfReady && (
          <div className="absolute top-3 right-3 bg-primary/80 text-white text-xs px-2 py-1 rounded-full">
            AI Active
          </div>
        )}
        {cameraActive && !tfLoading && !tfReady && (
          <div className="absolute top-3 right-3 bg-gray-600/70 text-white text-xs px-2 py-1 rounded-full">
            Manual Mode
          </div>
        )}
      </div>

      <div className="bg-card p-4 flex flex-col gap-3">
        {statusMsg ? (
          <p className="text-sm text-muted-foreground text-center">
            {statusMsg}
          </p>
        ) : null}

        {(phase === "calibrating" || phase === "waiting") &&
          eventType !== "sprint" && (
            <div
              data-ocid="measure.loading_state"
              className="flex items-center justify-center gap-2"
            >
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-muted-foreground">
                {statusMsg || "Processing..."}
              </span>
            </div>
          )}

        {phase === "idle" && (
          <AnimatePresence mode="wait">
            <motion.div
              key="idle-buttons"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-2"
            >
              {/* Primary: live camera */}
              <button
                type="button"
                data-ocid="measure.primary_button"
                onClick={startMeasurement}
                className="h-12 bg-primary text-primary-foreground rounded-lg font-semibold text-sm active:scale-95 transition-transform"
              >
                Start {config.label}
              </button>

              {/* Secondary options row */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-ocid="measure.upload_button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-11 flex items-center justify-center gap-2 border border-border rounded-lg text-xs font-medium text-foreground active:scale-95 transition-transform hover:border-primary/40"
                >
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Upload Video
                </button>

                <button
                  type="button"
                  data-ocid="measure.secondary_button"
                  onClick={startRecording}
                  className="h-11 flex items-center justify-center gap-2 border border-border rounded-lg text-xs font-medium text-foreground active:scale-95 transition-transform hover:border-primary/40"
                >
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                  Record Video
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {phase === "starting" && (
          <div className="h-12 flex items-center justify-center gap-2 text-muted-foreground">
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">Starting camera...</span>
          </div>
        )}

        {(phase === "measuring" || phase === "calibrating") &&
          eventType !== "reaction" && (
            <button
              type="button"
              data-ocid="measure.secondary_button"
              onClick={stopMeasurement}
              className="h-12 border-2 border-destructive text-destructive rounded-lg font-semibold text-sm active:scale-95 transition-transform"
            >
              {eventType === "sprint"
                ? "Stop Timer"
                : eventType === "broad-jump" && phase === "measuring"
                  ? "Mark Landing"
                  : "Finish"}
            </button>
          )}

        <button
          type="button"
          data-ocid="measure.cancel_button"
          onClick={onClose}
          className="text-sm text-muted-foreground active:scale-95 transition-transform"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function getSupportedMimeType(): string {
  const types = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}
