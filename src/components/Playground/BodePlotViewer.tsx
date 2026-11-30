import React, { useEffect, useRef } from 'react';
import { BodeAnalysisResult, computeBodeData } from '../../simulations/transferFunction';
import { TransferFunctionParameters } from '../../types/controls';

interface BodePlotViewerProps {
  params: TransferFunctionParameters;
}

export const BodePlotViewer: React.FC<BodePlotViewerProps> = ({ params }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bodeData: BodeAnalysisResult = computeBodeData(params);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Two plots stacked:
    // Top plot: Magnitude (dB) vs log(w)
    // Bottom plot: Phase (deg) vs log(w)
    const padL = 45;
    const padR = 20;
    const padTop = 22;
    const gap = 30;
    const plotH = (height - padTop - gap - 35) / 2;
    const plotW = width - padL - padR;

    const minFreq = 0.05;
    const maxFreq = 100.0;
    const logMin = Math.log10(minFreq);
    const logMax = Math.log10(maxFreq);

    const toScreenX = (w: number) => {
      const logW = Math.log10(Math.max(minFreq, Math.min(maxFreq, w)));
      return padL + ((logW - logMin) / (logMax - logMin)) * plotW;
    };

    // Magnitude Plot range: -40 dB to +40 dB
    const magMinDb = -40;
    const magMaxDb = 40;
    const toMagY = (db: number) => {
      const clamped = Math.max(magMinDb, Math.min(magMaxDb, db));
      return padTop + plotH - ((clamped - magMinDb) / (magMaxDb - magMinDb)) * plotH;
    };

    // Phase Plot range: -270 deg to 0 deg
    const phaseMinDeg = -270;
    const phaseMaxDeg = 0;
    const phaseTop = padTop + plotH + gap;
    const toPhaseY = (deg: number) => {
      const clamped = Math.max(phaseMinDeg, Math.min(phaseMaxDeg, deg));
      return phaseTop + plotH - ((clamped - phaseMinDeg) / (phaseMaxDeg - phaseMinDeg)) * plotH;
    };

    // 1. Grid lines for decade frequencies: 0.1, 1, 10, 100 rad/s
    const decades = [0.1, 1, 10, 100];
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
    ctx.lineWidth = 1;
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';

    decades.forEach((dec) => {
      const sx = toScreenX(dec);
      // Top plot
      ctx.beginPath();
      ctx.moveTo(sx, padTop);
      ctx.lineTo(sx, padTop + plotH);
      ctx.stroke();

      // Bottom plot
      ctx.beginPath();
      ctx.moveTo(sx, phaseTop);
      ctx.lineTo(sx, phaseTop + plotH);
      ctx.stroke();

      // Frequency label at bottom
      ctx.fillStyle = '#64748b';
      ctx.fillText(`${dec} rad/s`, sx, phaseTop + plotH + 16);
    });

    // 2. Magnitude Plot Y-grid & Zero dB Line
    ctx.textAlign = 'right';
    [-40, -20, 0, 20, 40].forEach((db) => {
      const sy = toMagY(db);
      ctx.strokeStyle = db === 0 ? '#475569' : 'rgba(51, 65, 85, 0.4)';
      ctx.lineWidth = db === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(padL, sy);
      ctx.lineTo(width - padR, sy);
      ctx.stroke();

      ctx.fillStyle = db === 0 ? '#38bdf8' : '#64748b';
      ctx.fillText(`${db}dB`, padL - 6, sy + 3);
    });

    // Title Magnitude
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText('OPEN-LOOP MAGNITUDE |L(jω)| (dB)', padL, padTop - 8);

    // Plot Magnitude curve
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    bodeData.points.forEach((p, idx) => {
      const sx = toScreenX(p.frequency);
      const sy = toMagY(p.magnitudeDb);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();

    // 3. Phase Plot Y-grid & -180 deg Line
    [-270, -180, -90, 0].forEach((deg) => {
      const sy = toPhaseY(deg);
      ctx.strokeStyle = deg === -180 ? '#f43f5e' : 'rgba(51, 65, 85, 0.4)';
      ctx.lineWidth = deg === -180 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(padL, sy);
      ctx.lineTo(width - padR, sy);
      ctx.stroke();

      ctx.fillStyle = deg === -180 ? '#f43f5e' : '#64748b';
      ctx.fillText(`${deg}°`, padL - 6, sy + 3);
    });

    // Title Phase
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#fb7185';
    ctx.textAlign = 'left';
    ctx.fillText('PHASE ANGLE ∠L(jω) (deg)', padL, phaseTop - 8);

    // Plot Phase curve
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    bodeData.points.forEach((p, idx) => {
      const sx = toScreenX(p.frequency);
      const sy = toPhaseY(p.phaseDeg);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();

    // 4. Mark Gain Margin and Phase Margin
    if (bodeData.gainCrossoverFreq !== null && bodeData.phaseMarginDeg !== null) {
      const gx = toScreenX(bodeData.gainCrossoverFreq);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, padTop);
      ctx.lineTo(gx, phaseTop + plotH);
      ctx.stroke();

      // Phase Margin vertical marker
      const p180 = toPhaseY(-180);
      const pmY = toPhaseY(-180 + bodeData.phaseMarginDeg);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(gx, p180);
      ctx.lineTo(gx, pmY);
      ctx.stroke();
      ctx.restore();
    }

  }, [params, bodeData]);

  return (
    <div className="flex flex-col gap-3 p-4 bg-slate-900 border border-slate-800 rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-slate-200">Frequency-Domain Bode Analyzer</span>
        <div className="flex items-center gap-4 font-mono text-[11px]">
          <span className="text-slate-400">
            Phase Margin (PM):{' '}
            <span
              className={`font-semibold ${
                bodeData.phaseMarginDeg !== null && bodeData.phaseMarginDeg > 35
                  ? 'text-emerald-400'
                  : 'text-amber-400'
              }`}
            >
              {bodeData.phaseMarginDeg !== null ? `${bodeData.phaseMarginDeg.toFixed(1)}°` : 'Infinite / Stable'}
            </span>
          </span>
          <span className="text-slate-400">
            Gain Margin (GM):{' '}
            <span className="font-semibold text-sky-400">
              {bodeData.gainMarginDb !== null ? `${bodeData.gainMarginDb.toFixed(1)} dB` : 'Infinite'}
            </span>
          </span>
        </div>
      </div>

      <div className="w-full h-[270px] bg-slate-950 rounded-lg border border-slate-800/80 overflow-hidden relative">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>

      <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
        <span>Stability criterion: Phase Margin &gt; 45° yields well-damped transient response</span>
        <span>ωgc: {bodeData.gainCrossoverFreq ? `${bodeData.gainCrossoverFreq.toFixed(2)} rad/s` : 'N/A'}</span>
      </div>
    </div>
  );
};
