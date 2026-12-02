import React from 'react';
import type { PipelineStep } from '../types';
import { Sparkles, X, ArrowRight, Play } from 'lucide-react';

interface PresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadPreset: (steps: PipelineStep[], name: string) => void;
}

interface PresetItem {
  id: string;
  name: string;
  category: string;
  description: string;
  academicObjective: string;
  steps: { operation_id: string; config: Record<string, any>; label: string }[];
}

const PRESETS: PresetItem[] = [
  {
    id: 'preset-opening',
    name: 'Morfologi Opening (Erosi → Dilasi)',
    category: 'Operasi Morfologi',
    description: 'Menghilangkan bintik derau putih (salt noise) kecil di luar objek tanpa mengubah ukuran keseluruhan objek dominan.',
    academicObjective: 'Membuktikan sifat opening: f ○ B = (f ⊖ B) ⊕ B.',
    steps: [
      {
        operation_id: 'morphology_erosion',
        config: { kernel_shape: 'rect', kernel_size: 3, iterations: 1, mode: 'rgb' },
        label: '1. Erosi 3×3 (Mengikis derau kecil)',
      },
      {
        operation_id: 'morphology_dilation',
        config: { kernel_shape: 'rect', kernel_size: 3, iterations: 1, mode: 'rgb' },
        label: '2. Dilasi 3×3 (Memulihkan ukuran objek utama)',
      },
    ],
  },
  {
    id: 'preset-closing',
    name: 'Morfologi Closing (Dilasi → Erosi)',
    category: 'Operasi Morfologi',
    description: 'Menjembatani rekahan atau menutup lubang hitam (pepper noise) di dalam area objek putih.',
    academicObjective: 'Membuktikan sifat closing: f ● B = (f ⊕ B) ⊖ B.',
    steps: [
      {
        operation_id: 'morphology_dilation',
        config: { kernel_shape: 'rect', kernel_size: 3, iterations: 1, mode: 'rgb' },
        label: '1. Dilasi 3×3 (Menutup celah & lubang)',
      },
      {
        operation_id: 'morphology_erosion',
        config: { kernel_shape: 'rect', kernel_size: 3, iterations: 1, mode: 'rgb' },
        label: '2. Erosi 3×3 (Mengembalikan kontur batas semula)',
      },
    ],
  },
  {
    id: 'preset-mirror-involution',
    name: 'Involusi Geometri: Double Horizontal Flip',
    category: 'Transformasi Geometri',
    description: 'Pencerminan dua kali berturut-turut pada sumbu horizontal untuk membuktikan sifat involusi matematika citra.',
    academicObjective: 'Membuktikan M(M(I)) = I: citra kembali 100% tepat seperti aslinya dan histogram tetap identik.',
    steps: [
      {
        operation_id: 'geometry_mirroring',
        config: { axis: 'horizontal' },
        label: '1. Pencerminan Horizontal (x\' = W - 1 - x)',
      },
      {
        operation_id: 'geometry_mirroring',
        config: { axis: 'horizontal' },
        label: '2. Pencerminan Horizontal Ulang (x\'\' = x)',
      },
    ],
  },
  {
    id: 'preset-dual-axis-rotation',
    name: 'Rotasi 180°: Horizontal + Vertikal',
    category: 'Transformasi Geometri',
    description: 'Menggabungkan pencerminan sumbu horizontal dan vertikal secara berurutan menghasilkan rotasi simetris 180 derajat.',
    academicObjective: 'Membuktikan komposisi pemetaan koordinat (W - 1 - x, H - 1 - y).',
    steps: [
      {
        operation_id: 'geometry_mirroring',
        config: { axis: 'horizontal' },
        label: '1. Flip Horizontal (Sumbu Y)',
      },
      {
        operation_id: 'geometry_mirroring',
        config: { axis: 'vertical' },
        label: '2. Flip Vertikal (Sumbu X)',
      },
    ],
  },
  {
    id: 'preset-morphology-progressive',
    name: 'Erosi Progresif Multi-Iterasi',
    category: 'Operasi Morfologi',
    description: 'Melihat efek pengikisan bertingkat mulai dari kernel kecil ke kernel yang lebih besar.',
    academicObjective: 'Membandingkan degradasi ketebalan objek piksel putih pada setiap tahapan intermediate.',
    steps: [
      {
        operation_id: 'morphology_erosion',
        config: { kernel_shape: 'rect', kernel_size: 3, iterations: 1, mode: 'rgb' },
        label: '1. Erosi Ringan (3×3 Rect)',
      },
      {
        operation_id: 'morphology_erosion',
        config: { kernel_shape: 'ellipse', kernel_size: 5, iterations: 1, mode: 'rgb' },
        label: '2. Erosi Lanjutan (5×5 Ellipse)',
      },
    ],
  },
];

export const PresetModal: React.FC<PresetModalProps> = ({
  isOpen,
  onClose,
  onLoadPreset,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0D10]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#181B22] rounded-lg max-w-xl w-full max-h-[85vh] flex flex-col border border-[#282D37] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#282D37] flex items-center justify-between bg-[#14171D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#E5A00D] text-[#0B0D10] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F2F4F7]">Preset Alur Kerja Praktikum</h2>
              <p className="text-[11px] text-[#8891A0]">
                Pilih kombinasi pipeline untuk pembuktian konsep pengolahan citra.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded text-[#8891A0] hover:text-[#F2F4F7] hover:bg-[#222732] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preset List */}
        <div className="p-5 overflow-y-auto space-y-3">
          {PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="p-3.5 rounded-md border border-[#282D37] hover:border-[#373E4C] transition-colors bg-[#13161B]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-xs text-[#F2F4F7]">{preset.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#222732] text-[#C5CBD6] border border-[#282D37]">
                      {preset.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#8891A0]">{preset.description}</p>
                  <p className="text-[11px] text-[#E5A00D] font-medium">
                    {preset.academicObjective}
                  </p>
                </div>

                <button
                  onClick={() => {
                    const mappedSteps: PipelineStep[] = preset.steps.map((st, i) => ({
                      step_id: `step-${Date.now()}-${i}`,
                      operation_id: st.operation_id,
                      enabled: true,
                      config: { ...st.config },
                    }));
                    onLoadPreset(mappedSteps, preset.name);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#E5A00D] hover:bg-[#F5B21B] text-[#0B0D10] text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Terapkan</span>
                </button>
              </div>

              {/* Step Badges */}
              <div className="mt-3 pt-2.5 border-t border-[#282D37] flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[#8891A0]">Rangkaian:</span>
                {preset.steps.map((st, idx) => (
                  <React.Fragment key={idx}>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#181B22] border border-[#282D37] text-[#C5CBD6] font-mono">
                      {st.label}
                    </span>
                    {idx < preset.steps.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-[#454D5E]" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#282D37] bg-[#14171D] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 text-[#8891A0] hover:text-[#F2F4F7] text-xs font-medium cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
