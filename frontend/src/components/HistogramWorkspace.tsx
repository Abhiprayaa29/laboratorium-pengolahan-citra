import React, { useState, useMemo } from 'react';
import type { HistogramData, ImageStats } from '../types';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface HistogramWorkspaceProps {
  originalHistogram: HistogramData | null;
  processedHistogram: HistogramData | null;
  activeStats: ImageStats | null;
  selectedOperationName?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const HistogramWorkspace: React.FC<HistogramWorkspaceProps> = ({
  originalHistogram,
  processedHistogram,
  activeStats,
  selectedOperationName,
  isExpanded = false,
  onToggleExpand,
}) => {
  const [selectedChannel, setSelectedChannel] = useState<'rgb' | 'gray' | 'red' | 'green' | 'blue'>('rgb');
  const [compareMode, setCompareMode] = useState<'processed' | 'original' | 'compare'>('compare');

  const chartData = useMemo(() => {
    const hist = processedHistogram || originalHistogram;
    if (!hist) return [];

    const orig = originalHistogram;
    const proc = processedHistogram;

    return hist.bins_range.map((bin) => ({
      bin,
      orig_gray: orig?.grayscale?.[bin] ?? 0,
      orig_r: orig?.red?.[bin] ?? 0,
      orig_g: orig?.green?.[bin] ?? 0,
      orig_b: orig?.blue?.[bin] ?? 0,
      proc_gray: proc?.grayscale?.[bin] ?? (orig?.grayscale?.[bin] ?? 0),
      proc_r: proc?.red?.[bin] ?? (orig?.red?.[bin] ?? 0),
      proc_g: proc?.green?.[bin] ?? (orig?.green?.[bin] ?? 0),
      proc_b: proc?.blue?.[bin] ?? (orig?.blue?.[bin] ?? 0),
    }));
  }, [originalHistogram, processedHistogram]);

  const stats = activeStats || processedHistogram?.stats || originalHistogram?.stats;

  return (
    <div className="bg-[#14171E] flex flex-col h-full overflow-hidden">
      {/* Header & Controls */}
      <div className="px-4 py-2 border-b border-[#242832] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-[13px] font-semibold text-[#F3F5F8]">
            Histogram 256-Bin
            {selectedOperationName && (
              <span className="text-xs font-normal text-[#F5B014] ml-2">
                · {selectedOperationName}
              </span>
            )}
          </h2>

          {stats && (
            <div className="hidden xl:flex items-center gap-3 text-[11px] font-mono text-[#8C95A4] border-l border-[#242832] pl-3">
              <span>Min <strong className="text-[#F3F5F8]">{stats.min_intensity}</strong></span>
              <span>Max <strong className="text-[#F3F5F8]">{stats.max_intensity}</strong></span>
              <span>Mean <strong className="text-[#F5B014]">{stats.mean}</strong></span>
              <span>Std <strong className="text-[#F3F5F8]">{stats.std_dev}</strong></span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 bg-[#0E1015] p-0.5 rounded border border-[#242832] text-xs">
            <button
              onClick={() => setCompareMode('compare')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                compareMode === 'compare'
                  ? 'bg-[#222733] text-[#F5B014] font-semibold'
                  : 'text-[#8C95A4] hover:text-[#F3F5F8]'
              }`}
            >
              Komparasi
            </button>
            <button
              onClick={() => setCompareMode('processed')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                compareMode === 'processed'
                  ? 'bg-[#222733] text-[#F5B014] font-semibold'
                  : 'text-[#8C95A4] hover:text-[#F3F5F8]'
              }`}
            >
              Hasil
            </button>
            <button
              onClick={() => setCompareMode('original')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                compareMode === 'original'
                  ? 'bg-[#222733] text-[#F5B014] font-semibold'
                  : 'text-[#8C95A4] hover:text-[#F3F5F8]'
              }`}
            >
              Asli
            </button>
          </div>

          <div className="flex items-center gap-0.5 bg-[#0E1015] p-0.5 rounded border border-[#242832] text-xs font-mono">
            <button
              onClick={() => setSelectedChannel('rgb')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                selectedChannel === 'rgb' ? 'bg-[#222733] text-[#F3F5F8] font-semibold' : 'text-[#8C95A4]'
              }`}
            >
              RGB
            </button>
            <button
              onClick={() => setSelectedChannel('gray')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                selectedChannel === 'gray' ? 'bg-[#222733] text-[#F5B014] font-semibold' : 'text-[#8C95A4]'
              }`}
            >
              Luma
            </button>
            <button
              onClick={() => setSelectedChannel('red')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                selectedChannel === 'red' ? 'bg-[#222733] text-rose-400 font-semibold' : 'text-[#8C95A4]'
              }`}
            >
              R
            </button>
            <button
              onClick={() => setSelectedChannel('green')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                selectedChannel === 'green' ? 'bg-[#222733] text-emerald-400 font-semibold' : 'text-[#8C95A4]'
              }`}
            >
              G
            </button>
            <button
              onClick={() => setSelectedChannel('blue')}
              className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                selectedChannel === 'blue' ? 'bg-[#222733] text-sky-400 font-semibold' : 'text-[#8C95A4]'
              }`}
            >
              B
            </button>
          </div>

          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="p-1.5 rounded bg-[#0E1015] border border-[#242832] text-[#8C95A4] hover:text-[#F5B014] transition-colors cursor-pointer"
              title={isExpanded ? 'Perkecil panel histogram' : 'Perbesar panel histogram'}
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Chart Graphic Area */}
      <div className="px-3 pt-3 pb-2 flex-1 min-h-0 bg-[#0E1015]">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-[#8C95A4]">
            Memuat distribusi intensitas 256-bin...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#1C2029" strokeDasharray="2 2" vertical={false} />
              <XAxis
                dataKey="bin"
                ticks={[0, 64, 128, 192, 255]}
                tick={{ fontSize: 10, fill: '#8C95A4', fontFamily: 'JetBrains Mono' }}
                stroke="#242832"
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#8C95A4', fontFamily: 'JetBrains Mono' }}
                stroke="#242832"
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-[#14171E] border border-[#343A46] text-[#F3F5F8] px-2.5 py-1.5 rounded text-[11px] font-mono">
                        <p className="font-semibold border-b border-[#242832] pb-1 mb-1 text-[#F5B014]">
                          Bin {label}
                        </p>
                        {payload.map((p) => (
                          <p key={p.name} style={{ color: p.color }}>
                            {p.name}: {Number(p.value).toLocaleString()} px
                          </p>
                        ))}
                      </div>
                    );
                  }
                  return null;
                }}
              />

              {selectedChannel === 'rgb' && (
                <>
                  {compareMode === 'compare' && (
                    <>
                      <Area
                        type="monotone"
                        dataKey="orig_r"
                        name="Asli (Red)"
                        stroke="#f43f5e"
                        strokeOpacity={0.55}
                        strokeDasharray="3 3"
                        fill="none"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="orig_g"
                        name="Asli (Green)"
                        stroke="#10b981"
                        strokeOpacity={0.55}
                        strokeDasharray="3 3"
                        fill="none"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="orig_b"
                        name="Asli (Blue)"
                        stroke="#38bdf8"
                        strokeOpacity={0.55}
                        strokeDasharray="3 3"
                        fill="none"
                        isAnimationActive={false}
                      />
                    </>
                  )}
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_r' : 'proc_r'}
                    name={compareMode === 'original' ? 'Asli (Red)' : 'Hasil (Red)'}
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_g' : 'proc_g'}
                    name={compareMode === 'original' ? 'Asli (Green)' : 'Hasil (Green)'}
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_b' : 'proc_b'}
                    name={compareMode === 'original' ? 'Asli (Blue)' : 'Hasil (Blue)'}
                    stroke="#38bdf8"
                    fill="#38bdf8"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                </>
              )}

              {selectedChannel === 'gray' && (
                <>
                  {compareMode === 'compare' && (
                    <Area
                      type="monotone"
                      dataKey="orig_gray"
                      name="Asli (Luma)"
                      stroke="#94a3b8"
                      fill="#94a3b8"
                      fillOpacity={0.12}
                      strokeDasharray="3 3"
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_gray' : 'proc_gray'}
                    name={compareMode === 'original' ? 'Asli (Luma)' : 'Hasil (Luma)'}
                    stroke="#F5B014"
                    fill="#F5B014"
                    fillOpacity={0.25}
                    isAnimationActive={false}
                  />
                </>
              )}

              {selectedChannel === 'red' && (
                <>
                  {compareMode === 'compare' && (
                    <Area
                      type="monotone"
                      dataKey="orig_r"
                      name="Asli (Red)"
                      stroke="#94a3b8"
                      fill="#94a3b8"
                      fillOpacity={0.12}
                      strokeDasharray="3 3"
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_r' : 'proc_r'}
                    name={compareMode === 'original' ? 'Asli (Red)' : 'Hasil (Red)'}
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.28}
                    isAnimationActive={false}
                  />
                </>
              )}

              {selectedChannel === 'green' && (
                <>
                  {compareMode === 'compare' && (
                    <Area
                      type="monotone"
                      dataKey="orig_g"
                      name="Asli (Green)"
                      stroke="#94a3b8"
                      fill="#94a3b8"
                      fillOpacity={0.12}
                      strokeDasharray="3 3"
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_g' : 'proc_g'}
                    name={compareMode === 'original' ? 'Asli (Green)' : 'Hasil (Green)'}
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.28}
                    isAnimationActive={false}
                  />
                </>
              )}

              {selectedChannel === 'blue' && (
                <>
                  {compareMode === 'compare' && (
                    <Area
                      type="monotone"
                      dataKey="orig_b"
                      name="Asli (Blue)"
                      stroke="#94a3b8"
                      fill="#94a3b8"
                      fillOpacity={0.12}
                      strokeDasharray="3 3"
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={compareMode === 'original' ? 'orig_b' : 'proc_b'}
                    name={compareMode === 'original' ? 'Asli (Blue)' : 'Hasil (Blue)'}
                    stroke="#38bdf8"
                    fill="#38bdf8"
                    fillOpacity={0.28}
                    isAnimationActive={false}
                  />
                </>
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
