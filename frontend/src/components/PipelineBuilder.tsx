import React from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { OperationMetadata, PipelineStep, StepExecutionResult } from '../types';
import {
  GripVertical,
  Trash2,
  Copy,
  CheckCircle,
  AlertCircle,
  RotateCcw,
  Layers,
  Eye,
  EyeOff,
} from 'lucide-react';

interface PipelineBuilderProps {
  steps: PipelineStep[];
  operationsMap: Map<string, OperationMetadata>;
  selectedStepId: string | null;
  stageResultsMap: Map<string, StepExecutionResult>;
  onSelectStep: (stepId: string) => void;
  onToggleStep: (stepId: string) => void;
  onRemoveStep: (stepId: string) => void;
  onDuplicateStep: (stepId: string) => void;
  onReorderSteps: (newSteps: PipelineStep[]) => void;
  onClearPipeline: () => void;
}

interface SortableItemProps {
  step: PipelineStep;
  index: number;
  operation?: OperationMetadata;
  stageResult?: StepExecutionResult;
  isSelected: boolean;
  onSelect: () => void;
  onToggle: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

function getCategoryStripeColor(category?: string): string {
  if (!category) return 'bg-[#4B5563]';
  const c = category.toLowerCase();
  if (c.includes('morfologi')) return 'bg-[#F5B014]';
  if (c.includes('warna')) return 'bg-emerald-400';
  if (c.includes('filter')) return 'bg-violet-400';
  return 'bg-rose-400';
}

function formatConfigSummary(config: Record<string, any>): string {
  const entries = Object.entries(config);
  if (entries.length === 0) return 'default';
  return entries
    .slice(0, 2)
    .map(([k, v]) => `${k}=${v}`)
    .join(' · ');
}

const SortableStepItem: React.FC<SortableItemProps> = ({
  step,
  index,
  operation,
  stageResult,
  isSelected,
  onSelect,
  onToggle,
  onRemove,
  onDuplicate,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.step_id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : 1,
  };

  const opName = operation?.name || step.operation_id;
  const isEnabled = step.enabled;
  const stripeColor = getCategoryStripeColor(operation?.category);
  const mergedConfig = { ...(operation?.default_config || {}), ...step.config };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group relative flex items-center gap-2 px-3 py-2.5 border-l-[3px] transition-colors cursor-pointer ${
        isDragging
          ? 'bg-[#252A36] border-l-[#F5B014]'
          : isSelected
          ? 'bg-[#221F15] border-l-[#F5B014]'
          : isEnabled
          ? `bg-[#14171E] hover:bg-[#1B1F29] border-l-transparent`
          : 'bg-[#111319] opacity-45 border-l-transparent'
      }`}
    >
      {/* Subtle Category Marker when not selected */}
      {!isSelected && !isDragging && (
        <span className={`w-1 h-6 rounded-full shrink-0 ${stripeColor}`} />
      )}

      {/* Drag Handle */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="p-1 text-[#6B7280] hover:text-[#E2E6EE] cursor-grab active:cursor-grabbing rounded"
        title="Geser untuk mengubah urutan"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {/* Sequence Index */}
      <span
        className={`font-mono text-xs font-semibold w-5 text-center shrink-0 ${
          isSelected ? 'text-[#F5B014]' : 'text-[#8C95A4]'
        }`}
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      {/* Operation Title & Active Params */}
      <div className="flex-1 min-w-0">
        <div className={`text-[13px] font-medium truncate ${isEnabled ? 'text-[#F3F5F8]' : 'text-[#6B7280] line-through'}`}>
          {opName}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-[11px] font-mono">
          <span className="text-[#8C95A4] truncate">
            {formatConfigSummary(mergedConfig)}
          </span>
          {stageResult && !stageResult.error && stageResult.enabled && (
            <span className="text-emerald-400 flex items-center gap-0.5 shrink-0">
              <CheckCircle className="w-3 h-3" />
              {stageResult.execution_time_ms}ms
            </span>
          )}
          {stageResult?.error && (
            <span className="text-rose-400 flex items-center gap-0.5 shrink-0">
              <AlertCircle className="w-3 h-3" />
              Error
            </span>
          )}
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onToggle}
          className={`p-1 rounded transition-colors cursor-pointer ${
            isEnabled ? 'text-[#C7CDD8] hover:bg-[#242936]' : 'text-[#6B7280] hover:bg-[#242936]'
          }`}
          title={isEnabled ? 'Nonaktifkan sementara' : 'Aktifkan kembali'}
        >
          {isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onDuplicate}
          className="p-1 text-[#8C95A4] hover:text-[#F3F5F8] hover:bg-[#242936] rounded transition-colors cursor-pointer"
          title="Duplikat tahap"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onRemove}
          className="p-1 text-[#8C95A4] hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
          title="Hapus tahap"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const PipelineBuilder: React.FC<PipelineBuilderProps> = ({
  steps,
  operationsMap,
  selectedStepId,
  stageResultsMap,
  onSelectStep,
  onToggleStep,
  onRemoveStep,
  onDuplicateStep,
  onReorderSteps,
  onClearPipeline,
}) => {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = steps.findIndex((s) => s.step_id === active.id);
      const newIndex = steps.findIndex((s) => s.step_id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        const reordered = [...steps];
        const [moved] = reordered.splice(oldIndex, 1);
        reordered.splice(newIndex, 0, moved);
        onReorderSteps(reordered);
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#14171E] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-[#242832] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-semibold text-[#F3F5F8]">Pipeline Pemrosesan</h2>
          <span className="text-xs font-mono text-[#8C95A4]">
            ({steps.length})
          </span>
        </div>

        {steps.length > 0 && (
          <button
            onClick={onClearPipeline}
            className="flex items-center gap-1 text-xs font-medium text-[#8C95A4] hover:text-rose-400 transition-colors cursor-pointer"
            title="Kosongkan pipeline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Pipeline Steps List */}
      <div className="overflow-y-auto divide-y divide-[#1E222B] flex-1">
        {steps.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6">
            <Layers className="w-7 h-7 text-[#373E4C] mb-2" />
            <p className="text-xs font-medium text-[#C7CDD8]">Belum Ada Tahap Operasi</p>
            <p className="text-[11px] text-[#8C95A4] mt-1 max-w-[230px]">
              Pilih operasi di atas atau muat Preset untuk menyusun rangkaian pemrosesan.
            </p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={steps.map((s) => s.step_id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="divide-y divide-[#1E222B]">
                {steps.map((step, index) => (
                  <SortableStepItem
                    key={step.step_id}
                    step={step}
                    index={index}
                    operation={operationsMap.get(step.operation_id)}
                    stageResult={stageResultsMap.get(step.step_id)}
                    isSelected={selectedStepId === step.step_id}
                    onSelect={() => onSelectStep(step.step_id)}
                    onToggle={() => onToggleStep(step.step_id)}
                    onRemove={() => onRemoveStep(step.step_id)}
                    onDuplicate={() => onDuplicateStep(step.step_id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
};
