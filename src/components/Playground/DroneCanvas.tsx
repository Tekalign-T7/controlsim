import React, { useEffect, useRef } from 'react';
import { DroneState } from '../../simulations/drone';
import { DroneParameters } from '../../types/controls';

interface DroneCanvasProps {
  state: DroneState;
  params: DroneParameters;
  onPerturb: (force: number) => void;
  onSetAltitude?: (alt: number) => void;
}

export const DroneCanvas: React.FC<DroneCanvasProps> = ({
  state,
  params,
  onPerturb,
  onSetAltitude,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    // Altitude mapping: 0m at bottom (height - 35), 8m at top (40)
    const groundY = height - 35;
    const ceilingY = 40;
    const maxMeters = 8.0;
    const pixelsPerMeter = (groundY - ceilingY) / maxMeters;

    const toScreenY = (meters: number) => groundY - meters * pixelsPerMeter;
    const toMeters = (screenY: number) => Math.max(0, (groundY - screenY) / pixelsPerMeter);

    // 1. Draw Altimeter Grid and Ruler on left
    const rulerX = 54;
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';

    for (let m = 0; m <= maxMeters; m += 1) {
      const sy = toScreenY(m);
      ctx.beginPath();
      ctx.moveTo(rulerX - 8, sy);
      ctx.lineTo(rulerX, sy);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText(`${m}m`, rulerX - 12, sy + 3.5);

      // Light horizontal guideline
      ctx.save();
      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
      ctx.beginPath();
      ctx.moveTo(rulerX + 10, sy);
      ctx.lineTo(width - 20, sy);
      ctx.stroke();
      ctx.restore();
    }

    // Ground platform
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(rulerX + 10, groundY, width - rulerX - 30, 8);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(rulerX + 10, groundY, width - rulerX - 30, 8);

    // 2. Draw Target Altitude Marker
    const targetSy = toScreenY(params.targetAltitude);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rulerX + 10, targetSy);
    ctx.lineTo(width - 20, targetSy);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText(`TARGET SETPOINT: ${params.targetAltitude.toFixed(1)}m`, width - 180, targetSy - 6);
    ctx.restore();

    // 3. Drone Position and Render
    const droneCenterX = (width + rulerX) / 2;
    const droneSy = toScreenY(state.altitude);

    // Thrust exhaust downwash particles / glow
    if (state.thrust > 1.0) {
      const exhaustLen = Math.min(45, (state.thrust / params.maxThrust) * 60);
      const exhaustGrad = ctx.createLinearGradient(0, droneSy, 0, droneSy + exhaustLen);
      exhaustGrad.addColorStop(0, 'rgba(56, 189, 248, 0.6)');
      exhaustGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      // Left rotor exhaust
      ctx.fillStyle = exhaustGrad;
      ctx.beginPath();
      ctx.moveTo(droneCenterX - 45, droneSy + 6);
      ctx.lineTo(droneCenterX - 55, droneSy + 6 + exhaustLen);
      ctx.lineTo(droneCenterX - 35, droneSy + 6 + exhaustLen);
      ctx.closePath();
      ctx.fill();

      // Right rotor exhaust
      ctx.beginPath();
      ctx.moveTo(droneCenterX + 45, droneSy + 6);
      ctx.lineTo(droneCenterX + 35, droneSy + 6 + exhaustLen);
      ctx.lineTo(droneCenterX + 55, droneSy + 6 + exhaustLen);
      ctx.closePath();
      ctx.fill();
    }

    // Drone Arms (Carbon Fiber)
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(droneCenterX - 48, droneSy);
    ctx.lineTo(droneCenterX + 48, droneSy);
    ctx.stroke();

    // Landing skids
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(droneCenterX - 24, droneSy + 6);
    ctx.lineTo(droneCenterX - 20, droneSy + 16);
    ctx.lineTo(droneCenterX - 32, droneSy + 16);
    ctx.moveTo(droneCenterX + 24, droneSy + 6);
    ctx.lineTo(droneCenterX + 20, droneSy + 16);
    ctx.lineTo(droneCenterX + 32, droneSy + 16);
    ctx.stroke();

    // Central avionics body
    const bodyGrad = ctx.createLinearGradient(0, droneSy - 10, 0, droneSy + 10);
    bodyGrad.addColorStop(0, '#0284c7');
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(droneCenterX - 20, droneSy - 8, 40, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Motor pods
    [-46, 46].forEach((mx) => {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(droneCenterX + mx - 5, droneSy - 5, 10, 10);
      ctx.strokeRect(droneCenterX + mx - 5, droneSy - 5, 10, 10);

      // Spinning propeller disk
      const propSpeed = state.time * 60;
      const propW = 28 * Math.cos(propSpeed);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(droneCenterX + mx - propW, droneSy - 6);
      ctx.lineTo(droneCenterX + mx + propW, droneSy - 6);
      ctx.stroke();
    });

    // Altitude indicator line from drone to ruler
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rulerX, droneSy);
    ctx.lineTo(droneCenterX - 50, droneSy);
    ctx.stroke();
    ctx.restore();

    // Wind gust vector if active
    if (Math.abs(state.windForce) > 0.5) {
      ctx.save();
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#f43f5e';
      ctx.fillText(
        `WIND GUST: ${state.windForce > 0 ? '+' : ''}${state.windForce.toFixed(1)} N`,
        rulerX + 14,
        60
      );
      ctx.restore();
    }

    // Real-time telemetry in canvas corner
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(
      `ALTITUDE: ${state.altitude.toFixed(2)}m  |  VELOCITY: ${state.velocity.toFixed(2)}m/s`,
      rulerX + 14,
      24
    );
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `THRUST: ${state.thrust.toFixed(1)}N  |  THROTTLE: ${state.throttlePercent.toFixed(0)}%`,
      rulerX + 14,
      40
    );

  }, [state, params]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenY = e.clientY - rect.top;
    const groundY = rect.height - 35;
    const ceilingY = 40;
    const maxMeters = 8.0;
    const pixelsPerMeter = (groundY - ceilingY) / maxMeters;
    const targetMeters = Math.max(0.5, Math.min(7.5, (groundY - screenY) / pixelsPerMeter));

    if (onSetAltitude) {
      onSetAltitude(Math.round(targetMeters * 10) / 10);
    }
  };

  return (
    <div className="relative w-full h-[320px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-inner flex flex-col justify-between">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-crosshair"
        onClick={handleCanvasClick}
      />
      <div className="absolute bottom-2 right-3 pointer-events-none text-[11px] font-mono text-slate-500">
        Click anywhere on ruler to command altitude setpoint
      </div>
    </div>
  );
};
