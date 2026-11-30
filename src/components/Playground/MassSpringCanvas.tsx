import React, { useEffect, useRef } from 'react';
import { MassSpringState } from '../../simulations/massSpring';
import { MassSpringParameters } from '../../types/controls';

interface MassSpringCanvasProps {
  state: MassSpringState;
  params: MassSpringParameters;
  onPerturb: (force: number) => void;
}

export const MassSpringCanvas: React.FC<MassSpringCanvasProps> = ({
  state,
  params,
  onPerturb,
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

    // Coordinate system:
    // Ground Wall on left: x = 50
    // Base excitation plate: x0
    // Mass 1: x1
    // Mass 2: x2
    const wallX = 60;
    const centerY = height / 2;
    const scale = 1400; // Visual scale for meters displacement

    // Equilibrium positions
    const eqBase = wallX + 50;
    const eqM1 = eqBase + 170;
    const eqM2 = eqM1 + 190;

    const x0 = params.excitationAmplitude * Math.sin(params.excitationFrequency * state.time);
    const posBase = eqBase + x0 * scale;
    const posM1 = eqM1 + state.x1 * scale;
    const posM2 = eqM2 + state.x2 * scale;

    // Helper: draw spring coils
    const drawSpring = (startX: number, endX: number, y: number, coils: number = 8, r: number = 12) => {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      const leadIn = 12;
      ctx.lineTo(startX + leadIn, y);

      const springSpan = endX - startX - 2 * leadIn;
      const step = springSpan / coils;

      for (let i = 0; i < coils; i++) {
        const cx1 = startX + leadIn + step * (i + 0.25);
        const cy1 = y - r;
        const cx2 = startX + leadIn + step * (i + 0.75);
        const cy2 = y + r;
        ctx.lineTo(cx1, cy1);
        ctx.lineTo(cx2, cy2);
      }

      ctx.lineTo(endX - leadIn, y);
      ctx.lineTo(endX, y);
      ctx.stroke();
    };

    // Helper: draw damper (dashpot)
    const drawDamper = (startX: number, endX: number, y: number) => {
      const mid = (startX + endX) / 2;
      const cylW = 36;
      const cylH = 18;

      // Cylinder from startX to mid
      ctx.strokeRect(mid - cylW / 2, y - cylH / 2, cylW, cylH);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(mid - cylW / 2, y);
      ctx.stroke();

      // Piston rod from mid to endX
      ctx.beginPath();
      ctx.moveTo(mid - cylW / 2 + 10, y);
      ctx.lineTo(endX, y);
      ctx.moveTo(mid - cylW / 2 + 10, y - cylH / 2 + 3);
      ctx.lineTo(mid - cylW / 2 + 10, y + cylH / 2 - 3);
      ctx.stroke();
    };

    // 1. Draw Fixed Rigid Wall with hatch pattern
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wallX - 24, centerY - 90, 24, 180);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(wallX - 24, centerY - 90, 24, 180);

    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let hy = centerY - 80; hy <= centerY + 80; hy += 12) {
      ctx.beginPath();
      ctx.moveTo(wallX - 20, hy);
      ctx.lineTo(wallX - 4, hy - 10);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Base Shaker Plate (Driven by harmonic excitation)
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(posBase - 8, centerY - 70, 16, 140);
    ctx.strokeRect(posBase - 8, centerY - 70, 16, 140);

    // Base shaker excitation actuator label
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'center';
    ctx.fillText('SHAKER x0(t)', posBase, centerY - 78);

    // 3. Connect Wall to Shaker with excitation rod
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wallX, centerY);
    ctx.lineTo(posBase - 8, centerY);
    ctx.stroke();
    ctx.restore();

    // 4. Spring k1 and Damper c1 from Shaker to Mass 1
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    drawSpring(posBase + 8, posM1 - 40, centerY - 32, 7, 10);
    drawDamper(posBase + 8, posM1 - 40, centerY + 32);
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`k1 = ${params.k1}N/m`, (posBase + posM1) / 2 - 16, centerY - 46);
    ctx.fillText(`c1 = ${params.c1}Ns/m`, (posBase + posM1) / 2 - 16, centerY + 52);
    ctx.restore();

    // 5. Mass 1 (Primary vibrating structure)
    const m1W = 80;
    const m1H = 80;
    const m1Grad = ctx.createLinearGradient(posM1 - m1W / 2, 0, posM1 + m1W / 2, 0);
    m1Grad.addColorStop(0, '#1e293b');
    m1Grad.addColorStop(0.5, '#334155');
    m1Grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = m1Grad;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.roundRect(posM1 - m1W / 2, centerY - m1H / 2, m1W, m1H, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText('PRIMARY M1', posM1, centerY - 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${params.m1}kg`, posM1, centerY + 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`x1: ${(state.x1 * 100).toFixed(2)}cm`, posM1, centerY + 28);

    // 6. Coupling Spring k2 and Damper c2 from Mass 1 to Mass 2
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    drawSpring(posM1 + m1W / 2, posM2 - 32, centerY - 28, 6, 9);
    drawDamper(posM1 + m1W / 2, posM2 - 32, centerY + 28);
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`k2 = ${params.k2}N/m`, (posM1 + posM2) / 2, centerY - 42);
    ctx.restore();

    // 7. Mass 2 (Secondary Tuned Mass Absorber)
    const m2W = 64;
    const m2H = 64;
    const m2Grad = ctx.createLinearGradient(posM2 - m2W / 2, 0, posM2 + m2W / 2, 0);
    m2Grad.addColorStop(0, '#0284c7');
    m2Grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = m2Grad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(posM2 - m2W / 2, centerY - m2H / 2, m2W, m2H, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText('ABSORBER M2', posM2, centerY - 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${params.m2}kg`, posM2, centerY + 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`x2: ${(state.x2 * 100).toFixed(2)}cm`, posM2, centerY + 26);

    // Active damping actuator force indication
    if (Math.abs(state.activeForce) > 0.1) {
      ctx.save();
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`ACTIVE FORCE: ${state.activeForce.toFixed(2)}N`, posM1, centerY + 62);
      ctx.restore();
    }

    // Top status indicator
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`2-DOF VIBRATION ISOLATION & ABSORBER SYSTEM`, 20, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `EXCITATION FREQ: ${(params.excitationFrequency / (2 * Math.PI)).toFixed(2)} Hz (${params.excitationFrequency.toFixed(1)} rad/s)`,
      20,
      40
    );

  }, [state, params]);

  return (
    <div className="relative w-full h-[320px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-inner flex flex-col justify-between">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-pointer"
        onClick={() => onPerturb(15)}
      />
      <div className="absolute bottom-2 right-3 pointer-events-none text-[11px] font-mono text-slate-500">
        Click anywhere to inject 15N dynamic impulse into M1
      </div>
    </div>
  );
};
