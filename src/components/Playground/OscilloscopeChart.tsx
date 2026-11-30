import React, { useEffect, useRef, useState } from 'react';
import { Download, Camera, Sliders } from 'lucide-react';
import { PerformanceMetrics, SimulationStatePoint } from '../../types/controls';

interface OscilloscopeChartProps {
  history: SimulationStatePoint[];
  metrics: PerformanceMetrics;
  modelType: string;
  onClear: () => void;
}

export const OscilloscopeChart: React.FC<OscilloscopeChartProps> = ({
  history,
  metrics,
  modelType,
  onClear,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Visible signal toggles
  const [showOutput, setShowOutput] = useState(true);
  const [showSetpoint, setShowSetpoint] = useState(true);
  const [showError, setShowError] = useState(true);
  const [showControlEffort, setShowControlEffort] = useState(true);
  const [timeWindowSec, setTimeWindowSec] = useState<number>(10);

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

    if (history.length === 0) {
      ctx.font = '12px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText('Waiting for simulation signal stream...', width / 2, height / 2);
      return;
    }

    const paddingLeft = 50;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 30;
    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;

    const latestTime = history[history.length - 1].time;
    const startTime = Math.max(0, latestTime - timeWindowSec);

    // Filter points in window
    const pointsInWindow = history.filter((p) => p.time >= startTime);

    // Calculate Y range
    let minY = -1.0;
    let maxY = 2.0;

    if (modelType === 'cartpole') {
      minY = -30;
      maxY = 30;
    } else if (modelType === 'drone') {
      minY = 0;
      maxY = 8;
    } else if (modelType === 'mass-spring') {
      minY = -15;
      maxY = 15;
    }

    // Dynamic auto-scaling to avoid clipping
    pointsInWindow.forEach((p) => {
      if (showOutput) {
        if (p.output < minY) minY = Math.floor(p.output - 1);
        if (p.output > maxY) maxY = Math.ceil(p.output + 1);
      }
      if (showSetpoint) {
        if (p.setpoint < minY) minY = Math.floor(p.setpoint - 1);
        if (p.setpoint > maxY) maxY = Math.ceil(p.setpoint + 1);
      }
    });

    const yRange = maxY - minY || 1;

    const toScreenX = (t: number) =>
      paddingLeft + ((t - startTime) / timeWindowSec) * plotWidth;
    const toScreenY = (yVal: number) =>
      paddingTop + plotHeight - ((yVal - minY) / yRange) * plotHeight;

    // Draw grid background
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
    ctx.lineWidth = 1;

    // Horizontal grid lines
    const numYDivisions = 5;
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';

    for (let i = 0; i <= numYDivisions; i++) {
      const yVal = minY + (i / numYDivisions) * yRange;
      const sy = toScreenY(yVal);

      ctx.beginPath();
      ctx.moveTo(paddingLeft, sy);
      ctx.lineTo(width - paddingRight, sy);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText(yVal.toFixed(1), paddingLeft - 8, sy + 3);
    }

    // Vertical time grid lines
    const numXDivisions = 6;
    ctx.textAlign = 'center';
    for (let i = 0; i <= numXDivisions; i++) {
      const tVal = startTime + (i / numXDivisions) * timeWindowSec;
      const sx = toScreenX(tVal);

      ctx.beginPath();
      ctx.moveTo(sx, paddingTop);
      ctx.lineTo(sx, height - paddingBottom);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText(`${tVal.toFixed(1)}s`, sx, height - paddingBottom + 16);
    }

    // Zero-line accent
    if (minY <= 0 && maxY >= 0) {
      const zeroY = toScreenY(0);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(paddingLeft, zeroY);
      ctx.lineTo(width - paddingRight, zeroY);
      ctx.stroke();
    }

    // Trace 1: Setpoint r(t) (Dashed Amber)
    if (showSetpoint && pointsInWindow.length > 1) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      pointsInWindow.forEach((p, idx) => {
        const sx = toScreenX(p.time);
        const sy = toScreenY(p.setpoint);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Trace 2: Output y(t) (Cyan Solid)
    if (showOutput && pointsInWindow.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      pointsInWindow.forEach((p, idx) => {
        const sx = toScreenX(p.time);
        const sy = toScreenY(p.output);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Trace 3: Error e(t) (Rose Solid)
    if (showError && pointsInWindow.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      pointsInWindow.forEach((p, idx) => {
        const sx = toScreenX(p.time);
        const sy = toScreenY(p.error);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Trace 4: Scaled Control Effort u(t) (Purple)
    if (showControlEffort && pointsInWindow.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      // Scale u to fit within the lower half of the chart nicely
      const uMax = 25;
      pointsInWindow.forEach((p, idx) => {
        const normU = (p.controlEffort / uMax) * (yRange * 0.25);
        const sx = toScreenX(p.time);
        const sy = toScreenY(minY + yRange * 0.25 + normU);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.restore();
    }

  }, [history, timeWindowSec, showOutput, showSetpoint, showError, showControlEffort, modelType]);

  // Export CSV
  const handleExportCSV = () => {
    if (history.length === 0) return;
    const header = 'Time(s),Setpoint,Output,Error,ControlEffort\n';
    const rows = history
      .map(
        (p) =>
          `${p.time.toFixed(4)},${p.setpoint.toFixed(4)},${p.output.toFixed(4)},${p.error.toFixed(4)},${p.controlEffort.toFixed(4)}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `controlsim_${modelType}_data.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Screenshot
  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imgUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = imgUrl;
    link.download = `controlsim_${modelType}_oscilloscope.png`;
    link.click();
  };

  return (
    <div className="flex flex-col gap-3 p-4 bg-slate-900 border border-slate-800 rounded-xl">
      {/* Top Bar with Signal Toggles and Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-200">Signals:</span>
          <button
            onClick={() => setShowOutput(!showOutput)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
              showOutput ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="w-2.5 h-0.5 bg-sky-400 rounded-full inline-block" />
            Output y(t)
          </button>
          <button
            onClick={() => setShowSetpoint(!showSetpoint)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
              showSetpoint ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="w-2.5 h-0.5 bg-amber-400 rounded-full inline-block" />
            Setpoint r(t)
          </button>
          <button
            onClick={() => setShowError(!showError)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
              showError ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="w-2.5 h-0.5 bg-rose-400 rounded-full inline-block" />
            Error e(t)
          </button>
          <button
            onClick={() => setShowControlEffort(!showControlEffort)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
              showControlEffort ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="w-2.5 h-0.5 bg-purple-400 rounded-full inline-block" />
            Effort u(t)
          </button>
        </div>

        {/* Time Window & Export Buttons */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5">
            {[5, 10, 20].map((sec) => (
              <button
                key={sec}
                onClick={() => setTimeWindowSec(sec)}
                className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                  timeWindowSec === sec ? 'bg-slate-700 text-sky-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <button
            onClick={handleSnapshot}
            title="Export oscilloscope capture as PNG"
            className="flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Capture</span>
          </button>
          <button
            onClick={handleExportCSV}
            title="Download full simulation telemetry CSV"
            className="flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            onClick={onClear}
            className="px-2.5 py-1 text-slate-400 hover:text-rose-400 bg-slate-800/60 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="w-full h-[220px] bg-slate-950 rounded-lg border border-slate-800/80 overflow-hidden relative">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>

      {/* Real-Time Performance Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-800/60 font-mono text-[11px]">
        <div className="flex flex-col px-2 py-1 bg-slate-950/60 rounded border border-slate-800/40">
          <span className="text-slate-400">Rise Time (Tr)</span>
          <span className="text-slate-200 font-semibold">
            {metrics.riseTime !== null ? `${metrics.riseTime.toFixed(2)}s` : '—'}
          </span>
        </div>
        <div className="flex flex-col px-2 py-1 bg-slate-950/60 rounded border border-slate-800/40">
          <span className="text-slate-400">Peak Overshoot (Mp)</span>
          <span className={`font-semibold ${metrics.overshootPercent > 25 ? 'text-amber-400' : 'text-slate-200'}`}>
            {metrics.overshootPercent.toFixed(1)}%
          </span>
        </div>
        <div className="flex flex-col px-2 py-1 bg-slate-950/60 rounded border border-slate-800/40">
          <span className="text-slate-400">Settling Time (Ts 2%)</span>
          <span className="text-slate-200 font-semibold">
            {metrics.settlingTime !== null ? `${metrics.settlingTime.toFixed(2)}s` : '—'}
          </span>
        </div>
        <div className="flex flex-col px-2 py-1 bg-slate-950/60 rounded border border-slate-800/40">
          <span className="text-slate-400">Steady Error (ess)</span>
          <span className={`font-semibold ${metrics.steadyStateError < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {metrics.steadyStateError.toFixed(3)}
          </span>
        </div>
      </div>
    </div>
  );
};
