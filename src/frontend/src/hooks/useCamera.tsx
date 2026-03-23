import { useCallback, useEffect, useRef, useState } from "react";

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

let tfScriptsLoaded = false;
let tfScriptsLoading = false;
let tfLoadCallbacks: (() => void)[] = [];

function loadTFScripts(): Promise<void> {
  if (tfScriptsLoaded) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (tfScriptsLoading) {
      tfLoadCallbacks.push(resolve);
      return;
    }
    tfScriptsLoading = true;
    const loadNext = (index: number) => {
      if (index >= TFJS_SCRIPTS.length) {
        tfScriptsLoaded = true;
        tfScriptsLoading = false;
        resolve();
        for (const cb of tfLoadCallbacks) cb();
        tfLoadCallbacks = [];
        return;
      }
      const script = document.createElement("script");
      script.src = TFJS_SCRIPTS[index];
      script.async = false;
      script.onload = () => loadNext(index + 1);
      script.onerror = () =>
        reject(new Error(`Failed to load TF script: ${TFJS_SCRIPTS[index]}`));
      document.head.appendChild(script);
    };
    loadNext(0);
  });
}

export interface PoseKeypoint {
  x: number;
  y: number;
  score: number;
  name: string;
}

export interface DetectedPose {
  keypoints: PoseKeypoint[];
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const animFrameRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [tfReady, setTfReady] = useState(false);
  const [tfLoading, setTfLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [latestPose, setLatestPose] = useState<DetectedPose | null>(null);

  const loadTF = useCallback(async () => {
    if (tfReady || tfLoading) return;
    setTfLoading(true);
    try {
      await loadTFScripts();
      await window.tf?.ready();
      const detector = await window.poseDetection?.createDetector(
        window.poseDetection?.SupportedModels?.MoveNet,
        {
          modelType:
            window.poseDetection?.movenet?.modelType?.SINGLEPOSE_LIGHTNING,
        },
      );
      detectorRef.current = detector;
      setTfReady(true);
    } catch (e) {
      console.warn("TF.js failed to load:", e);
      setTfReady(false);
    } finally {
      setTfLoading(false);
    }
  }, [tfReady, tfLoading]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      loadTF();
    } catch (e: any) {
      if (e.name === "NotAllowedError") {
        setCameraError(
          "Camera access denied. Please allow camera permissions and try again.",
        );
      } else if (e.name === "NotFoundError") {
        setCameraError("No camera found on this device.");
      } else {
        setCameraError(`Could not access camera: ${e.message}`);
      }
    }
  }, [loadTF]);

  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    const tracks = streamRef.current?.getTracks() ?? [];
    for (const t of tracks) t.stop();
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setLatestPose(null);
  }, []);

  const getPoses = useCallback(async (): Promise<DetectedPose | null> => {
    if (!detectorRef.current || !videoRef.current) return null;
    const video = videoRef.current;
    if (video.readyState < 2) return null;
    try {
      const poses = await detectorRef.current.estimatePoses(video);
      if (poses && poses.length > 0) {
        const pose: DetectedPose = { keypoints: poses[0].keypoints };
        setLatestPose(pose);
        return pose;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const drawPose = useCallback((pose: DetectedPose | null) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!pose) return;

    const CONNECTIONS = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [5, 6],
      [5, 7],
      [7, 9],
      [6, 8],
      [8, 10],
      [5, 11],
      [6, 12],
      [11, 12],
      [11, 13],
      [13, 15],
      [12, 14],
      [14, 16],
    ];

    ctx.strokeStyle = "rgba(37, 99, 235, 0.8)";
    ctx.lineWidth = 2;
    for (const [a, b] of CONNECTIONS) {
      const kpA = pose.keypoints[a];
      const kpB = pose.keypoints[b];
      if (kpA && kpB && (kpA.score ?? 0) > 0.3 && (kpB.score ?? 0) > 0.3) {
        ctx.beginPath();
        ctx.moveTo(kpA.x, kpA.y);
        ctx.lineTo(kpB.x, kpB.y);
        ctx.stroke();
      }
    }

    for (const kp of pose.keypoints) {
      if ((kp.score ?? 0) > 0.3) {
        ctx.beginPath();
        ctx.arc(kp.x, kp.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(37, 99, 235, 1)";
        ctx.fill();
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    cameraActive,
    tfReady,
    tfLoading,
    cameraError,
    latestPose,
    startCamera,
    stopCamera,
    getPoses,
    drawPose,
  };
}
