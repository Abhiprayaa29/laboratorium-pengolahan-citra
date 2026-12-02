import React from 'react';
import {
  Aperture,
  BookOpen,
  Layers,
  Info,
} from 'lucide-react';

interface HeaderProps {
  backendConnected: boolean | null;
  onOpenPresets: () => void;
  onOpenTheory: () => void;
  onOpenAbout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  backendConnected,
  onOpenPresets,
  onOpenTheory,
  onOpenAbout,
}) => {
  return (
    <header className="h-12 shrink-0 bg-[#12151B] border-b border-[#242832] px-4 flex items-center justify-between gap-4 select-none">
      {/* Brand Identity */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded bg-[#F5B014] text-[#0B0D10] flex items-center justify-center shrink-0">
          <Aperture className="w-4 h-4 stroke-[2.4]" />
        </div>
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span className="font-bold text-sm text-[#F3F5F8] tracking-tight">
            LPCD
          </span>
          <span className="text-xs text-[#8C95A4] hidden sm:inline truncate">
            Laboratorium Pengolahan Citra Digital
          </span>
        </div>
      </div>

      {/* Telemetry & Utility Actions */}
      <div className="flex items-center gap-1.5">
        <div
          className="flex items-center gap-2 px-2.5 py-1 text-xs font-mono text-[#C7CDD8]"
          title={
            backendConnected === true
              ? 'Terhubung ke Python FastAPI + OpenCV'
              : 'Backend Python tidak terhubung'
          }
        >
          <span
            className={`w-2 h-2 rounded-full ${
              backendConnected === true
                ? 'bg-emerald-400'
                : backendConnected === false
                ? 'bg-rose-500'
                : 'bg-[#8C95A4]'
            }`}
          />
          <span className="hidden md:inline">
            {backendConnected === true
              ? 'OpenCV Ready'
              : backendConnected === false
              ? 'Offline'
              : 'Connecting...'}
          </span>
        </div>

        <div className="h-4 w-px bg-[#242832] mx-1 hidden sm:block" />

        <button
          onClick={onOpenPresets}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded text-[#E2E6EE] hover:bg-[#1E232D] transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#F5B014]" />
          <span>Preset</span>
        </button>

        <button
          onClick={onOpenTheory}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded text-[#C7CDD8] hover:text-[#F3F5F8] hover:bg-[#1E232D] transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#F5B014]" />
          <span className="hidden sm:inline">Teori & Rumus</span>
        </button>

        <button
          onClick={onOpenAbout}
          className="p-1.5 rounded text-[#8C95A4] hover:text-[#F3F5F8] hover:bg-[#1E232D] transition-colors cursor-pointer"
          title="Tentang LPCD"
        >
          <Info className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
