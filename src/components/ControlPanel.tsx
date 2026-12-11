import React, { useState } from 'react';
import {
  CheckCircle2,
  CopyCheck,
  Download,
  RotateCcw,
  Share2,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  type ExportOptions,
  type ImageItemState,
  type OutputFormatOption,
} from '../lib/imageProcessor';
import {
  PRESET_LABELS,
  type WatermarkParams,
  type WatermarkPresetId,
} from '../lib/watermarkEngine';

interface ControlPanelProps {
  item: ImageItemState;
  exportOptions: ExportOptions;
  itemCount: number;
  canShareFile?: boolean;
  onToggleRemoveLogo: (enabled: boolean) => void;
  onChangePreset: (preset: WatermarkPresetId) => void;
  onChangeParams: (patch: Partial<WatermarkParams>) => void;
  onReDetect: () => void;
  onApplyParamsToAll: () => void;
  onChangeExportOptions: (patch: Partial<ExportOptions>) => void;
  onDownloadCurrent: () => void;
  onShareCurrent?: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  item,
  exportOptions,
  itemCount,
  canShareFile = false,
  onToggleRemoveLogo,
  onChangePreset,
  onChangeParams,
  onReDetect,
  onApplyParamsToAll,
  onChangeExportOptions,
  onDownloadCurrent,
  onShareCurrent,
}) => {
  const [appliedFlash, setAppliedFlash] = useState(false);

  const { params } = item;

  const handleApplyAll = () => {
    onApplyParamsToAll();
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 1800);
  };

  return (
    <aside className="w-full lg:w-88 shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-800/80 bg-zinc-950/60 overflow-y-visible lg:overflow-y-auto p-3.5 space-y-3.5">
      {/* Card 1: Watermark Removal */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Xóa Logo Flow / Gemini
            </h2>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={item.removeLogo}
              onChange={(e) => onToggleRemoveLogo(e.target.checked)}
            />
            <div className="w-9 h-5 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
          </label>
        </div>

        <div className={item.removeLogo ? 'space-y-3' : 'space-y-3 opacity-45 pointer-events-none'}>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Kiểu logo &amp; vị trí
            </label>
            <select
              value={item.presetId}
              onChange={(e) => onChangePreset(e.target.value as WatermarkPresetId)}
              className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            >
              {(Object.keys(PRESET_LABELS) as WatermarkPresetId[]).map((key) => (
                <option key={key} value={key}>
                  {PRESET_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 pt-1 border-t border-zinc-800/70">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Sliders className="w-3 h-3" />
                <span>Tinh chỉnh thủ công</span>
              </span>
              <button
                type="button"
                onClick={onReDetect}
                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Dò lại tự động</span>
              </button>
            </div>

            {/* X & Y */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Tọa độ X</span>
                  <span className="font-mono text-zinc-200">{params.cx.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={Math.max(16, Math.round(item.width * 0.5))}
                  max={item.width - 12}
                  step={0.5}
                  value={params.cx}
                  onChange={(e) => onChangeParams({ cx: Number(e.target.value) })}
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Tọa độ Y</span>
                  <span className="font-mono text-zinc-200">{params.cy.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={Math.max(16, Math.round(item.height * 0.5))}
                  max={item.height - 12}
                  step={0.5}
                  value={params.cy}
                  onChange={(e) => onChangeParams({ cy: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Radius & Curve */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Bán kính (R)</span>
                  <span className="font-mono text-zinc-200">{params.radius.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={10}
                  max={140}
                  step={0.25}
                  value={params.radius}
                  onChange={(e) => onChangeParams({ radius: Number(e.target.value) })}
                />
              </div>

              <div title="Điều chỉnh độ bo tròn đầu cánh sao (0.00 = Gemini nhọn, 0.34 = Google Flow 2K)">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Độ mở cánh sao</span>
                  <span className="font-mono text-zinc-200">{params.curveA.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={params.curveA}
                  onChange={(e) => {
                    const nextA = Number(e.target.value);
                    onChangeParams({
                      curveA: nextA,
                      curveB: Math.max(0.2, Number((0.45 - 0.44 * nextA).toFixed(3))),
                    });
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">Độ mờ logo (Alpha α)</span>
                <span className="font-mono text-emerald-300">
                  {Math.round(params.alpha * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={5}
                max={75}
                step={0.5}
                value={Math.round(params.alpha * 1000) / 10}
                onChange={(e) =>
                  onChangeParams({ alpha: Number(e.target.value) / 100 })
                }
              />
            </div>

            {/* Feather & Edge polish */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Mềm viền (σ)</span>
                  <span className="font-mono text-zinc-200">{params.feather.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={params.feather}
                  onChange={(e) => onChangeParams({ feather: Number(e.target.value) })}
                />
              </div>

              <div title="Mở rộng vùng làm sạch viền xung quanh logo (giữ nguyên nét ảnh, xóa sạch viền mờ JPEG)">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Mở rộng xóa viền</span>
                  <span className="font-mono text-zinc-200">
                    {params.edgeExpand.toFixed(1)} px
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0}
                  max={6}
                  step={0.1}
                  value={params.edgeExpand}
                  onChange={(e) =>
                    onChangeParams({ edgeExpand: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </div>

          {itemCount > 1 && (
            <button
              type="button"
              onClick={handleApplyAll}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 transition-colors cursor-pointer"
            >
              {appliedFlash ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Đã áp dụng cho tất cả!</span>
                </>
              ) : (
                <>
                  <CopyCheck className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Áp dụng thông số này cho tất cả ảnh</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Card 2: Export Options */}
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-3.5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
          Xuất ảnh đã xóa logo
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Định dạng
            </label>
            <select
              value={exportOptions.outputFormat}
              onChange={(e) =>
                onChangeExportOptions({
                  outputFormat: e.target.value as OutputFormatOption,
                })
              }
              className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            >
              <option value="original">Giữ định dạng gốc</option>
              <option value="image/png">PNG (Không nén)</option>
              <option value="image/jpeg">JPG</option>
              <option value="image/webp">WebP</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Hậu tố tên file
            </label>
            <input
              type="text"
              value={exportOptions.filenameSuffix}
              onChange={(e) =>
                onChangeExportOptions({ filenameSuffix: e.target.value })
              }
              placeholder="_nologo"
              className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs font-mono text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            />
          </div>
        </div>

        {(exportOptions.outputFormat === 'image/jpeg' ||
          exportOptions.outputFormat === 'image/webp' ||
          (exportOptions.outputFormat === 'original' &&
            item.originalMime !== 'image/png')) && (
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-zinc-400">Chất lượng nén</span>
              <span className="font-mono text-zinc-200">
                {Math.round(exportOptions.quality * 100)}%
              </span>
            </div>
            <input
              type="range"
              className="studio-slider w-full"
              min={70}
              max={100}
              step={1}
              value={Math.round(exportOptions.quality * 100)}
              onChange={(e) =>
                onChangeExportOptions({ quality: Number(e.target.value) / 100 })
              }
            />
          </div>
        )}

        <div className="space-y-2">
          {canShareFile && onShareCurrent && (
            <button
              type="button"
              onClick={onShareCurrent}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-cyan-300" />
              <span>Lưu vào Ảnh / Chia sẻ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadCurrent}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-colors cursor-pointer shadow-md shadow-emerald-500/20"
          >
            <Download className="w-4 h-4" />
            <span>Tải ảnh này về máy</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
