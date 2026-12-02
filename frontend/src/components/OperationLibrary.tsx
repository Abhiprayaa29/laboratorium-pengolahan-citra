import React, { useState } from 'react';
import type { OperationMetadata } from '../types';
import {
  Layers,
  Sparkles,
  Scissors,
  BarChart3,
  Plus,
  Info,
  Lock,
} from 'lucide-react';

interface OperationLibraryProps {
  operations: OperationMetadata[];
  onAddOperation: (op: OperationMetadata) => void;
  onInspectOperation: (op: OperationMetadata) => void;
}

const CATEGORIES = [
  { id: 'Operasi Morfologi dan Geometri', name: 'Morfologi', icon: Scissors },
  { id: 'Transformasi Warna dan Intensitas', name: 'Warna', icon: Layers },
  { id: 'Filter dan Efek Visual', name: 'Filter', icon: Sparkles },
  { id: 'Segmentasi, Histogram, dan Deteksi Tepi', name: 'Segmentasi', icon: BarChart3 },
];

/** Visual 28x28 SVG kernel/algorithm glyph so each operation is recognizable at a glance */
const OperationGlyph: React.FC<{ id: string }> = ({ id }) => {
  // 3x3 matrix glyphs for spatial/morphological operations
  const renderMatrix = (cells: number[]) => (
    <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
      <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
      {cells.map((v, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const opacity = v === 2 ? 1 : v === 1 ? 0.55 : 0.12;
        return (
          <rect
            key={i}
            x={3.5 + c * 6}
            y={3.5 + r * 6}
            width="5"
            height="5"
            rx="1"
            fill="#F5B014"
            fillOpacity={opacity}
          />
        );
      })}
    </svg>
  );

  switch (id) {
    case 'morphology_erosion':
      return renderMatrix([0, 1, 0, 1, 2, 1, 0, 1, 0]);
    case 'morphology_dilation':
      return renderMatrix([1, 2, 1, 2, 2, 2, 1, 2, 1]);
    case 'filter_blur':
      return renderMatrix([1, 1, 1, 1, 2, 1, 1, 1, 1]);
    case 'filter_sharpen':
      return renderMatrix([0, 0, 0, 0, 2, 0, 0, 0, 0]);
    case 'filter_emboss':
      return renderMatrix([0, 0, 1, 0, 1, 0, 2, 0, 0]);
    case 'edge_detection_sobel':
      return renderMatrix([2, 1, 0, 2, 1, 0, 2, 1, 0]);
    case 'geometry_mirroring':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          <line x1="12" y1="3" x2="12" y2="21" stroke="#F5B014" strokeWidth="1.5" strokeDasharray="2 2" />
          <polygon points="5,8 10,12 5,16" fill="#F5B014" fillOpacity="0.85" />
          <polygon points="19,8 14,12 19,16" fill="#8C95A4" fillOpacity="0.65" />
        </svg>
      );
    case 'intensity_negative':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          <line x1="4" y1="5" x2="20" y2="19" stroke="#F5B014" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'intensity_brightness':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          <line x1="4" y1="16" x2="17" y2="5" stroke="#F5B014" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="4" y1="19" x2="20" y2="6" stroke="#8C95A4" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'segmentation_threshold':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          <polyline points="4,18 12,18 12,6 20,6" fill="none" stroke="#F5B014" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'histogram_equalization':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          {[12, 13, 11, 13, 12].map((h, i) => (
            <rect key={i} x={4 + i * 3.4} y={20 - h} width="2.4" height={h} fill="#F5B014" fillOpacity={0.85} />
          ))}
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
          <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#0B0D10" stroke="#282D37" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#F5B014" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2" fill="#F5B014" />
        </svg>
      );
  }
};

export const OperationLibrary: React.FC<OperationLibraryProps> = ({
  operations,
  onAddOperation,
  onInspectOperation,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(
    'Operasi Morfologi dan Geometri'
  );

  const filteredOps = operations.filter(
    (op) => op.category.toLowerCase() === selectedCategory.toLowerCase()
  );

  return (
    <div className="flex flex-col h-full bg-[#14171E] overflow-hidden">
      {/* Section Title */}
      <div className="px-4 py-2.5 border-b border-[#242832] flex items-center justify-between shrink-0">
        <h2 className="text-[13px] font-semibold text-[#F3F5F8]">
          Katalog Operasi
        </h2>
        <span className="text-xs font-mono text-[#8C95A4]">
          {operations.length} algoritma
        </span>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 border-b border-[#242832] bg-[#111319] shrink-0">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-1.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#F5B014] text-[#F3F5F8] bg-[#14171E]'
                  : 'border-transparent text-[#8C95A4] hover:text-[#E2E6EE]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F5B014]' : 'text-[#6B7280]'}`} />
              <span className="truncate">{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Flat List of Operations */}
      <div className="overflow-y-auto divide-y divide-[#1E222B] flex-1">
        {filteredOps.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#8C95A4]">
            Memuat operasi dari backend...
          </div>
        ) : (
          filteredOps.map((op) => {
            const isReady = op.status === 'ready';

            return (
              <div
                key={op.id}
                className={`px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                  isReady
                    ? 'hover:bg-[#1B1F29]'
                    : 'opacity-50'
                }`}
              >
                <OperationGlyph id={op.id} />

                <div className="flex-1 min-w-0" title={op.description}>
                  <div className="text-[13px] font-medium text-[#F3F5F8] truncate">
                    {op.name}
                  </div>
                  <p className="text-[11px] text-[#8C95A4] line-clamp-2 leading-snug mt-0.5">
                    {op.description}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onInspectOperation(op)}
                    className="p-1.5 rounded text-[#8C95A4] hover:text-[#F3F5F8] hover:bg-[#242936] transition-colors cursor-pointer"
                    title="Lihat Teori & Rumus"
                  >
                    <Info className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => onAddOperation(op)}
                    disabled={!isReady}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                      isReady
                        ? 'bg-[#222733] hover:bg-[#F5B014] text-[#F3F5F8] hover:text-[#0B0D10] cursor-pointer'
                        : 'bg-[#1A1D25] text-[#6B7280] cursor-not-allowed'
                    }`}
                    title={isReady ? 'Tambahkan ke Pipeline' : 'Belum tersedia'}
                  >
                    {isReady ? (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Pilih</span>
                      </>
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
