import React, { useEffect, useRef } from 'react';
import { ComplexPole, computePoles, SecondOrderState } from '../../simulations/transferFunction';
import { TransferFunctionParameters } from '../../types/controls';

interface TransferFunctionVisualizerProps {
  state: SecondOrderState;
  params: TransferFunctionParameters;
  onPerturb: (force: number) => void;
}

export const TransferFunctionVisualizer: React.FC<TransferFunctionVisualizerProps> = ({
  state,
  params,
  onPerturb,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poles = computePoles(params);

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

    // Left half: Physical/Analog Plant Representation (Mass-damper or electronic loop)
    // Right half: Complex s-plane pole-zero plot
    const splitX = width * 0.52;

    // 1. Draw Left Pane: Animated Physical Output Response Gauge
    ctx.save();
    const gaugeX = splitX * 0.45;
    const gaugeY = height / 2;
    const gaugeRadius = 70;

    // Gauge background track
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, gaugeRadius, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Setpoint tick
    const setpointAngle = -Math.PI * 0.75 + (params.inputAmplitude / 2) * (Math.PI * 1.5);
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, gaugeRadius, -Math.PI * 0.75, setpointAngle);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Output needle angle
    const normOutput = Math.max(-0.5, Math.min(2.5, state.y));
    const outputAngle = -Math.PI * 0.75 + (normOutput / 2) * (Math.PI * 1.5);

    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, gaugeRadius, -Math.PI * 0.75, outputAngle);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Needle pointer
    ctx.beginPath();
    ctx.moveTo(gaugeX, gaugeY);
    ctx.lineTo(
      gaugeX + (gaugeRadius - 10) * Math.cos(outputAngle),
      gaugeY + (gaugeRadius - 10) * Math.sin(outputAngle)
    );
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Gauge center readout
    ctx.font = '16px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(state.y.toFixed(2), gaugeX, gaugeY + 36);

    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('OUTPUT y(t)', gaugeX, gaugeY + 52);
    ctx.fillText(`TARGET: ${params.inputAmplitude.toFixed(2)}`, gaugeX, gaugeY - 25);
    ctx.restore();

    // Divider line
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 20);
    ctx.lineTo(splitX, height - 20);
    ctx.stroke();

    // 2. Right Pane: Complex s-Plane Pole-Zero Map
    const sPlaneCenterX = splitX + (width - splitX) / 2;
    const sPlaneCenterY = height / 2;
    const sPlaneScale = 14; // pixels per rad/s

    // Real and Imaginary Axes
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;

    // Real axis (sigma)
    ctx.beginPath();
    ctx.moveTo(splitX + 20, sPlaneCenterY);
    ctx.lineTo(width - 20, sPlaneCenterY);
    ctx.stroke();

    // Imaginary axis (j*omega) - Critical stability boundary
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sPlaneCenterX, 25);
    ctx.lineTo(sPlaneCenterX, height - 25);
    ctx.stroke();

    // Shaded Left-Half Plane (LHP = Asymptotically Stable)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
    ctx.fillRect(splitX + 20, 25, sPlaneCenterX - (splitX + 20), height - 50);
    ctx.restore();

    // Axis labels
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText('jω (rad/s)', sPlaneCenterX - 6, 36);
    ctx.textAlign = 'right';
    ctx.fillText('σ (Re)', width - 24, sPlaneCenterY - 8);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.textAlign = 'left';
    ctx.fillText('STABLE REGION (LHP)', splitX + 28, 40);

    // Plot Closed-Loop Poles as 'X' markers
    poles.forEach((pole: ComplexPole) => {
      const px = sPlaneCenterX + pole.real * sPlaneScale;
      const py = sPlaneCenterY - pole.imag * sPlaneScale;

      ctx.save();
      ctx.strokeStyle = pole.isStable ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 2.5;

      const sz = 7;
      ctx.beginPath();
      ctx.moveTo(px - sz, py - sz);
      ctx.lineTo(px + sz, py + sz);
      ctx.moveTo(px + sz, py - sz);
      ctx.lineTo(px - sz, py + sz);
      ctx.stroke();

      // Coordinate text
      ctx.font = '9px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      const label = `${pole.real.toFixed(1)}${pole.imag !== 0 ? ` ± j${Math.abs(pole.imag).toFixed(1)}` : ''}`;
      ctx.fillText(label, px + 10, py - 4);
      ctx.restore();
    });

    // Damping characteristics readout
    let dampingLabel = 'CRITICALLY DAMPED (ζ = 1.0)';
    if (params.zeta < 0.98) dampingLabel = `UNDERDAMPED (ζ = ${params.zeta.toFixed(2)}, OSCILLATORY)`;
    else if (params.zeta > 1.02) dampingLabel = `OVERDAMPED (ζ = ${params.zeta.toFixed(2)}, SLUGGISH)`;

    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText(dampingLabel, 20, 24);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `NATURAL FREQ ωn: ${params.wn.toFixed(1)} rad/s  |  PID: [${params.kp.toFixed(1)}, ${params.ki.toFixed(1)}, ${params.kd.toFixed(1)}]`,
      20,
      40
    );

  }, [state, params, poles]);

  return (
    <div className="relative w-full h-[320px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-inner flex flex-col justify-between">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-pointer"
        onClick={() => onPerturb(5)}
      />
      <div className="absolute bottom-2 right-3 pointer-events-none text-[11px] font-mono text-slate-500">
        Left: Dynamic Output Gauge · Right: Complex s-Plane Poles (Click to perturb)
      </div>
    </div>
  );
};
