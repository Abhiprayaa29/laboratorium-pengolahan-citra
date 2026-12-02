import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ImageStats, StepExecutionResult } from '../types';
import {
  Upload,
  ZoomIn,
  ZoomOut,
  Download,
  RotateCcw,
  Sparkles,
  SplitSquareVertical,
  ImageIcon,
  Columns,
  Camera,
  VideoOff,
  Aperture,
} from 'lucide-react';
import {
  generateSampleBinaryImage,
  loadSampleColorImage,
} from '../utils/sampleImages';

interface ImageWorkspaceProps {
  originalImageBase64: string | null;
  processedImageBase64: string | null;
  selectedStageResult: StepExecutionResult | null;
  imageStats: ImageStats | null;
  isProcessing: boolean;
  isCameraActive: boolean;
  hasEnabledSteps: boolean;
  onImageSelected: (base64: string) => void;
  onCameraFrame: (base64: string) => Promise<void>;
  onCameraStateChange: (active: boolean) => void;
  onCameraError: (message: string) => void;
  onDownloadFinal: (format: 'png' | 'jpg') => void;
  onResetOriginal: () => void;
}

export const ImageWorkspace: React.FC<ImageWorkspaceProps> = ({
  originalImageBase64,
  processedImageBase64,
  selectedStageResult,
  imageStats,
  isProcessing,
  isCameraActive,
  hasEnabledSteps,
  onImageSelected,
  onCameraFrame,
  onCameraStateChange,
  onCameraError,
  onDownloadFinal,
  onResetOriginal,
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'sideBySide' | 'processedOnly'>('split');
  const [splitPos, setSplitPos] = useState<number>(50); // percentage 0-100
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number }>({ width: 400, height: 300 });
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const splitBoxRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number }>({ x: 0, y: 0, origX: 0, origY: 0 });
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraLoopActiveRef = useRef<boolean>(false);
  const loopTimerRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const isTickRunningRef = useRef<boolean>(false);
  const hasEnabledStepsRef = useRef<boolean>(hasEnabledSteps);
  const onCameraFrameRef = useRef(onCameraFrame);

  useEffect(() => {
    if (imageStats?.width && imageStats?.height) {
      setNaturalSize({ width: imageStats.width, height: imageStats.height });
    }
  }, [imageStats?.width, imageStats?.height]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [originalImageBase64, isCameraActive]);

  // Compute Auto-Fit scale & exact rendered dimensions
  const fitScale = React.useMemo(() => {
    if (stageSize.width <= 0 || stageSize.height <= 0 || naturalSize.width <= 0 || naturalSize.height <= 0) {
      return 1;
    }
    const padX = 24;
    const padY = 24;
    return Math.min(
      (stageSize.width - padX) / naturalSize.width,
      (stageSize.height - padY) / naturalSize.height
    );
  }, [stageSize, naturalSize]);

  const effectiveScale = zoomMode === 'fit' ? fitScale : zoomLevel;
  const renderedWidth = Math.max(120, Math.round(naturalSize.width * effectiveScale));
  const renderedHeight = Math.max(90, Math.round(naturalSize.height * effectiveScale));

  useEffect(() => {
    onCameraFrameRef.current = onCameraFrame;
  }, [onCameraFrame]);

  useEffect(() => {
    hasEnabledStepsRef.current = hasEnabledSteps;
  }, [hasEnabledSteps]);

  const attachVideoStream = useCallback((el: HTMLVideoElement | null) => {
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  // Active processed image: either selected stage intermediate result or final output
  const activeProcessed = selectedStageResult?.image_base64 || processedImageBase64;

  const clearScheduledLoop = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    cameraLoopActiveRef.current = false;
    clearScheduledLoop();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStartingCamera(false);
    onCameraStateChange(false);
  }, [clearScheduledLoop, onCameraStateChange]);

  const captureVideoFrameBase64 = useCallback((maxWidth = 400, quality = 0.72): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const targetW = Math.max(1, Math.round(video.videoWidth * scale));
    const targetH = Math.max(1, Math.round(video.videoHeight * scale));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Mirror horizontally for natural webcam orientation
    ctx.save();
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.restore();

    return canvas.toDataURL('image/jpeg', quality);
  }, []);

  const runCameraLoop = useCallback(() => {
    const tick = async () => {
      if (!cameraLoopActiveRef.current || isTickRunningRef.current) return;
      isTickRunningRef.current = true;

      const activeSteps = hasEnabledStepsRef.current;
      const frameBase64 = activeSteps
        ? captureVideoFrameBase64(400, 0.72)
        : captureVideoFrameBase64(320, 0.65);

      if (frameBase64) {
        try {
          await onCameraFrameRef.current(frameBase64);
        } catch {
          // Error handled by parent; keep camera loop alive
        }
      }

      isTickRunningRef.current = false;
      if (!cameraLoopActiveRef.current) return;

      clearScheduledLoop();
      if (hasEnabledStepsRef.current) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          void tick();
        });
      } else {
        // Native <video> renders smoothly at 60 FPS; only sample periodically for histogram stats
        loopTimerRef.current = window.setTimeout(() => {
          void tick();
        }, 700);
      }
    };

    clearScheduledLoop();
    void tick();
  }, [captureVideoFrameBase64, clearScheduledLoop]);

  // Immediately wake up processing loop when user enables/adds a pipeline step while camera is live
  useEffect(() => {
    if (isCameraActive && hasEnabledSteps && !isTickRunningRef.current) {
      runCameraLoop();
    }
  }, [isCameraActive, hasEnabledSteps, runCameraLoop]);

  const startCamera = useCallback(async () => {
    if (isCameraActive || isStartingCamera) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onCameraError('Browser Anda tidak mendukung akses kamera (getUserMedia) atau konteks tidak aman (gunakan localhost/HTTPS).');
      return;
    }

    setIsStartingCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        setIsStartingCamera(false);
        return;
      }

      video.srcObject = stream;
      await video.play();

      cameraLoopActiveRef.current = true;
      setIsStartingCamera(false);
      onCameraStateChange(true);
      runCameraLoop();
    } catch (err: any) {
      stopCamera();
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        onCameraError('Izin akses kamera ditolak oleh pengguna/browser.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        onCameraError('Perangkat webcam tidak ditemukan pada komputer Anda.');
      } else {
        onCameraError(`Gagal membuka kamera: ${err?.message || 'Perangkat tidak tersedia.'}`);
      }
    }
  }, [isCameraActive, isStartingCamera, onCameraError, onCameraStateChange, runCameraLoop, stopCamera]);

  const handleCaptureSnapshot = () => {
    const snapshot = captureVideoFrameBase64(1280, 0.95);
    stopCamera();
    if (snapshot) {
      onImageSelected(snapshot);
    }
  };

  useEffect(() => {
    return () => {
      cameraLoopActiveRef.current = false;
      clearScheduledLoop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [clearScheduledLoop]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (isCameraActive) stopCamera();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onImageSelected(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      if (isCameraActive) stopCamera();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onImageSelected(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Slider dragging logic for Before/After split
  const handleMouseMove = (e: MouseEvent) => {
    const targetEl = splitBoxRef.current || containerRef.current;
    if (!isDraggingSlider || !targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const percent = Math.max(2, Math.min(98, (offsetX / rect.width) * 100));
    setSplitPos(percent);
  };

  const handleMouseUp = () => {
    setIsDraggingSlider(false);
  };

  useEffect(() => {
    if (isDraggingSlider) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingSlider]);

  // Pan dragging logic when zoomed
  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      setPanOffset({
        x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
      });
    };
    const onUp = () => setIsPanning(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (!originalImageBase64 && !isCameraActive) return;
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    const base = zoomMode === 'fit' ? fitScale : zoomLevel;
    const next = Math.max(0.25, Math.min(4.0, Number((base + delta).toFixed(2))));
    setZoomMode('manual');
    setZoomLevel(next);
  };

  return (
    <div className="bg-[#0B0D10] flex flex-col h-full overflow-hidden">
      {/* Hidden video & canvas elements for realtime webcam capture */}
      <video ref={videoRef} className="hidden" playsInline muted autoPlay />
      <canvas ref={canvasRef} className="hidden" />
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
      />

      {/* Unified Optical Stage Toolbar */}
      <div className="px-4 py-2 border-b border-[#242832] bg-[#14171E] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        {/* Left: View Mode Toggles */}
        <div className="flex items-center gap-0.5 bg-[#0E1015] p-0.5 rounded border border-[#242832]">
          <button
            onClick={() => setViewMode('split')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'split'
                ? 'bg-[#F5B014] text-[#0B0D10] font-semibold'
                : 'text-[#8C95A4] hover:text-[#F3F5F8]'
            }`}
            title="Garis geser Before / After interaktif"
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span>Slider</span>
          </button>

          <button
            onClick={() => setViewMode('sideBySide')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'sideBySide'
                ? 'bg-[#F5B014] text-[#0B0D10] font-semibold'
                : 'text-[#8C95A4] hover:text-[#F3F5F8]'
            }`}
            title="Tampilkan citra asli dan hasil berdampingan"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Berdampingan</span>
          </button>

          <button
            onClick={() => setViewMode('processedOnly')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'processedOnly'
                ? 'bg-[#F5B014] text-[#0B0D10] font-semibold'
                : 'text-[#8C95A4] hover:text-[#F3F5F8]'
            }`}
            title="Lihat hanya citra hasil"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Hasil</span>
          </button>
        </div>

        {/* Right: Source, Camera, Zoom & Export */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Quick Source Switchers */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium text-[#E2E6EE] hover:bg-[#1E232D] border border-[#282D37] transition-colors cursor-pointer"
            title="Unggah gambar dari komputer"
          >
            <Upload className="w-3.5 h-3.5 text-[#F5B014]" />
            <span>Unggah</span>
          </button>

          <button
            onClick={() => {
              if (isCameraActive) stopCamera();
              onImageSelected(generateSampleBinaryImage());
            }}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#C7CDD8] hover:text-[#F3F5F8] hover:bg-[#1E232D] transition-colors cursor-pointer"
            title="Muat citra biner morfologi"
          >
            <span>Biner</span>
          </button>

          <button
            onClick={() => {
              if (isCameraActive) stopCamera();
              void loadSampleColorImage().then(onImageSelected);
            }}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#C7CDD8] hover:text-[#F3F5F8] hover:bg-[#1E232D] transition-colors cursor-pointer"
            title="Muat citra uji warna & pola standar"
          >
            <span>RGB</span>
          </button>

          <div className="h-4 w-px bg-[#242832] mx-0.5 hidden sm:block" />

          {/* Realtime Camera Controls */}
          {isCameraActive ? (
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#281319] text-rose-300 border border-rose-500/30 text-[11px] font-mono font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                LIVE
              </span>
              <button
                onClick={handleCaptureSnapshot}
                className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold text-[#0B0D10] bg-[#F5B014] hover:bg-[#FFC133] transition-colors cursor-pointer"
                title="Tangkap frame menjadi foto statis"
              >
                <Aperture className="w-3.5 h-3.5" />
                <span>Ambil Foto</span>
              </button>
              <button
                onClick={stopCamera}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-rose-300 bg-[#281319] hover:bg-rose-950 border border-rose-500/30 transition-colors cursor-pointer"
                title="Hentikan kamera"
              >
                <VideoOff className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => void startCamera()}
              disabled={isStartingCamera}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium text-[#E2E6EE] hover:bg-[#1E232D] border border-[#282D37] transition-colors disabled:opacity-50 cursor-pointer"
              title="Aktifkan kamera webcam realtime"
            >
              <Camera className="w-3.5 h-3.5 text-[#F5B014]" />
              <span>{isStartingCamera ? 'Membuka...' : 'Kamera'}</span>
            </button>
          )}

          {/* Zoom & Auto-Fit Controls */}
          <div className="flex items-center gap-0.5 bg-[#0E1015] p-0.5 rounded border border-[#242832] text-[#8C95A4]">
            <button
              onClick={() => {
                setZoomMode('fit');
                setPanOffset({ x: 0, y: 0 });
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                zoomMode === 'fit'
                  ? 'bg-[#F5B014] text-[#0B0D10] font-semibold'
                  : 'hover:text-[#F3F5F8]'
              }`}
              title="Auto Fit ke Viewport"
            >
              Fit
            </button>
            <button
              onClick={() => {
                setZoomMode('manual');
                setZoomLevel(1);
                setPanOffset({ x: 0, y: 0 });
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                zoomMode === 'manual' && zoomLevel === 1
                  ? 'bg-[#F5B014] text-[#0B0D10] font-semibold'
                  : 'hover:text-[#F3F5F8]'
              }`}
              title="Zoom 100% (1:1 Piksel Asli)"
            >
              100%
            </button>
            <button
              onClick={() => {
                setZoomMode('manual');
                setZoomLevel((z) => Math.max(0.25, Number(((zoomMode === 'fit' ? fitScale : z) - 0.25).toFixed(2))));
              }}
              className="p-1 hover:text-[#F3F5F8] rounded cursor-pointer border-l border-[#242832] ml-0.5"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-1 min-w-[42px] text-center text-[#E2E6EE]">
              {Math.round(effectiveScale * 100)}%
            </span>
            <button
              onClick={() => {
                setZoomMode('manual');
                setZoomLevel((z) => Math.min(4.0, Number(((zoomMode === 'fit' ? fitScale : z) + 0.25).toFixed(2))));
              }}
              className="p-1 hover:text-[#F3F5F8] rounded cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Export */}
          {activeProcessed && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onDownloadFinal('png')}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-medium text-[#E2E6EE] hover:bg-[#1E232D] border border-[#282D37] transition-colors cursor-pointer"
                title="Unduh PNG"
              >
                <Download className="w-3 h-3 text-[#F5B014]" />
                <span>PNG</span>
              </button>
              <button
                onClick={() => onDownloadFinal('jpg')}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-medium text-[#E2E6EE] hover:bg-[#1E232D] border border-[#282D37] transition-colors cursor-pointer"
                title="Unduh JPG"
              >
                <Download className="w-3 h-3 text-[#F5B014]" />
                <span>JPG</span>
              </button>
            </div>
          )}

          {/* Reset Image */}
          {(originalImageBase64 || isCameraActive) && (
            <button
              onClick={() => {
                if (isCameraActive) stopCamera();
                onResetOriginal();
              }}
              className="p-1 text-[#8C95A4] hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
              title="Kosongkan stage"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Optical Stage */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="flex-1 min-h-0 optical-stage-grid relative flex items-center justify-center p-4 overflow-hidden select-none"
      >
        {!originalImageBase64 && !isCameraActive ? (
          /* Full-Stage Optical Dropzone */
          <div className="max-w-lg w-full border border-dashed border-[#343A46] hover:border-[#F5B014]/70 rounded-md p-6 bg-[#14171E]/90 text-center transition-colors">
            <Upload className="w-7 h-7 mx-auto text-[#F5B014] mb-3" />
            <h3 className="font-semibold text-sm text-[#F3F5F8] mb-1">
              Muat Citra Uji atau Aktifkan Kamera
            </h3>
            <p className="text-xs text-[#8C95A4] mb-4 max-w-sm mx-auto leading-relaxed">
              Seret file PNG, JPG, atau WEBP ke panggung optik ini, atau pilih salah satu sampel praktikum.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded bg-[#F5B014] hover:bg-[#FFC133] text-[#0B0D10] text-xs font-semibold transition-colors cursor-pointer"
              >
                Pilih Citra dari Komputer
              </button>

              <button
                onClick={() => void startCamera()}
                disabled={isStartingCamera}
                className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#1E232D] hover:bg-[#262C38] text-[#F3F5F8] border border-[#343A46] text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#F5B014]" />
                <span>{isStartingCamera ? 'Menghubungkan...' : 'Live Kamera'}</span>
              </button>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[#242832] flex items-center justify-center gap-2 flex-wrap">
              <button
                onClick={() => onImageSelected(generateSampleBinaryImage())}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#101216] hover:bg-[#1E232D] border border-[#242832] text-[#C7CDD8] text-xs font-medium transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F5B014]" />
                <span>Sampel Biner Morfologi</span>
              </button>
              <button
                onClick={() => void loadSampleColorImage().then(onImageSelected)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#101216] hover:bg-[#1E232D] border border-[#242832] text-[#C7CDD8] text-xs font-medium transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F5B014]" />
                <span>Sampel Warna RGB</span>
              </button>
            </div>
          </div>
        ) : (
          /* Active Image Viewers */
          <div
            ref={containerRef}
            onWheel={handleWheelZoom}
            onMouseDown={(e) => {
              if (zoomMode === 'manual' && e.button === 0) {
                setIsPanning(true);
                panStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  origX: panOffset.x,
                  origY: panOffset.y,
                };
              }
            }}
            className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
              zoomMode === 'manual'
                ? isPanning
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : ''
            }`}
          >
            {/* View Mode: Split Comparison Slider */}
            {viewMode === 'split' && (
              <div
                ref={splitBoxRef}
                className="relative shrink-0 overflow-hidden border border-[#2C313C] bg-[#0B0D10]"
                style={{
                  width: `${renderedWidth}px`,
                  height: `${renderedHeight}px`,
                  transform: zoomMode === 'manual' ? `translate(${panOffset.x}px, ${panOffset.y}px)` : undefined,
                }}
              >
                {isCameraActive && !activeProcessed ? (
                  <video
                    ref={attachVideoStream}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain block pointer-events-none"
                    style={{ transform: 'scaleX(-1)' }}
                  />
                ) : (
                  <img
                    src={activeProcessed || originalImageBase64 || ''}
                    alt="Processed Stage"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth > 0 && img.naturalHeight > 0 && !imageStats) {
                        setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
                      }
                    }}
                    className="w-full h-full object-contain block pointer-events-none"
                  />
                )}

                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                >
                  {isCameraActive ? (
                    <video
                      ref={attachVideoStream}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-contain block pointer-events-none"
                      style={{ transform: 'scaleX(-1)' }}
                    />
                  ) : (
                    <img
                      src={originalImageBase64 || ''}
                      alt="Original Image"
                      className="w-full h-full object-contain block pointer-events-none"
                    />
                  )}
                  <div className="absolute top-2.5 left-2.5 bg-[#0B0D10]/85 border border-[#2C313C] text-[#F3F5F8] text-[11px] font-mono px-2 py-0.5 rounded">
                    ASLI
                  </div>
                </div>

                <div className="absolute top-2.5 right-2.5 bg-[#F5B014] text-[#0B0D10] text-[11px] font-mono font-semibold px-2 py-0.5 rounded">
                  {selectedStageResult ? selectedStageResult.operation_name : 'HASIL'}
                </div>

                {/* Split Handle Divider Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#F5B014] cursor-ew-resize flex items-center justify-center"
                  style={{ left: `${splitPos}%` }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingSlider(true);
                  }}
                >
                  <div className="w-6 h-6 rounded bg-[#F5B014] border border-[#0B0D10] flex items-center justify-center text-[#0B0D10] text-xs font-bold">
                    ↔
                  </div>
                </div>
              </div>
            )}

            {/* View Mode: Side by Side */}
            {viewMode === 'sideBySide' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full h-full items-center justify-items-center p-2 overflow-auto">
                <div className="flex flex-col items-center max-w-full max-h-full">
                  <span className="text-xs font-mono text-[#8C95A4] mb-1.5">
                    {isCameraActive ? 'Kamera Asli (Live)' : 'Citra Asli'}
                  </span>
                  <div
                    className="border border-[#2C313C] overflow-hidden bg-[#0B0D10]"
                    style={
                      zoomMode === 'manual'
                        ? { width: `${renderedWidth}px`, height: `${renderedHeight}px` }
                        : undefined
                    }
                  >
                    {isCameraActive ? (
                      <video
                        ref={attachVideoStream}
                        autoPlay
                        playsInline
                        muted
                        className={zoomMode === 'manual' ? 'w-full h-full object-contain block' : 'max-h-[calc(100vh-440px)] min-h-[220px] w-auto object-contain block'}
                        style={{ transform: 'scaleX(-1)' }}
                      />
                    ) : (
                      <img
                        src={originalImageBase64 || ''}
                        alt="Original"
                        className={zoomMode === 'manual' ? 'w-full h-full object-contain block' : 'max-h-[calc(100vh-440px)] min-h-[220px] w-auto object-contain block'}
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center max-w-full max-h-full">
                  <span className="text-xs font-mono text-[#F5B014] mb-1.5">
                    {selectedStageResult
                      ? `Tahap: ${selectedStageResult.operation_name}`
                      : 'Citra Hasil'}
                  </span>
                  <div
                    className="border border-[#2C313C] overflow-hidden bg-[#0B0D10]"
                    style={
                      zoomMode === 'manual'
                        ? { width: `${renderedWidth}px`, height: `${renderedHeight}px` }
                        : undefined
                    }
                  >
                    {isCameraActive && !activeProcessed ? (
                      <video
                        ref={attachVideoStream}
                        autoPlay
                        playsInline
                        muted
                        className={zoomMode === 'manual' ? 'w-full h-full object-contain block' : 'max-h-[calc(100vh-440px)] min-h-[220px] w-auto object-contain block'}
                        style={{ transform: 'scaleX(-1)' }}
                      />
                    ) : (
                      <img
                        src={activeProcessed || originalImageBase64 || ''}
                        alt="Processed"
                        className={zoomMode === 'manual' ? 'w-full h-full object-contain block' : 'max-h-[calc(100vh-440px)] min-h-[220px] w-auto object-contain block'}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* View Mode: Processed Only */}
            {viewMode === 'processedOnly' && (
              <div
                className="shrink-0 overflow-hidden border border-[#2C313C] bg-[#0B0D10]"
                style={{
                  width: `${renderedWidth}px`,
                  height: `${renderedHeight}px`,
                  transform: zoomMode === 'manual' ? `translate(${panOffset.x}px, ${panOffset.y}px)` : undefined,
                }}
              >
                {isCameraActive && !activeProcessed ? (
                  <video
                    ref={attachVideoStream}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain block"
                    style={{ transform: 'scaleX(-1)' }}
                  />
                ) : (
                  <img
                    src={activeProcessed || originalImageBase64 || ''}
                    alt="Processed Full"
                    className="w-full h-full object-contain block"
                  />
                )}
              </div>
            )}

            {/* Processing Spinner Overlay */}
            {isProcessing && !isCameraActive && (
              <div className="absolute inset-0 bg-[#0B0D10]/65 backdrop-blur-xs flex items-center justify-center z-10">
                <div className="bg-[#14171E] px-4 py-2.5 rounded border border-[#343A46] flex items-center gap-3">
                  <div className="w-4 h-4 border-2 border-[#F5B014] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium text-[#F3F5F8]">
                    Memproses di OpenCV...
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Stage Telemetry Strip */}
      {imageStats && (
        <div className="px-4 py-1.5 border-t border-[#242832] bg-[#12151B] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C95A4] font-mono shrink-0">
          <div className="flex items-center gap-4">
            <span>
              <strong className="text-[#F3F5F8]">{imageStats.width}×{imageStats.height}</strong> px
            </span>
            <span>
              <strong className="text-[#F3F5F8]">{imageStats.total_pixels.toLocaleString()}</strong> piksel
            </span>
            <span>
              {imageStats.is_grayscale ? 'Grayscale (1ch)' : `RGB (${imageStats.channels}ch)`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isCameraActive && (
              <span className="text-rose-300">● Kamera Realtime</span>
            )}
            {selectedStageResult && (
              <span className="text-[#F5B014]">
                {selectedStageResult.operation_name} · {selectedStageResult.execution_time_ms} ms
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
