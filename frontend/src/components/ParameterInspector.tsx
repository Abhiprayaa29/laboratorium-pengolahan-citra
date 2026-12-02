import React from 'react';
import type { OperationMetadata, PipelineStep } from '../types';
import {
  Sliders,
  Binary,
  ArrowRightLeft,
  BookOpen,
} from 'lucide-react';

interface ParameterInspectorProps {
  selectedStep: PipelineStep | null;
  operation: OperationMetadata | null;
  onUpdateConfig: (stepId: string, newConfig: Record<string, any>) => void;
  onOpenFullTheory: () => void;
}

export const ParameterInspector: React.FC<ParameterInspectorProps> = ({
  selectedStep,
  operation,
  onUpdateConfig,
  onOpenFullTheory,
}) => {
  if (!selectedStep || !operation) {
    return (
      <div className="bg-[#14171E] p-5 flex flex-col items-center justify-center text-center h-full">
        <Sliders className="w-6 h-6 text-[#373E4C] mb-2" />
        <h3 className="text-[13px] font-semibold text-[#C7CDD8]">Inspektor Parameter</h3>
        <p className="text-xs text-[#8C95A4] mt-1 max-w-[240px]">
          Pilih salah satu tahap di Pipeline untuk mengatur parameter operasi.
        </p>
      </div>
    );
  }

  const currentConfig = {
    ...operation.default_config,
    ...selectedStep.config,
  };

  const handleParamChange = (paramName: string, value: any) => {
    onUpdateConfig(selectedStep.step_id, {
      ...currentConfig,
      [paramName]: value,
    });
  };

  const renderKernelMatrixPreview = () => {
    if (!operation.has_kernel_preview) return null;

    // 1. Convolution kernels (Sharpening, Emboss, Sobel)
    if (
      operation.id === 'filter_sharpen' ||
      operation.id === 'filter_emboss' ||
      operation.id === 'edge_detection_sobel'
    ) {
      let matrix: number[][] = [];
      let subtitle = '3×3';

      if (operation.id === 'filter_sharpen') {
        const s = Number(currentConfig.strength ?? 1.0);
        const center = Number((1 + 4 * s).toFixed(1));
        const side = Number((-s).toFixed(1));
        matrix = [
          [0, side, 0],
          [side, center, side],
          [0, side, 0],
        ];
        subtitle = `Laplacian · s=${s}`;
      } else if (operation.id === 'filter_emboss') {
        const dir = currentConfig.direction || 'top_left';
        matrix =
          dir === 'bottom_right'
            ? [
                [2, 1, 0],
                [1, 1, -1],
                [0, -1, -2],
              ]
            : [
                [-2, -1, 0],
                [-1, 1, 1],
                [0, 1, 2],
              ];
        subtitle = dir === 'bottom_right' ? 'Kanan Bawah' : 'Kiri Atas';
      } else {
        matrix = [
          [-1, 0, 1],
          [-2, 0, 2],
          [-1, 0, 1],
        ];
        subtitle = `Sobel Gx (${currentConfig.kernel_size || 3}×${currentConfig.kernel_size || 3})`;
      }

      return (
        <div className="flex flex-col items-center justify-center p-3 bg-[#0E1015] rounded border border-[#242832]">
          <div className="w-full flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-[#C7CDD8] flex items-center gap-1.5">
              <Binary className="w-3.5 h-3.5 text-[#F5B014]" />
              Kernel Konvolusi
            </span>
            <span className="text-[11px] text-[#8C95A4] font-mono">{subtitle}</span>
          </div>

          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${matrix[0].length}, minmax(0, 1fr))` }}
          >
            {matrix.map((row, rIdx) =>
              row.map((cell, cIdx) => (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className={`min-w-[28px] h-6 px-1 rounded-[2px] flex items-center justify-center text-[10px] font-bold font-mono ${
                    cell > 0
                      ? 'bg-[#F5B014] text-[#0B0D10]'
                      : cell < 0
                      ? 'bg-[#281319] text-rose-300 border border-rose-500/30'
                      : 'bg-[#1A1E27] text-[#6B7280]'
                  }`}
                >
                  {cell}
                </div>
              ))
            )}
          </div>
        </div>
      );
    }

    // 2. Morphological structuring elements (Erosion & Dilation)
    const shape = currentConfig.kernel_shape || 'rect';
    const size = Number(currentConfig.kernel_size) || 3;
    const matrix: number[][] = [];
    const radius = Math.floor(size / 2);

    for (let r = 0; r < size; r++) {
      const row: number[] = [];
      for (let c = 0; c < size; c++) {
        let val = 0;
        if (shape === 'rect') {
          val = 1;
        } else if (shape === 'cross') {
          val = r === radius || c === radius ? 1 : 0;
        } else if (shape === 'ellipse') {
          const dy = r - radius;
          const dx = c - radius;
          val = (dx * dx) / ((radius + 0.1) * (radius + 0.1)) + (dy * dy) / ((radius + 0.1) * (radius + 0.1)) <= 1.05 ? 1 : 0;
        }
        row.push(val);
      }
      matrix.push(row);
    }

    return (
      <div className="flex flex-col items-center justify-center p-3 bg-[#0E1015] rounded border border-[#242832]">
        <div className="w-full flex items-center justify-between mb-2">
          <span className="text-[11px] font-medium text-[#C7CDD8] flex items-center gap-1.5">
            <Binary className="w-3.5 h-3.5 text-[#F5B014]" />
            Kernel {size}×{size}
          </span>
          <span className="text-[11px] text-[#8C95A4] font-mono">{shape}</span>
        </div>

        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {matrix.map((row, rIdx) =>
            row.map((cell, cIdx) => (
              <div
                key={`${rIdx}-${cIdx}`}
                className={`w-4 h-4 rounded-[2px] flex items-center justify-center text-[9px] font-bold font-mono ${
                  cell === 1
                    ? 'bg-[#F5B014] text-[#0B0D10]'
                    : 'bg-[#1A1E27] text-[#4B5563]'
                }`}
              >
                {cell}
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderMirrorAxisPreview = () => {
    if (operation.id !== 'geometry_mirroring') return null;
    const axis = currentConfig.axis || 'horizontal';

    return (
      <div className="p-2.5 bg-[#0E1015] rounded border border-[#242832]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-medium text-[#C7CDD8] flex items-center gap-1.5">
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#F5B014]" />
            Sumbu
          </span>
          <span className="text-[11px] font-mono text-[#F5B014]">{axis}</span>
        </div>

        <div className="flex items-center justify-center py-1">
          <div className="relative w-28 h-16 border border-dashed border-[#343A46] rounded bg-[#0B0D10] flex items-center justify-center">
            {axis === 'horizontal' && (
              <>
                <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-[#F5B014]" />
                <span className="text-[11px] text-[#C7CDD8]">Kiri ↔ Kanan</span>
              </>
            )}
            {axis === 'vertical' && (
              <>
                <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-[#F5B014]" />
                <span className="text-[11px] text-[#C7CDD8]">Atas ↕ Bawah</span>
              </>
            )}
            {axis === 'both' && (
              <>
                <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-[#F5B014]" />
                <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-[#F5B014]" />
                <span className="text-[11px] text-[#C7CDD8]">180°</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#14171E] flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2 border-b border-[#242832] flex items-center justify-between gap-2 shrink-0">
        <h2 className="text-[13px] font-semibold text-[#F3F5F8] truncate">
          {operation.name}
        </h2>

        <button
          onClick={onOpenFullTheory}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F5B014] hover:bg-[#1E232D] rounded transition-colors shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Teori</span>
        </button>
      </div>

      {/* Parameter Form */}
      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {operation.config_schema.length === 0 ? (
          <p className="text-xs text-[#8C95A4]">
            Operasi ini tidak memerlukan parameter tambahan.
          </p>
        ) : (
          <div className="space-y-3.5">
            {operation.config_schema.map((field, idx) => {
              const val = currentConfig[field.name] ?? field.default;

              return (
                <div
                  key={field.name}
                  className={`space-y-2 ${idx > 0 ? 'pt-3.5 border-t border-[#1E222B]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#E2E6EE]">
                      {field.label}
                    </label>
                    {field.type === 'slider' && (
                      <span className="text-xs font-mono font-semibold text-[#F5B014]">
                        {val}
                      </span>
                    )}
                  </div>

                  {field.type === 'select' && field.options && (
                    <select
                      value={val}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const num = Number(raw);
                        handleParamChange(field.name, isNaN(num) ? raw : num);
                      }}
                      className="w-full text-xs rounded border border-[#282D37] px-2.5 py-2 bg-[#0E1015] text-[#F3F5F8] focus:outline-none focus:border-[#F5B014]"
                    >
                      {field.options.map((opt) => (
                        <option key={String(opt.value)} value={String(opt.value)}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {field.type === 'slider' && (
                    <input
                      type="range"
                      min={field.min_value ?? 0}
                      max={field.max_value ?? 100}
                      step={field.step ?? 1}
                      value={val}
                      onChange={(e) => handleParamChange(field.name, Number(e.target.value))}
                      className="w-full lab-slider"
                    />
                  )}

                  {field.description && (
                    <p className="text-[11px] text-[#8C95A4] leading-snug">
                      {field.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {(operation.has_kernel_preview || operation.id === 'geometry_mirroring') && (
          <div className="pt-3.5 border-t border-[#242832]">
            {renderKernelMatrixPreview()}
            {renderMirrorAxisPreview()}
          </div>
        )}
      </div>
    </div>
  );
};
