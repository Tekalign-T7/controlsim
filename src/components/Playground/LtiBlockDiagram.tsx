import React from 'react';
import { Latex } from '../Common/Latex';
import {
  LtiMetrics,
  LtiParameters,
  resolveLtiCoefficients,
} from './LtiTimeDomainCanvas';

interface LtiBlockDiagramProps {
  params: LtiParameters;
  metrics: LtiMetrics;
  probePoint: { t: number; y: number; r: number };
}

export const LtiBlockDiagram: React.FC<LtiBlockDiagramProps> = ({
  params,
  metrics,
  probePoint,
}) => {
  const { gain, amplitude, realPole, a1, a0, effectiveWn, effectiveZeta, effectiveTau } =
    resolveLtiCoefficients(params);
  const mode = params.parameterMode ?? 'standard';

  const inputLatex = (() => {
    const ampPrefix = Math.abs(amplitude - 1) < 1e-2 ? '' : `${amplitude.toFixed(1)}`;
    switch (params.inputType) {
      case 'impulse':
        return `R(s) = ${ampPrefix || '1'}`;
      case 'step':
        return `R(s) = \\frac{${ampPrefix || '1'}}{s}`;
      case 'ramp':
        return `R(s) = \\frac{${ampPrefix || '1'}}{s^2}`;
      case 'parabolic':
        return `R(s) = \\frac{${ampPrefix || '1'}}{s^3}`;
    }
  })();

  const plantLatex = (() => {
    if (mode === 'poles') {
      const pAbs = Math.abs(realPole).toFixed(2);
      const pTerm = realPole <= 0 ? `s + ${pAbs}` : `s - ${pAbs}`;
      const a1Term = a1 >= 0 ? `+ ${a1.toFixed(2)}s` : `- ${Math.abs(a1).toFixed(2)}s`;
      const a0Term = a0 >= 0 ? `+ ${a0.toFixed(2)}` : `- ${Math.abs(a0).toFixed(2)}`;

      if (params.order === 1) {
        return `\\frac{${(gain * Math.abs(realPole || 1)).toFixed(2)}}{${pTerm}}`;
      }
      if (params.order === 2) {
        return `\\frac{${(gain * Math.abs(a0 || 1)).toFixed(2)}}{s^2 ${a1Term} ${a0Term}}`;
      }
      return `\\frac{${(gain * Math.abs(realPole || 1) * Math.abs(a0 || 1)).toFixed(2)}}{(${pTerm})(s^2 ${a1Term} ${a0Term})}`;
    }

    if (params.order === 1) {
      return `\\frac{${gain.toFixed(2)}}{${effectiveTau.toFixed(2)}s + 1}`;
    }
    if (params.order === 2) {
      const num = (gain * effectiveWn * effectiveWn).toFixed(2);
      const mid = (2 * effectiveZeta * effectiveWn).toFixed(2);
      return `\\frac{${num}}{s(s ${Number(mid) >= 0 ? '+' : '-'} ${Math.abs(Number(mid)).toFixed(2)})}`;
    }
    return `\\frac{${(gain * effectiveWn * effectiveWn).toFixed(2)}}{(${effectiveTau.toFixed(2)}s+1)(s^2+${(2 * effectiveZeta * effectiveWn).toFixed(2)}s+${(effectiveWn * effectiveWn).toFixed(2)})}`;
  })();

  const regimeBadge = (() => {
    switch (metrics.dampingRegime) {
      case 'underdamped':
        return { label: 'Underdamped (0 < ζ < 1)', cls: 'bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF]' };
      case 'critically-damped':
        return { label: 'Critically Damped (ζ = 1)', cls: 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C]' };
      case 'overdamped':
        return { label: 'Overdamped (ζ > 1)', cls: 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C]' };
      case 'undamped':
        return { label: 'Undamped (ζ = 0)', cls: 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border border-[#E5E5EA] dark:border-[#26262C]' };
      case 'unstable':
        return { label: 'Unstable (RHP)', cls: 'bg-[#1D1D1F] dark:bg-rose-500/20 text-white dark:text-rose-300 dark:border dark:border-rose-500/30' };
      default:
        return { label: '1st-Order Lag', cls: 'bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF]' };
    }
  })();

  const liveError = probePoint.r - probePoint.y;
  const isUnityFeedback =
    params.order === 2 && mode === 'standard' && Math.abs(gain - 1) < 0.01;

  return (
    <div className="w-full bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] px-4 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 transition-colors">
      {/* Precision Connected Block Diagram Schematic */}
      <div
        className={`flex items-center shrink-0 max-w-full overflow-x-auto ${
          isUnityFeedback ? 'pt-3 pb-9' : 'py-2'
        }`}
      >
        {/* Input Excitation R(s) */}
        <div className="flex items-center shrink-0 pr-1.5">
          <Latex math={inputLatex} className="text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7]" />
        </div>

        {/* Input Arrow into Summing Junction or Plant */}
        <div className="relative flex items-center shrink-0">
          {isUnityFeedback && (
            <span className="absolute right-1.5 -top-3.5 text-[10px] font-mono font-bold text-[#1D1D1F] dark:text-[#F5F5F7] leading-none">
              +
            </span>
          )}
          <svg width="28" height="14" viewBox="0 0 28 14" className="shrink-0 block">
            <line x1="0" y1="7" x2="21" y2="7" className="stroke-[#1D1D1F] dark:stroke-[#E5E7EB]" strokeWidth="1.6" />
            <polygon points="21,3 28,7 21,11" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
          </svg>
        </div>

        {isUnityFeedback ? (
          /* Closed-Loop Unity Feedback Topology: Σ -> E(s) -> G(s) -> • -> C(s) on one unified centerline */
          <div className="relative flex items-center shrink-0">
            {/* Column 1: Summing Junction Σ + Feedback Return Arrow Up */}
            <div className="w-8 self-stretch relative flex items-center justify-center shrink-0">
              <div className="w-8 h-8 rounded-full border-[1.6px] border-[#1D1D1F] dark:border-[#E5E7EB] bg-white dark:bg-[#18181D] flex items-center justify-center text-xs font-mono font-bold text-[#1D1D1F] dark:text-[#F5F5F7] z-10 shrink-0">
                Σ
              </div>
              {/* Vertical return line from bottom feedback wire (-22px) straight up to bottom rim of Σ (50% + 16px) */}
              <div className="pointer-events-none absolute left-[15.2px] top-[calc(50%+16px)] -bottom-[22px] w-[1.6px] bg-[#1D1D1F] dark:bg-[#E5E7EB]" />
              <svg
                width="10"
                height="7"
                viewBox="0 0 10 7"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(50%+16px)] shrink-0"
              >
                <polygon points="5,0 9,7 1,7" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
              </svg>
              <span className="pointer-events-none absolute right-0.5 top-[calc(50%+18px)] text-[10px] font-mono font-bold text-[#1D1D1F] dark:text-[#F5F5F7] leading-none">
                −
              </span>
            </div>

            {/* Column 2: Error Path E(s) Arrow */}
            <div className="relative flex items-center shrink-0">
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[9.5px] font-mono text-[#6E6E73] dark:text-[#9CA3AF] whitespace-nowrap leading-none">
                E(s)
              </span>
              <svg width="32" height="14" viewBox="0 0 32 14" className="shrink-0 block">
                <line x1="0" y1="7" x2="25" y2="7" className="stroke-[#1D1D1F] dark:stroke-[#E5E7EB]" strokeWidth="1.6" />
                <polygon points="25,3 32,7 25,11" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
              </svg>
            </div>

            {/* Column 3: Forward Plant G(s) Block */}
            <div className="flex items-center shrink-0 z-10">
              <div className="px-4 py-2 rounded-xl bg-white dark:bg-[#18181D] border-[1.6px] border-[#1D1D1F] dark:border-[#E5E7EB] shadow-2xs">
                <Latex math={plantLatex} className="text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7]" />
              </div>
            </div>

            {/* Column 4: Unified Unbroken Pickoff Node • + Output Arrow -> + Drop Stem */}
            <div className="w-[56px] self-stretch relative flex items-center shrink-0">
              <svg width="56" height="14" viewBox="0 0 56 14" className="shrink-0 block">
                <line x1="0" y1="7" x2="49" y2="7" className="stroke-[#1D1D1F] dark:stroke-[#E5E7EB]" strokeWidth="1.6" />
                <circle cx="16" cy="7" r="3.6" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
                <polygon points="49,3 56,7 49,11" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
              </svg>
              {/* Vertical drop stem from exact pickoff dot center (x=16, y=50%) down to -22px */}
              <div className="pointer-events-none absolute left-[15.2px] top-1/2 -bottom-[22px] w-[1.6px] bg-[#1D1D1F] dark:bg-[#E5E7EB]" />
            </div>

            {/* Bottom Horizontal Feedback Wire connecting Pickoff drop (39.2px from right) to Σ return (15.2px from left) */}
            <div
              className="pointer-events-none absolute left-[15.2px] right-[39.2px] -bottom-[22px] h-[1.6px] bg-[#1D1D1F] dark:bg-[#E5E7EB]"
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute left-[16px] right-[40px] -bottom-[27px] flex justify-center">
              <span className="px-1.5 bg-white dark:bg-[#121216] text-[9.5px] font-mono text-[#6E6E73] dark:text-[#9CA3AF] leading-none transition-colors">
                H(s) = 1
              </span>
            </div>
          </div>
        ) : (
          /* Open-Loop Transfer Block G(s) + Output Arrow */
          <>
            <div className="flex items-center shrink-0">
              <div className="px-4 py-2 rounded-xl bg-white dark:bg-[#18181D] border-[1.6px] border-[#1D1D1F] dark:border-[#E5E7EB] shadow-2xs">
                <Latex math={plantLatex} className="text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7]" />
              </div>
            </div>
            <div className="flex items-center shrink-0">
              <svg width="28" height="14" viewBox="0 0 28 14" className="shrink-0 block">
                <line x1="0" y1="7" x2="21" y2="7" className="stroke-[#1D1D1F] dark:stroke-[#E5E7EB]" strokeWidth="1.6" />
                <polygon points="21,3 28,7 21,11" className="fill-[#1D1D1F] dark:fill-[#E5E7EB]" />
              </svg>
            </div>
          </>
        )}

        {/* Output C(s) */}
        <div className="flex items-center shrink-0 pl-1.5">
          <Latex math="C(s)" className="text-xs sm:text-sm font-semibold text-[#007AFF]" />
        </div>
      </div>

      {/* Live Signal Telemetry & Damping Classification Pill */}
      <div className="flex flex-wrap items-center gap-2.5 max-w-full">
        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 ${regimeBadge.cls}`}>
          {regimeBadge.label}
        </span>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#18181D] border border-[#E2E8F0] dark:border-[#26262C] text-[11px] font-mono tabular-nums">
          <span>
            <Latex math="t=" className="text-[#6E6E73] dark:text-[#9CA3AF]" />
            <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{probePoint.t.toFixed(2)}s</strong>
          </span>
          <span>
            <Latex math="r(t)=" className="text-[#6E6E73] dark:text-[#9CA3AF]" />
            <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">
              {params.inputType === 'impulse' ? 'δ(0)' : probePoint.r.toFixed(2)}
            </strong>
          </span>
          <span>
            <Latex math="c(t)=" className="text-[#007AFF]" />
            <strong className="text-[#007AFF]">{probePoint.y.toFixed(2)}</strong>
          </span>
          {params.inputType !== 'impulse' && (
            <span>
              <Latex math="e(t)=" className="text-[#6E6E73] dark:text-[#9CA3AF]" />
              <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{liveError.toFixed(2)}</strong>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
