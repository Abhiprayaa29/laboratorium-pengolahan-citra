import React from 'react';
import type { OperationMetadata } from '../types';
import {
  X,
  BookOpen,
  HelpCircle,
  Calculator,
  Compass,
  CheckCircle2,
  Sliders,
  BarChart,
  Lightbulb,
} from 'lucide-react';

interface AcademicTheoryModalProps {
  operation: OperationMetadata | null;
  onClose: () => void;
}

export const AcademicTheoryModal: React.FC<AcademicTheoryModalProps> = ({
  operation,
  onClose,
}) => {
  if (!operation) return null;

  const exp = operation.explanation;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0D10]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#181B22] rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col border border-[#282D37] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#282D37] flex items-center justify-between bg-[#14171D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#E5A00D] text-[#0B0D10] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F2F4F7]">{operation.name}</h2>
              <p className="text-[11px] text-[#8891A0]">{operation.category}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded text-[#8891A0] hover:text-[#F2F4F7] hover:bg-[#222732] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Academic Sections */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#C5CBD6] leading-relaxed">
          <div className="space-y-1.5">
            <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#E5A00D]" />
              1. Pengertian
            </span>
            <p className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37]">
              {exp.pengertian}
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#E5A00D]" />
              2. Tujuan
            </span>
            <div className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37] whitespace-pre-line">
              {exp.tujuan}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#E5A00D]" />
                3. Cara Kerja
              </span>
              <p className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37]">
                {exp.cara_kerja}
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-[#E5A00D]" />
                4. Rumus Matematis
              </span>
              <div className="bg-[#0B0D10] border border-[#282D37] text-[#E5A00D] font-mono p-3 rounded-md text-xs flex items-center justify-center text-center overflow-x-auto">
                <code>{exp.rumus_matematis}</code>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-[#E5A00D]" />
                5. Pengaruh pada Citra
              </span>
              <p className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37]">
                {exp.pengaruh_gambar}
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
                <BarChart className="w-3.5 h-3.5 text-[#E5A00D]" />
                6. Pengaruh pada Histogram
              </span>
              <p className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37]">
                {exp.pengaruh_histogram}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-md bg-[#211E17] border border-[#E5A00D]/30">
            <div className="flex items-center gap-1.5 font-semibold text-[#F2F4F7] text-xs mb-1">
              <HelpCircle className="w-4 h-4 text-[#E5A00D]" />
              <span>Mengapa Hasilnya Seperti Ini?</span>
            </div>
            <p className="text-[#C5CBD6] text-xs leading-relaxed">
              {exp.mengapa_seperti_ini}
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="font-semibold text-[#F2F4F7] text-xs">
              7. Contoh Penerapan di Dunia Nyata
            </span>
            <p className="text-[#8891A0] bg-[#13161B] p-3 rounded-md border border-[#282D37]">
              {exp.contoh_penerapan}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#282D37] bg-[#14171D] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#E5A00D] hover:bg-[#F5B21B] text-[#0B0D10] rounded text-xs font-semibold transition-colors cursor-pointer"
          >
            Tutup Penjelasan
          </button>
        </div>
      </div>
    </div>
  );
};
