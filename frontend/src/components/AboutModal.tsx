import React from 'react';
import {
  X,
  Aperture,
  Layers,
  Code2,
  CheckCircle2,
} from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0D10]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#181B22] rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col border border-[#282D37] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#282D37] flex items-center justify-between bg-[#14171D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#E5A00D] text-[#0B0D10] flex items-center justify-center">
              <Aperture className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F2F4F7]">Tentang Laboratorium LPCD</h2>
              <p className="text-[11px] text-[#8891A0]">
                Laboratorium Pengolahan Citra Digital — Platform Akademik Terpadu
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

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#8891A0] leading-relaxed">
          <div>
            <h3 className="font-semibold text-[#F2F4F7] text-xs mb-1">Tujuan & Filosofi Platform</h3>
            <p>
              <strong className="text-[#C5CBD6]">Laboratorium Pengolahan Citra Digital (LPCD)</strong> adalah platform web akademik modular untuk praktikum pengolahan citra digital. Seluruh algoritma dijalankan secara murni pada backend <strong className="text-[#C5CBD6]">Python dan OpenCV</strong>, menjamin komputasi matematis yang akurat tanpa manipulasi CSS filter semata.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F2F4F7] text-xs mb-2 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#E5A00D]" />
              Cakupan Kategori Pengolahan Citra (14 Operasi Aktif)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-md border border-[#282D37] bg-[#13161B]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[#F2F4F7]">Morfologi & Geometri</span>
                  <span className="text-[10px] font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Aktif
                  </span>
                </div>
                <p className="text-[11px] text-[#8891A0] mb-1">Manipulasi bentuk objek & koordinat spasial</p>
                <p className="text-[10px] font-mono text-[#C5CBD6]">Erosi, Dilasi, Pencerminan</p>
              </div>

              <div className="p-3 rounded-md border border-[#282D37] bg-[#13161B]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[#F2F4F7]">Warna & Intensitas</span>
                  <span className="text-[10px] font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Aktif
                  </span>
                </div>
                <p className="text-[11px] text-[#8891A0] mb-1">Manipulasi kanal dan spektrum warna</p>
                <p className="text-[10px] font-mono text-[#C5CBD6]">Grayscale, Negative, Sepia, Brightness</p>
              </div>

              <div className="p-3 rounded-md border border-[#282D37] bg-[#13161B]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[#F2F4F7]">Filter Spasial & Efek</span>
                  <span className="text-[10px] font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Aktif
                  </span>
                </div>
                <p className="text-[11px] text-[#8891A0] mb-1">Konvolusi kernel frekuensi spasial</p>
                <p className="text-[10px] font-mono text-[#C5CBD6]">Gaussian Blur, Sharpening, Emboss, Sketch</p>
              </div>

              <div className="p-3 rounded-md border border-[#282D37] bg-[#13161B]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[#F2F4F7]">Segmentasi & Deteksi Tepi</span>
                  <span className="text-[10px] font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Aktif
                  </span>
                </div>
                <p className="text-[11px] text-[#8891A0] mb-1">Pemisahan objek & batas kontur</p>
                <p className="text-[10px] font-mono text-[#C5CBD6]">Thresholding, Equalization, Sobel Edge</p>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-md bg-[#13161B] border border-[#282D37] space-y-1.5">
            <h4 className="font-semibold text-[#F2F4F7] text-xs flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-[#E5A00D]" />
              Spesifikasi Teknologi
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <strong className="text-[#C5CBD6]">Backend:</strong> Python 3.13, FastAPI, OpenCV, NumPy, Pydantic, Pytest.
              </div>
              <div>
                <strong className="text-[#C5CBD6]">Frontend:</strong> React 19, TypeScript, Vite, Tailwind CSS, dnd-kit, Recharts.
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#282D37] bg-[#14171D] flex items-center justify-between">
          <span className="text-[11px] font-mono text-[#8891A0]">LPCD · OpenCV Academic Workbench</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#222732] hover:bg-[#2B313F] text-[#F2F4F7] border border-[#323846] rounded text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
