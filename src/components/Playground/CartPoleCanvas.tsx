import React, { useEffect, useRef, useState } from 'react';
import { CartPoleState } from '../../simulations/cartpole';
import { CartPoleParameters } from '../../types/controls';

interface CartPoleCanvasProps {
  state: CartPoleState;
  params: CartPoleParameters;
  onPerturb: (force: number) => void;
  onSetCartPosition?: (targetX: number) => void;
}

export const CartPoleCanvas: React.FC<CartPoleCanvasProps> = ({
  state,
  params,
  onPerturb,
  onSetCartPosition,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragTarget, setDragTarget] = useState<'cart' | 'pole' | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear background
    ctx.clearRect(0, 0, width, height);

    // World to screen transform
    // Center is (width/2, height * 0.72)
    const originX = width / 2;
    const originY = height * 0.72;
    const pixelsPerMeter = width / 5.2; // ~5.2 meters total track width

    // Coordinate conversion
    const toScreenX = (worldX: number) => originX + worldX * pixelsPerMeter;
    const toWorldX = (screenX: number) => (screenX - originX) / pixelsPerMeter;

    // 1. Draw Track and Measurement Ticks
    const trackY = originY;
    const trackLeft = originX - 2.3 * pixelsPerMeter;
    const trackRight = originX + 2.3 * pixelsPerMeter;

    // Base support plate
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(trackLeft - 10, trackY + 16, (trackRight - trackLeft) + 20, 8);

    // Metallic guide rail
    const railGrad = ctx.createLinearGradient(0, trackY - 4, 0, trackY + 12);
    railGrad.addColorStop(0, '#64748b');
    railGrad.addColorStop(0.5, '#94a3b8');
    railGrad.addColorStop(1, '#334155');
    ctx.fillStyle = railGrad;
    ctx.fillRect(trackLeft, trackY - 3, trackRight - trackLeft, 12);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(trackLeft, trackY - 3, trackRight - trackLeft, 12);

    // Track tick marks & labels
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    for (let meter = -2; meter <= 2; meter += 0.5) {
      const sx = toScreenX(meter);
      const isMajor = Math.abs(meter - Math.round(meter)) < 0.01;
      const tickH = isMajor ? 8 : 4;
      ctx.beginPath();
      ctx.moveTo(sx, trackY + 10);
      ctx.lineTo(sx, trackY + 10 + tickH);
      ctx.strokeStyle = isMajor ? '#94a3b8' : '#475569';
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(`${meter > 0 ? '+' : ''}${meter}m`, sx, trackY + 28);
      }
    }

    // 2. Draw Target Position Marker
    const targetSx = toScreenX(params.targetPosition);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(targetSx, 40);
    ctx.lineTo(targetSx, trackY + 10);
    ctx.stroke();
    ctx.restore();

    // Target position arrow
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(targetSx, trackY - 14);
    ctx.lineTo(targetSx - 5, trackY - 22);
    ctx.lineTo(targetSx + 5, trackY - 22);
    ctx.closePath();
    ctx.fill();

    // 3. Draw Cart
    const cartWidth = 84;
    const cartHeight = 44;
    const cartSx = toScreenX(state.x);
    const cartSy = trackY - cartHeight / 2 - 8;

    // Cart wheels
    const wheelRadius = 8;
    const wheelOffsets = [-cartWidth * 0.32, cartWidth * 0.32];
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    wheelOffsets.forEach((ox) => {
      ctx.beginPath();
      ctx.arc(cartSx + ox, trackY - 2, wheelRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hub
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cartSx + ox, trackY - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
    });

    // Cart body with brushed aluminum gradient
    const cartGrad = ctx.createLinearGradient(0, cartSy, 0, cartSy + cartHeight);
    cartGrad.addColorStop(0, '#1e293b');
    cartGrad.addColorStop(0.5, '#334155');
    cartGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = cartGrad;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;

    // Rounded cart chassis
    const cr = 6;
    ctx.beginPath();
    ctx.roundRect(cartSx - cartWidth / 2, cartSy, cartWidth, cartHeight, cr);
    ctx.fill();
    ctx.stroke();

    // Cart label
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(`M = ${params.cartMass.toFixed(1)}kg`, cartSx, cartSy + cartHeight / 2 + 3);

    // 4. Force vector arrow on cart (Control Effort u)
    if (Math.abs(state.lastForce) > 0.5) {
      const forceMag = Math.min(60, Math.abs(state.lastForce) * 2.2);
      const forceDir = Math.sign(state.lastForce);
      const arrowStartX = cartSx + forceDir * (cartWidth / 2 + 4);
      const arrowEndX = arrowStartX + forceDir * forceMag;
      const arrowY = cartSy + cartHeight / 2;

      ctx.save();
      ctx.strokeStyle = forceDir > 0 ? '#38bdf8' : '#f43f5e';
      ctx.fillStyle = forceDir > 0 ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(arrowStartX, arrowY);
      ctx.lineTo(arrowEndX, arrowY);
      ctx.stroke();

      // Arrow head
      ctx.beginPath();
      ctx.moveTo(arrowEndX, arrowY);
      ctx.lineTo(arrowEndX - forceDir * 8, arrowY - 5);
      ctx.lineTo(arrowEndX - forceDir * 8, arrowY + 5);
      ctx.closePath();
      ctx.fill();

      // Force magnitude label
      ctx.font = '9px "IBM Plex Mono", monospace';
      ctx.fillText(`${state.lastForce.toFixed(1)}N`, (arrowStartX + arrowEndX) / 2, arrowY - 8);
      ctx.restore();
    }

    // 5. Pendulum Pivot Bearing
    const pivotX = cartSx;
    const pivotY = cartSy + 8;

    // 6. Draw Pendulum Rod
    // theta = 0 is vertical upright.
    // In canvas coordinates, vertical upright is angle -PI/2.
    // Screen angle = -PI/2 + theta
    const poleVisualLength = params.poleLength * 2 * pixelsPerMeter * 0.9;
    const rodAngle = -Math.PI / 2 + state.theta;
    const bobX = pivotX + poleVisualLength * Math.cos(rodAngle);
    const bobY = pivotY + poleVisualLength * Math.sin(rodAngle);

    // Draw vertical reference guideline
    ctx.save();
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, pivotY - poleVisualLength - 10);
    ctx.stroke();
    ctx.restore();

    // Rod shadow / glow
    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Rod core
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();
    ctx.restore();

    // Pendulum Bob
    const bobRadius = 11;
    const bobGrad = ctx.createRadialGradient(bobX - 3, bobY - 3, 2, bobX, bobY, bobRadius);
    bobGrad.addColorStop(0, '#f8fafc');
    bobGrad.addColorStop(0.4, '#38bdf8');
    bobGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = bobGrad;
    ctx.beginPath();
    ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Pivot center dot
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Angle indicator arc
    if (Math.abs(state.theta) > 0.01) {
      const arcRadius = 28;
      ctx.save();
      ctx.beginPath();
      const startAngle = -Math.PI / 2;
      const endAngle = rodAngle;
      ctx.arc(pivotX, pivotY, arcRadius, startAngle, endAngle, state.theta < 0);
      ctx.strokeStyle = Math.abs(state.theta) < 0.15 ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Balance status overlay in canvas corner
    const deg = (state.theta * 180) / Math.PI;
    const isUpright = Math.abs(deg) < 15;
    const isFallen = Math.abs(deg) > 45;

    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = isFallen ? '#f43f5e' : isUpright ? '#38bdf8' : '#fbbf24';
    const statusText = isFallen
      ? 'STATUS: UNBALANCED (EXCEEDED LIMIT)'
      : Math.abs(deg) < 1.0
      ? 'STATUS: EQUILIBRIUM ACHIEVED'
      : 'STATUS: ACTIVE STABILIZATION';
    ctx.fillText(statusText, 16, 26);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`THETA: ${deg.toFixed(2)} deg  |  X: ${state.x.toFixed(2)} m`, 16, 42);

  }, [state, params]);

  // Mouse interaction: Perturb pole or drag cart
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    const originX = rect.width / 2;
    const pixelsPerMeter = rect.width / 5.2;
    const cartSx = originX + state.x * pixelsPerMeter;

    if (Math.abs(screenX - cartSx) < 50 && screenY > rect.height * 0.5) {
      setIsDragging(true);
      setDragTarget('cart');
    } else {
      // Perturb pole with impulse
      const dir = screenX > cartSx ? 8 : -8;
      onPerturb(dir);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || dragTarget !== 'cart' || !onSetCartPosition) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const originX = rect.width / 2;
    const pixelsPerMeter = rect.width / 5.2;
    const worldX = (screenX - originX) / pixelsPerMeter;
    const clampedX = Math.max(-2.0, Math.min(2.0, worldX));
    onSetCartPosition(clampedX);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragTarget(null);
  };

  return (
    <div className="relative w-full h-[320px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-inner flex flex-col justify-between">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      <div className="absolute bottom-2 right-3 pointer-events-none text-[11px] font-mono text-slate-500">
        Click to perturb rod · Drag cart to reposition
      </div>
    </div>
  );
};
