import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type {
  HistogramData,
  ImageStats,
  OperationMetadata,
  PipelineStep,
  StepExecutionResult,
} from './types';
import { api } from './services/api';
import { Header } from './components/Header';
import { OperationLibrary } from './components/OperationLibrary';
import { PipelineBuilder } from './components/PipelineBuilder';
import { ImageWorkspace } from './components/ImageWorkspace';
import { ParameterInspector } from './components/ParameterInspector';
import { HistogramWorkspace } from './components/HistogramWorkspace';
import { AcademicTheoryModal } from './components/AcademicTheoryModal';
import { PresetModal } from './components/PresetModal';
import { AboutModal } from './components/AboutModal';
import { loadSampleColorImage } from './utils/sampleImages';
import { AlertCircle, CheckCircle } from 'lucide-react';

export const App: React.FC = () => {
  // Backend & Operations State
  const [backendConnected, setBackendConnected] = useState<boolean | null>(null);
  const [operations, setOperations] = useState<OperationMetadata[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Image & Processing State
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [originalStats, setOriginalStats] = useState<ImageStats | null>(null);
  const [imageStats, setImageStats] = useState<ImageStats | null>(null);
  const [originalHistogram, setOriginalHistogram] = useState<HistogramData | null>(null);
  const [processedHistogram, setProcessedHistogram] = useState<HistogramData | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  // Pipeline State
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([]);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [stageResults, setStageResults] = useState<Map<string, StepExecutionResult>>(new Map());

  const pipelineStepsRef = useRef<PipelineStep[]>(pipelineSteps);
  const selectedStepIdRef = useRef<string | null>(selectedStepId);
  const backendConnectedRef = useRef<boolean | null>(backendConnected);
  const lastAnalyzeTimeRef = useRef<number>(0);
  const lastLiveErrorTimeRef = useRef<number>(0);
  const autoRunRequestIdRef = useRef<number>(0);

  useEffect(() => {
    pipelineStepsRef.current = pipelineSteps;
  }, [pipelineSteps]);

  useEffect(() => {
    selectedStepIdRef.current = selectedStepId;
  }, [selectedStepId]);

  useEffect(() => {
    backendConnectedRef.current = backendConnected;
  }, [backendConnected]);

  const hasEnabledSteps = useMemo(
    () => pipelineSteps.some((step) => step.enabled),
    [pipelineSteps]
  );

  // Modals & Layout
  const [activeTheoryOp, setActiveTheoryOp] = useState<OperationMetadata | null>(null);
  const [isPresetModalOpen, setIsPresetModalOpen] = useState<boolean>(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);
  const [isHistogramExpanded, setIsHistogramExpanded] = useState<boolean>(false);

  // Map for fast operations lookup
  const operationsMap = useMemo(() => {
    const map = new Map<string, OperationMetadata>();
    for (const op of operations) {
      map.set(op.id, op);
    }
    return map;
  }, [operations]);

  // Selected step and operation
  const selectedStep = useMemo(() => {
    return pipelineSteps.find((s) => s.step_id === selectedStepId) || null;
  }, [pipelineSteps, selectedStepId]);

  const selectedOperation = useMemo(() => {
    if (!selectedStep) return null;
    return operationsMap.get(selectedStep.operation_id) || null;
  }, [selectedStep, operationsMap]);

  // Selected stage intermediate result
  const selectedStageResult = useMemo(() => {
    if (!selectedStepId) return null;
    return stageResults.get(selectedStepId) || null;
  }, [selectedStepId, stageResults]);

  // Initial Health & Operations Loading
  useEffect(() => {
    const initBackend = async () => {
      try {
        const health = await api.checkHealth();
        if (health.status === 'ok') {
          setBackendConnected(true);
          // Auto-load default color test chart so optical stage & histogram are immediately alive
          const sample = await loadSampleColorImage();
          setOriginalImage(sample);
          try {
            const analyzed = await api.analyzeImage(sample);
            setOriginalStats(analyzed.stats);
            setImageStats(analyzed.stats);
            setOriginalHistogram(analyzed.histogram);
            setProcessedHistogram(analyzed.histogram);
          } catch {
            // Non-fatal if initial analysis fails
          }
        }
      } catch (err) {
        console.warn('Backend connection failed:', err);
        setBackendConnected(false);
      }

      try {
        const ops = await api.getOperations();
        setOperations(ops);
      } catch (err) {
        console.error('Failed to load operations:', err);
      }
    };

    initBackend();
  }, []);

  // Handle Image Selection / Upload
  const handleImageSelected = async (base64: string) => {
    setOriginalImage(base64);
    setProcessedImage(null);
    setStageResults(new Map());
    setProcessedHistogram(null);
    setErrorMessage(null);

    try {
      const analyzed = await api.analyzeImage(base64);
      setOriginalStats(analyzed.stats);
      setImageStats(analyzed.stats);
      setOriginalHistogram(analyzed.histogram);
      setProcessedHistogram(analyzed.histogram);
    } catch (err: any) {
      console.error('Failed to analyze initial image:', err);
      setErrorMessage(err.response?.data?.detail || 'Gagal menganalisis citra masukan.');
    }
  };

  // Handle Realtime Camera Frame
  const handleCameraFrame = useCallback(async (frameBase64: string) => {
    const currentSteps = pipelineStepsRef.current;
    const enabledSteps = currentSteps.filter((s) => s.enabled);

    if (enabledSteps.length > 0 && backendConnectedRef.current !== false) {
      const now = Date.now();
      const shouldUpdateHistogram = now - lastAnalyzeTimeRef.current >= 500;
      const lastEnabledId = enabledSteps[enabledSteps.length - 1]?.step_id;
      const needsIntermediateImages =
        enabledSteps.length > 1 &&
        Boolean(selectedStepIdRef.current && selectedStepIdRef.current !== lastEnabledId);

      try {
        const response = await api.executePipeline(
          frameBase64,
          currentSteps,
          needsIntermediateImages,
          shouldUpdateHistogram
        );
        if (response.success) {
          setProcessedImage(response.final_image_base64);
          setImageStats(response.final_stats);

          if (shouldUpdateHistogram) {
            lastAnalyzeTimeRef.current = now;
            if (response.initial_histogram) {
              setOriginalHistogram(response.initial_histogram);
            }
            if (response.final_histogram) {
              setProcessedHistogram(response.final_histogram);
            }
          }

          const resultsMap = new Map<string, StepExecutionResult>();
          for (const stage of response.stages) {
            resultsMap.set(stage.step_id, stage);
          }
          setStageResults(resultsMap);
          return;
        }
      } catch (err: any) {
        const errNow = Date.now();
        if (errNow - lastLiveErrorTimeRef.current > 4000) {
          lastLiveErrorTimeRef.current = errNow;
          setErrorMessage(err.response?.data?.detail || 'Gagal memproses frame kamera di backend.');
        }
      }
      return;
    }

    setProcessedImage(null);
    setStageResults(new Map());

    const now = Date.now();
    if (backendConnectedRef.current !== false && now - lastAnalyzeTimeRef.current >= 700) {
      lastAnalyzeTimeRef.current = now;
      try {
        const analyzed = await api.analyzeImage(frameBase64);
        setImageStats(analyzed.stats);
        setOriginalHistogram(analyzed.histogram);
        setProcessedHistogram(analyzed.histogram);
      } catch {
        // Ignore transient histogram errors during live stream
      }
    }
  }, []);

  const handleCameraStateChange = useCallback((active: boolean) => {
    setIsCameraActive(active);
    if (active) {
      setErrorMessage(null);
      setProcessedImage(null);
      setStageResults(new Map());
      lastAnalyzeTimeRef.current = 0;
    }
  }, []);

  const handleCameraError = useCallback((message: string) => {
    setErrorMessage(message);
  }, []);

  // Add Operation to Pipeline
  const handleAddOperation = (op: OperationMetadata) => {
    if (op.status !== 'ready') return;

    const newStepId = `step-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newStep: PipelineStep = {
      step_id: newStepId,
      operation_id: op.id,
      enabled: true,
      config: { ...op.default_config },
    };

    setPipelineSteps((prev) => [...prev, newStep]);
    setSelectedStepId(newStepId);
  };

  // Update Config for a Step
  const handleUpdateConfig = (stepId: string, newConfig: Record<string, any>) => {
    setPipelineSteps((prev) =>
      prev.map((s) => (s.step_id === stepId ? { ...s, config: newConfig } : s))
    );
  };

  // Toggle Step Enabled/Disabled
  const handleToggleStep = (stepId: string) => {
    setPipelineSteps((prev) =>
      prev.map((s) => (s.step_id === stepId ? { ...s, enabled: !s.enabled } : s))
    );
  };

  // Remove Step
  const handleRemoveStep = (stepId: string) => {
    setPipelineSteps((prev) => prev.filter((s) => s.step_id !== stepId));
    if (selectedStepId === stepId) {
      setSelectedStepId(null);
    }
  };

  // Duplicate Step
  const handleDuplicateStep = (stepId: string) => {
    const target = pipelineSteps.find((s) => s.step_id === stepId);
    if (!target) return;

    const dupId = `step-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const duplicated: PipelineStep = {
      step_id: dupId,
      operation_id: target.operation_id,
      enabled: target.enabled,
      config: { ...target.config },
    };

    const targetIdx = pipelineSteps.findIndex((s) => s.step_id === stepId);
    const updated = [...pipelineSteps];
    updated.splice(targetIdx + 1, 0, duplicated);
    setPipelineSteps(updated);
    setSelectedStepId(dupId);
  };

  // Clear Pipeline
  const handleClearPipeline = () => {
    setPipelineSteps([]);
    setSelectedStepId(null);
    setStageResults(new Map());
    setProcessedImage(null);
    if (originalHistogram) {
      setProcessedHistogram(originalHistogram);
    }
  };

  // Execute Pipeline (supports both automatic realtime & manual trigger)
  const executePipelineNow = useCallback(
    async (
      sourceImage: string,
      stepsToRun: PipelineStep[],
      showToast: boolean = false
    ) => {
      const reqId = ++autoRunRequestIdRef.current;
      if (showToast) {
        setIsProcessing(true);
      }
      setErrorMessage(null);
      if (showToast) {
        setSuccessMessage(null);
      }

      try {
        const response = await api.executePipeline(sourceImage, stepsToRun, true, true);
        if (reqId !== autoRunRequestIdRef.current) return; // Ignore stale response

        if (response.success) {
          setProcessedImage(response.final_image_base64);
          setImageStats(response.final_stats);
          if (response.final_histogram) {
            setProcessedHistogram(response.final_histogram);
          }

          const resultsMap = new Map<string, StepExecutionResult>();
          for (const stage of response.stages) {
            resultsMap.set(stage.step_id, stage);
          }
          setStageResults(resultsMap);
          if (showToast) {
            setSuccessMessage(`Pipeline berhasil dieksekusi dalam ${response.total_execution_time_ms} ms!`);
            setTimeout(() => setSuccessMessage(null), 3500);
          }
        } else {
          setErrorMessage(response.error || 'Terjadi kesalahan saat memproses pipeline.');
        }
      } catch (err: any) {
        if (reqId !== autoRunRequestIdRef.current) return;
        console.error('Pipeline execution error:', err);
        const detail = err.response?.data?.detail || err.message || 'Gagal mengeksekusi pipeline.';
        setErrorMessage(detail);
      } finally {
        if (showToast && reqId === autoRunRequestIdRef.current) {
          setIsProcessing(false);
        }
      }
    },
    []
  );

  // Automatic Realtime Pipeline Execution on any step/parameter/image change
  useEffect(() => {
    if (isCameraActive) return;
    if (!originalImage || backendConnected !== true) return;

    const hasActive = pipelineSteps.some((s) => s.enabled);
    if (!hasActive) {
      autoRunRequestIdRef.current += 1;
      setProcessedImage(null);
      setStageResults(new Map());
      if (originalStats) setImageStats(originalStats);
      if (originalHistogram) setProcessedHistogram(originalHistogram);
      return;
    }

    const timer = window.setTimeout(() => {
      void executePipelineNow(originalImage, pipelineSteps, false);
    }, 120);

    return () => window.clearTimeout(timer);
  }, [
    originalImage,
    pipelineSteps,
    backendConnected,
    isCameraActive,
    originalStats,
    originalHistogram,
    executePipelineNow,
  ]);

  // Load Preset Workflow
  const handleLoadPreset = (presetSteps: PipelineStep[], presetName: string) => {
    setPipelineSteps(presetSteps);
    if (presetSteps.length > 0) {
      setSelectedStepId(presetSteps[0].step_id);
    }
    setSuccessMessage(`Preset '${presetName}' berhasil dimuat.`);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  // Download Image
  const handleDownloadImage = async (format: 'png' | 'jpg') => {
    const target = selectedStageResult?.image_base64 || processedImage || originalImage;
    if (!target) return;
    try {
      await api.downloadImage(target, format, 'lpcd_hasil_pengolahan');
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#101216] text-[#F3F5F8] flex flex-col">
      {/* Top Workstation Bar */}
      <Header
        backendConnected={backendConnected}
        onOpenPresets={() => setIsPresetModalOpen(true)}
        onOpenTheory={() => {
          if (selectedOperation) {
            setActiveTheoryOp(selectedOperation);
          } else if (operations.length > 0) {
            setActiveTheoryOp(operations.find((op) => op.status === 'ready') || operations[0]);
          }
        }}
        onOpenAbout={() => setIsAboutModalOpen(true)}
      />

      {/* Alert Banners */}
      {errorMessage && (
        <div className="bg-[#281319] border-b border-rose-500/40 px-4 py-2 flex items-center justify-between text-xs text-rose-200 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span><strong className="font-semibold text-rose-100">Kesalahan:</strong> {errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-300 hover:text-white font-mono ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {successMessage && (
        <div className="bg-[#10241D] border-b border-emerald-500/40 px-4 py-2 flex items-center justify-between text-xs text-emerald-200 shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-300 hover:text-white font-mono ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Docked Split-Pane Scientific Workstation */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left Rack: Operation Catalog + Pipeline */}
        <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#242832] bg-[#14171E] flex flex-col min-h-0">
          <div className="h-[340px] lg:h-[52%] min-h-0 border-b border-[#242832]">
            <OperationLibrary
              operations={operations}
              onAddOperation={handleAddOperation}
              onInspectOperation={(op) => setActiveTheoryOp(op)}
            />
          </div>

          <div className="h-[340px] lg:h-[48%] min-h-0">
            <PipelineBuilder
              steps={pipelineSteps}
              operationsMap={operationsMap}
              selectedStepId={selectedStepId}
              stageResultsMap={stageResults}
              onSelectStep={(id) => setSelectedStepId(id)}
              onToggleStep={handleToggleStep}
              onRemoveStep={handleRemoveStep}
              onDuplicateStep={handleDuplicateStep}
              onReorderSteps={(newSteps) => setPipelineSteps(newSteps)}
              onClearPipeline={handleClearPipeline}
            />
          </div>
        </aside>

        {/* Center/Right Primary Optical Stage + Lower Control/Telemetry Deck */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0B0D10]">
          {/* Dominant Optical Canvas */}
          <div
            className={`min-h-[260px] border-b border-[#242832] ${
              isHistogramExpanded ? 'lg:h-[36%] shrink-0' : 'flex-1'
            }`}
          >
            <ImageWorkspace
              originalImageBase64={originalImage}
              processedImageBase64={processedImage}
              selectedStageResult={selectedStageResult}
              imageStats={selectedStageResult?.stats || imageStats}
              isProcessing={isProcessing}
              isCameraActive={isCameraActive}
              hasEnabledSteps={hasEnabledSteps}
              onImageSelected={handleImageSelected}
              onCameraFrame={handleCameraFrame}
              onCameraStateChange={handleCameraStateChange}
              onCameraError={handleCameraError}
              onDownloadFinal={handleDownloadImage}
              onResetOriginal={() => {
                setOriginalImage(null);
                setProcessedImage(null);
                setStageResults(new Map());
                setImageStats(null);
                setOriginalHistogram(null);
                setProcessedHistogram(null);
              }}
            />
          </div>

          {/* Lower Telemetry & Parameter Deck */}
          <div
            className={`grid grid-cols-1 lg:grid-cols-12 bg-[#14171E] min-h-0 ${
              isHistogramExpanded ? 'flex-1' : 'lg:h-[300px] shrink-0'
            }`}
          >
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#242832] min-h-[240px] lg:min-h-0">
              <ParameterInspector
                selectedStep={selectedStep}
                operation={selectedOperation}
                onUpdateConfig={handleUpdateConfig}
                onOpenFullTheory={() => {
                  if (selectedOperation) setActiveTheoryOp(selectedOperation);
                }}
              />
            </div>

            <div className="lg:col-span-7 min-h-[260px] lg:min-h-0">
              <HistogramWorkspace
                originalHistogram={originalHistogram}
                processedHistogram={selectedStageResult?.histogram || processedHistogram}
                activeStats={selectedStageResult?.stats || imageStats}
                selectedOperationName={selectedOperation?.name}
                isExpanded={isHistogramExpanded}
                onToggleExpand={() => setIsHistogramExpanded((prev) => !prev)}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Academic Theory Modal */}
      <AcademicTheoryModal
        operation={activeTheoryOp}
        onClose={() => setActiveTheoryOp(null)}
      />

      {/* Preset Workflow Modal */}
      <PresetModal
        isOpen={isPresetModalOpen}
        onClose={() => setIsPresetModalOpen(false)}
        onLoadPreset={handleLoadPreset}
      />

      {/* About & Collaboration Modal */}
      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />
    </div>
  );
};

export default App;
