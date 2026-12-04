import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Latex } from '../Common/Latex';
import {
  buildRouthAnalysis,
  ComplexRoot,
  computeRootLocusDiagram,
  evaluatePolyK,
  formatPolyPlain,
  parsePolynomialExpr,
  rootsToDescCoeffs,
  RouthRow,
  simulateRouthStepResponse,
  subtractDescCoeffs,
} from '../../simulations/routh';
import { RouthSPlaneCanvas } from '../Playground/RouthSPlaneCanvas';
import { RouthRootLocusCanvas } from '../Playground/RouthRootLocusCanvas';
import { RouthPhysicalSimCanvas } from '../Playground/RouthPhysicalSimCanvas';

export type RouthSubTab = 'tabulation' | 's-plane' | 'root-locus' | 'concepts';

interface RouthPreset {
  id: string;
  name: string;
  mode: 'tf' | 'poly';
  num: string;
  den: string;
  poly: string;
  zeros: string;
  defaultK: number;
}

const ROUTH_PRESETS: RouthPreset[] = [
  {
    id: '3rd-order',
    name: '3rd-Order Loop',
    mode: 'tf',
    num: '1',
    den: 's(s+1)(s+2)',
    poly: 's^3 + 3s^2 + 2s + K',
    zeros: '1',
    defaultK: 2.0,
  },
  {
    id: 'first-zero',
    name: 'Case 1: First Zero',
    mode: 'poly',
    num: '1',
    den: 's^4 + s^3 + 2s^2 + 2s + 3',
    poly: 's^4 + s^3 + 2s^2 + 2s + 3',
    zeros: '1',
    defaultK: 1.0,
  },
  {
    id: 'all-zero',
    name: 'Case 2: All-Zero Row',
    mode: 'poly',
    num: '1',
    den: 's^5 + 2s^4 + 24s^3 + 48s^2 - 25s - 50',
    poly: 's^5 + 2s^4 + 24s^3 + 48s^2 - 25s - 50',
    zeros: '1',
    defaultK: 1.0,
  },
  {
    id: 'critical-k',
    name: 'Critical K = 6',
    mode: 'tf',
    num: '1',
    den: 's(s+1)(s+2)',
    poly: 's^3 + 3s^2 + 2s + K',
    zeros: '1',
    defaultK: 6.0,
  },
  {
    id: '5th-symmetric',
    name: '5th-Order Symmetric',
    mode: 'poly',
    num: '1',
    den: 's^5 + 5s^4 + 10s^3 + 10s^2 + 5s + 1',
    poly: 's^5 + 5s^4 + 10s^3 + 10s^2 + 5s + 1',
    zeros: '1',
    defaultK: 1.0,
  },
  {
    id: 'plant-zero',
    name: 'Plant with Zero',
    mode: 'tf',
    num: 's+3',
    den: 's(s+1)(s+2)',
    poly: 's^3 + 3s^2 + 2s + K(s+3)',
    zeros: 's+3',
    defaultK: 2.0,
  },
  {
    id: 'repeated-jw',
    name: 'Repeated jω',
    mode: 'poly',
    num: '1',
    den: 's^4 + 2s^2 + 1',
    poly: 's^4 + 2s^2 + 1',
    zeros: '1',
    defaultK: 1.0,
  },
];

export interface RouthStatusSummary {
  valid: boolean;
  stabilityStatus: 'Stable' | 'Marginally Stable' | 'Unstable';
  signChanges: number;
}

interface RouthLabViewProps {
  initialSubTab?: RouthSubTab;
  resetSignal?: number;
  paramsSidebarCollapsed?: boolean;
  onToggleParamsSidebar?: () => void;
  onStatusChange?: (status: RouthStatusSummary) => void;
}

function formatRouthCell(val: number, row: RouthRow, colIdx: number): string {
  if (colIdx === 0 && row.isEpsilonSubstituted) {
    return 'ε (0⁺)';
  }
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) < 1e-8) return '0';
  if (Math.abs(val) >= 1e4) {
    return val > 0 ? `+${(val / 1e5).toFixed(1)}/ε` : `${(val / 1e5).toFixed(1)}/ε`;
  }
  if (Math.abs(val - Math.round(val)) < 1e-5) {
    return Math.round(val).toString();
  }
  return val.toFixed(2).replace(/\.?0+$/, '');
}

export const RouthLabView: React.FC<RouthLabViewProps> = ({
  resetSignal = 0,
  paramsSidebarCollapsed,
  onToggleParamsSidebar,
  onStatusChange,
}) => {
  const [localCollapsed, setLocalCollapsed] = useState(true);
  const isParamsCollapsed =
    paramsSidebarCollapsed !== undefined ? paramsSidebarCollapsed : localCollapsed;
  const toggleParamsSidebar =
    onToggleParamsSidebar ?? (() => setLocalCollapsed((c) => !c));

  const [inputMode, setInputMode] = useState<'tf' | 'poly'>('tf');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('3rd-order');
  const [numInput, setNumInput] = useState<string>('1');
  const [denInput, setDenInput] = useState<string>('s(s+1)(s+2)');
  const [polyInput, setPolyInput] = useState<string>('s^3 + 3s^2 + 2s + K');
  const [optionalZerosInput, setOptionalZerosInput] = useState<string>('1');
  const [gainK, setGainK] = useState<number>(2.0);
  const [planesExpanded, setPlanesExpanded] = useState<boolean>(false);
  const [simExpanded, setSimExpanded] = useState<boolean>(false);

  React.useEffect(() => {
    if (resetSignal > 0) {
      const def = ROUTH_PRESETS[0];
      setInputMode(def.mode);
      setSelectedPresetId(def.id);
      setNumInput(def.num);
      setDenInput(def.den);
      setPolyInput(def.poly);
      setOptionalZerosInput(def.zeros);
      setGainK(def.defaultK);
    }
  }, [resetSignal]);

  const handleSelectPreset = (preset: RouthPreset) => {
    setSelectedPresetId(preset.id);
    setInputMode(preset.mode);
    setNumInput(preset.num);
    setDenInput(preset.den);
    setPolyInput(preset.poly);
    setOptionalZerosInput(preset.zeros);
    setGainK(preset.defaultK);
  };

  const analysis = useMemo(
    () =>
      buildRouthAnalysis(
        inputMode,
        numInput,
        denInput,
        polyInput,
        gainK,
        optionalZerosInput
      ),
    [inputMode, numInput, denInput, polyInput, gainK, optionalZerosInput]
  );

  const onStatusChangeRef = React.useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  React.useEffect(() => {
    onStatusChangeRef.current?.({
      valid: analysis.valid,
      stabilityStatus: analysis.stabilityStatus,
      signChanges: analysis.signChanges,
    });
  }, [analysis.valid, analysis.stabilityStatus, analysis.signChanges]);

  const rootLocusData = useMemo(
    () => computeRootLocusDiagram(inputMode, numInput, denInput, polyInput, gainK, 25, 120),
    [inputMode, numInput, denInput, polyInput, gainK]
  );

  const stepSimData = useMemo(
    () => simulateRouthStepResponse(inputMode, numInput, denInput, polyInput, gainK, 10),
    [inputMode, numInput, denInput, polyInput, gainK]
  );

  const handleDragClosedLoopPoles = (nextPoles: ComplexRoot[]) => {
    const lead = analysis.coeffs[0] ?? 1;
    const newCharDesc = rootsToDescCoeffs(nextPoles, lead);
    setSelectedPresetId('');

    if (inputMode === 'poly') {
      setPolyInput(formatPolyPlain(newCharDesc));
    } else {
      try {
        const numDesc = evaluatePolyK(parsePolynomialExpr(numInput), gainK);
        const denDesc = subtractDescCoeffs(newCharDesc, numDesc, gainK);
        if (denDesc.length >= 2) {
          setDenInput(formatPolyPlain(denDesc));
        }
      } catch {
        setDenInput(formatPolyPlain(newCharDesc));
      }
    }
  };

  const handleDragOpenLoopPoles = (nextOlPoles: ComplexRoot[]) => {
    setSelectedPresetId('');
    if (inputMode === 'tf') {
      let lead = 1;
      try {
        const curDen = evaluatePolyK(parsePolynomialExpr(denInput), gainK);
        if (curDen.length > 0 && Math.abs(curDen[0]) > 1e-6) lead = curDen[0];
      } catch {
        lead = 1;
      }
      setDenInput(formatPolyPlain(rootsToDescCoeffs(nextOlPoles, lead)));
    } else {
      const lead = analysis.coeffs[0] ?? 1;
      const baseDesc = rootsToDescCoeffs(nextOlPoles, lead);
      const a0 = analysis.coeffs[analysis.coeffs.length - 1] ?? 0;
      if (baseDesc.length > 0) {
        baseDesc[baseDesc.length - 1] = a0;
      }
      setPolyInput(formatPolyPlain(baseDesc));
    }
  };

  const handleDragZeros = (nextZeros: ComplexRoot[]) => {
    setSelectedPresetId('');
    if (inputMode === 'tf') {
      let lead = 1;
      try {
        const curNum = evaluatePolyK(parsePolynomialExpr(numInput), gainK);
        if (curNum.length > 0 && Math.abs(curNum[0]) > 1e-6) lead = curNum[0];
      } catch {
        lead = 1;
      }
      setNumInput(formatPolyPlain(rootsToDescCoeffs(nextZeros, lead)));
    } else {
      setOptionalZerosInput(formatPolyPlain(rootsToDescCoeffs(nextZeros, 1)));
    }
  };

  const maxCols = useMemo(() => {
    if (!analysis.valid || analysis.rows.length === 0) return 2;
    return Math.max(2, ...analysis.rows.map((r) => r.values.length));
  }, [analysis]);

  const usesSymbolicK =
    inputMode === 'tf' || /\bk\b/i.test(polyInput) || /[0-9)]k/i.test(polyInput);

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-[#E8F0FA] dark:bg-[#0B0B0E] min-w-0 transition-colors">
      {/* CENTER VISUALIZATION WORKSPACE */}
      <div className="flex-1 min-w-0 p-5 lg:p-6 flex flex-col gap-4 bg-[#E8F0FA] dark:bg-[#0B0B0E] text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors">
        {/* 1. Top Workbench Title & Presets Card */}
      <div className="w-full bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col gap-3.5 transition-colors">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Control Systems Stability &amp; Root Locus Workbench
              </h2>
              {analysis.valid && (
                <span className="px-2 py-0.5 rounded-md bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF] text-[11px] font-mono font-semibold">
                  n = {analysis.order}
                </span>
              )}
              {analysis.valid && analysis.specialCase !== 'none' && (
                <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#D2D2D7] dark:border-[#3F3F46] text-[11px] font-mono font-semibold">
                  {analysis.specialCase === 'first-zero'
                    ? 'Case 1: ε-Substitution'
                    : 'Case 2: Auxiliary dA/ds'}
                </span>
              )}
            </div>
            <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
              Routh-Hurwitz arrays with ε and auxiliary equation handling alongside s-plane and root locus plots.
            </p>
          </div>

          {/* Live Status & Characteristic Equation Probe */}
          <div className="flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono tabular-nums max-w-full overflow-x-auto">
            {analysis.valid ? (
              <>
                <Latex
                  math={analysis.charPolyLatex}
                  className="text-[#1D1D1F] dark:text-[#F5F5F7]"
                />
                <span className="text-[#D2D2D7] dark:text-[#3F3F46]">|</span>
                <span
                  className={`font-semibold flex items-center gap-1 px-2 py-0.5 rounded-md ${
                    analysis.stabilityStatus === 'Stable'
                      ? 'bg-[#007AFF]/10 text-[#007AFF]'
                      : analysis.stabilityStatus === 'Marginally Stable'
                      ? 'bg-white dark:bg-[#121216] text-[#6E6E73] dark:text-[#9CA3AF] border border-[#D2D2D7] dark:border-[#3F3F46]'
                      : 'bg-[#EB302A] text-white'
                  }`}
                >
                  {analysis.stabilityStatus === 'Stable' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  <span>{analysis.stabilityStatus}</span>
                </span>
              </>
            ) : (
              <span className="text-[#EB302A] font-semibold">
                {analysis.error}
              </span>
            )}
          </div>
        </div>

        {/* 7 Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {ROUTH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                selectedPresetId === preset.id
                  ? 'bg-[#007AFF] text-white border-[#007AFF]'
                  : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF]/50'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Side-by-Side Interactive 2D Canvases: Complex s-Plane + Interactive Root Locus */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <RouthSPlaneCanvas
          poles={analysis.poles}
          openLoopZeros={analysis.openLoopZeros}
          stabilityStatus={analysis.stabilityStatus}
          onDragPoles={handleDragClosedLoopPoles}
          onDragZeros={handleDragZeros}
          onExpand={() => setPlanesExpanded(true)}
        />
        <RouthRootLocusCanvas
          locusData={rootLocusData}
          activePoles={analysis.poles}
          onDragOpenLoopPoles={handleDragOpenLoopPoles}
          onDragOpenLoopZeros={handleDragZeros}
          onDragClosedLoopPoles={handleDragClosedLoopPoles}
          onExpand={() => setPlanesExpanded(true)}
        />
      </div>

      {/* Physical Model Simulation + Synchronized Step Response */}
      <RouthPhysicalSimCanvas
        simData={stepSimData}
        stabilityStatus={analysis.stabilityStatus}
        gainK={gainK}
        onExpand={() => setSimExpanded(true)}
      />

      {/* 4. Side-by-Side: Generated Routh Array Table + Closed-Loop Roots */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left: Generated Routh Array Table */}
        <div className="md:col-span-7 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col justify-between gap-4 transition-colors">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Generated Routh Array Table
              </span>
              <span className="text-[11px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]">
                Sign changes: <strong className="text-[#007AFF]">{analysis.signChanges}</strong>
              </span>
            </div>

            {analysis.valid ? (
              <div className="overflow-x-auto rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F5F5F7]/80 dark:bg-[#18181D] border-b border-[#E5E5EA] dark:border-[#26262C] text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                      <th className="py-2 px-3 font-semibold">Power</th>
                      {Array.from({ length: maxCols }).map((_, cIdx) => (
                        <th key={cIdx} className="py-2 px-3 font-semibold">
                          {cIdx === 0 ? 'Col 1 (Sign)' : `Col ${cIdx + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.rows.map((row, rIdx) => {
                      const c1Val = row.values[0] ?? 0;
                      const isNeg = c1Val < -1e-9;
                      return (
                        <tr
                          key={rIdx}
                          className="border-b last:border-b-0 border-[#E5E5EA]/70 dark:border-[#242429] hover:bg-[#F5F5F7]/50 dark:hover:bg-[#18181D]/60 transition-colors"
                        >
                          <td className="py-2 px-3 font-bold text-[#007AFF] whitespace-nowrap">
                            <Latex math={row.label} />
                            {row.isAuxiliaryDerivative && (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[9px] rounded bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#D2D2D7] dark:border-[#3F3F46]">
                                dA/ds
                              </span>
                            )}
                          </td>
                          {Array.from({ length: maxCols }).map((_, cIdx) => {
                            const val = row.values[cIdx] ?? 0;
                            const formatted = formatRouthCell(val, row, cIdx);
                            return (
                              <td
                                key={cIdx}
                                className={`py-2 px-3 tabular-nums whitespace-nowrap ${
                                  cIdx === 0
                                    ? `font-bold ${
                                        isNeg
                                          ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318]'
                                          : 'text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F5F5F7]/60 dark:bg-[#18181D]/60'
                                      }`
                                    : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                                }`}
                              >
                                {formatted}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#D2D2D7] dark:border-[#3F3F46] text-xs font-mono text-[#1D1D1F] dark:text-[#F5F5F7]">
                {analysis.error}
              </div>
            )}

            {analysis.specialCaseNotes.length > 0 && (
              <div className="flex flex-col gap-1">
                {analysis.specialCaseNotes.map((note, idx) => (
                  <p
                    key={idx}
                    className="text-[11px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]"
                  >
                    {note}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Root Distribution Summary Strip */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="p-2.5 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-center">
              <div className="text-[10px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]">
                LHP Roots
              </div>
              <div className="text-base font-mono font-bold tabular-nums text-[#007AFF] mt-0.5">
                {analysis.lhpCount}
              </div>
            </div>
            <div className="p-2.5 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-center">
              <div className="text-[10px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]">
                jω-Axis Roots
              </div>
              <div className="text-base font-mono font-bold tabular-nums text-[#6E6E73] dark:text-[#9CA3AF] mt-0.5">
                {analysis.jwCount}
              </div>
            </div>
            <div className="p-2.5 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-center">
              <div className="text-[10px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]">
                RHP Roots
              </div>
              <div className="text-base font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                {analysis.rhpCount}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Closed-Loop Roots Table */}
        <div className="md:col-span-5 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col justify-between gap-3 transition-colors">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Closed-Loop Roots (<Latex math="P(s) = 0" />)
              </span>
              <span className="text-[11px] font-mono text-[#86868B] dark:text-[#9CA3AF]">
                {analysis.poles.length} roots
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E5E5EA] dark:border-[#26262C] max-h-60 overflow-y-auto">
              <table className="w-full text-left font-mono text-[11px] border-collapse">
                <thead>
                  <tr className="bg-[#F5F5F7]/80 dark:bg-[#18181D] border-b border-[#E5E5EA] dark:border-[#26262C] text-[#6E6E73] dark:text-[#9CA3AF]">
                    <th className="py-2 px-3 font-semibold">Root</th>
                    <th className="py-2 px-3 font-semibold">Value (σ ± jω)</th>
                    <th className="py-2 px-3 font-semibold text-right">Plane</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.poles.map((pole, idx) => {
                    const plane =
                      pole.real < -1e-4 ? 'LHP' : Math.abs(pole.real) <= 1e-4 ? 'jω' : 'RHP';
                    const poleStr =
                      Math.abs(pole.imag) > 1e-3
                        ? `${pole.real.toFixed(3)} ${pole.imag >= 0 ? '+' : '-'} j${Math.abs(
                            pole.imag
                          ).toFixed(3)}`
                        : `${pole.real.toFixed(3)}`;
                    return (
                      <tr
                        key={idx}
                        className="border-b last:border-b-0 border-[#E5E5EA]/70 dark:border-[#242429]"
                      >
                        <td className="py-1.5 px-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          s{idx + 1}
                        </td>
                        <td className="py-1.5 px-3 tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                          {poleStr}
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              plane === 'LHP'
                                ? 'bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF]'
                                : plane === 'jω'
                                ? 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border border-[#D2D2D7] dark:border-[#3F3F46]'
                                : 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318]'
                            }`}
                          >
                            {plane}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-[#6E6E73] dark:text-[#9CA3AF] pt-1">
            <span className="truncate">
              Col 1 Signs:{' '}
              {analysis.col1.map((v) => (v < -1e-9 ? '−' : '+')).join(' → ')}
            </span>
            <button
              type="button"
              onClick={() => handleSelectPreset(ROUTH_PRESETS[0])}
              className="flex items-center gap-1 text-[#007AFF] hover:underline cursor-pointer shrink-0 ml-2"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5. Bottom Comparison Table & Concise Small Text (Theme Colors Only) */}
      <div className="bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col gap-3 transition-colors">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Routh-Hurwitz Cases Comparison
          </span>
          <span className="text-[11px] font-mono text-[#007AFF]">Criterion Reference</span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
          <table className="w-full text-left font-mono text-[11px] border-collapse">
            <thead>
              <tr className="bg-[#F5F5F7]/80 dark:bg-[#18181D] border-b border-[#E5E5EA] dark:border-[#26262C] text-[#6E6E73] dark:text-[#9CA3AF]">
                <th className="py-2 px-3 font-semibold">Case</th>
                <th className="py-2 px-3 font-semibold">Condition</th>
                <th className="py-2 px-3 font-semibold">Resolution</th>
                <th className="py-2 px-3 font-semibold">Stability Interpretation</th>
              </tr>
            </thead>
            <tbody>
              <tr
                className={`border-b border-[#E5E5EA]/70 dark:border-[#242429] ${
                  analysis.specialCase === 'none'
                    ? 'bg-[#007AFF]/5 dark:bg-[#007AFF]/10'
                    : ''
                }`}
              >
                <td className="py-2 px-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Normal
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  All Col 1 elements ≠ 0
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  Direct cross-determinant
                </td>
                <td className="py-2 px-3 text-[#007AFF] font-semibold">
                  Sign changes = RHP roots
                </td>
              </tr>
              <tr
                className={`border-b border-[#E5E5EA]/70 dark:border-[#242429] ${
                  analysis.specialCase === 'first-zero'
                    ? 'bg-[#007AFF]/5 dark:bg-[#007AFF]/10'
                    : ''
                }`}
              >
                <td className="py-2 px-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Case 1
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  Zero in Col 1, nonzero row
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  Replace 0 with ε → 0⁺
                </td>
                <td className="py-2 px-3 text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
                  Evaluate limit sign as ε → 0⁺
                </td>
              </tr>
              <tr
                className={
                  analysis.specialCase === 'all-zero'
                    ? 'bg-[#007AFF]/5 dark:bg-[#007AFF]/10'
                    : ''
                }
              >
                <td className="py-2 px-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Case 2
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  Entire row is zero
                </td>
                <td className="py-2 px-3 text-[#6E6E73] dark:text-[#9CA3AF]">
                  Use dA(s)/ds from row above
                </td>
                <td className="py-2 px-3 text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
                  Symmetric roots (±σ, ±jω)
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[11px] font-mono text-[#6E6E73] dark:text-[#9CA3AF]">
          Necessary condition: all powers of P(s) present with matching signs. Sufficient condition: zero sign changes in Column 1.
        </p>
      </div>

      {/* Expanded Full-Screen View: s-Plane + Physical Simulation Side-by-Side above Root Locus */}
      {planesExpanded && (
        <div className="fixed inset-0 z-50 bg-[#E8F0FA] dark:bg-[#0B0B0E] flex flex-col">
          <header className="bg-white dark:bg-[#121216] border-b border-[#E5E5EA] dark:border-[#242429] px-5 lg:px-8 h-14 shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
              <span className="font-semibold truncate">
                Complex s-Plane, Physical Simulation &amp; Root Locus
              </span>
              <span className="text-[#86868B]">·</span>
              <span
                className={`shrink-0 px-2 py-0.5 rounded-md font-semibold ${
                  analysis.stabilityStatus === 'Unstable'
                    ? 'bg-[#EB302A] text-white'
                    : analysis.stabilityStatus === 'Stable'
                    ? 'text-[#007AFF]'
                    : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                }`}
              >
                {analysis.stabilityStatus}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {usesSymbolicK && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">K =</span>
                  <input
                    type="range"
                    min="0"
                    max="25"
                    step="0.1"
                    value={Math.min(25, Math.max(0, gainK))}
                    onChange={(e) => setGainK(parseFloat(e.target.value))}
                    className="w-24 accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                  />
                  <span className="font-bold text-[#007AFF] tabular-nums w-10 text-right">
                    {gainK.toFixed(2)}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setPlanesExpanded(false)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#111318] bg-[#1D1D1F] dark:bg-white rounded-xl hover:bg-[#007AFF] dark:hover:bg-[#007AFF] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Full View</span>
              </button>
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-7xl mx-auto flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
                <div className="h-[420px] sm:h-[460px]">
                  <RouthSPlaneCanvas
                    poles={analysis.poles}
                    openLoopZeros={analysis.openLoopZeros}
                    stabilityStatus={analysis.stabilityStatus}
                    onDragPoles={handleDragClosedLoopPoles}
                    onDragZeros={handleDragZeros}
                    fullHeight
                  />
                </div>
                <div className="h-[420px] sm:h-[460px]">
                  <RouthPhysicalSimCanvas
                    simData={stepSimData}
                    stabilityStatus={analysis.stabilityStatus}
                    gainK={gainK}
                    fullHeight
                  />
                </div>
              </div>
              <div className="h-[420px] sm:h-[460px] shrink-0">
                <RouthRootLocusCanvas
                  locusData={rootLocusData}
                  activePoles={analysis.poles}
                  onDragOpenLoopPoles={handleDragOpenLoopPoles}
                  onDragOpenLoopZeros={handleDragZeros}
                  onDragClosedLoopPoles={handleDragClosedLoopPoles}
                  fullHeight
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Expanded Full-Screen View: Physical Simulation & Complex s-Plane Side-by-Side */}
      {simExpanded && (
        <div className="fixed inset-0 z-50 bg-[#E8F0FA] dark:bg-[#0B0B0E] flex flex-col">
          <header className="bg-white dark:bg-[#121216] border-b border-[#E5E5EA] dark:border-[#242429] px-5 lg:px-8 h-14 shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
              <span className="font-semibold truncate">
                Physical Plant Simulation &amp; Complex s-Plane
              </span>
              <span className="text-[#86868B]">·</span>
              <span
                className={`shrink-0 px-2 py-0.5 rounded-md font-semibold ${
                  analysis.stabilityStatus === 'Unstable'
                    ? 'bg-[#EB302A] text-white'
                    : analysis.stabilityStatus === 'Stable'
                    ? 'text-[#007AFF]'
                    : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                }`}
              >
                {analysis.stabilityStatus}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {usesSymbolicK && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">K =</span>
                  <input
                    type="range"
                    min="0"
                    max="25"
                    step="0.1"
                    value={Math.min(25, Math.max(0, gainK))}
                    onChange={(e) => setGainK(parseFloat(e.target.value))}
                    className="w-24 accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                  />
                  <span className="font-bold text-[#007AFF] tabular-nums w-10 text-right">
                    {gainK.toFixed(2)}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSimExpanded(false)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#111318] bg-[#1D1D1F] dark:bg-white rounded-xl hover:bg-[#007AFF] dark:hover:bg-[#007AFF] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Full View</span>
              </button>
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-7xl mx-auto h-full grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="min-h-[420px] md:min-h-0 md:h-full">
                <RouthPhysicalSimCanvas
                  simData={stepSimData}
                  stabilityStatus={analysis.stabilityStatus}
                  gainK={gainK}
                  fullHeight
                />
              </div>
              <div className="min-h-[420px] md:min-h-0 md:h-full">
                <RouthSPlaneCanvas
                  poles={analysis.poles}
                  openLoopZeros={analysis.openLoopZeros}
                  stabilityStatus={analysis.stabilityStatus}
                  onDragPoles={handleDragClosedLoopPoles}
                  onDragZeros={handleDragZeros}
                  fullHeight
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* RIGHT-SIDE SCROLLABLE & COLLAPSIBLE PARAMETER SIDEBAR (Routh Parameters) */}
      {isParamsCollapsed ? (
        <aside className="w-full lg:w-[54px] shrink-0 bg-[#F5F5F7]/70 dark:bg-[#121216] border-t lg:border-t-0 lg:border-l border-[#E5E5EA] dark:border-[#242429] lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 px-1.5 py-2.5 flex lg:flex-col items-center justify-between lg:justify-start gap-4 transition-colors">
          <div className="relative inline-flex items-center justify-center group">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[4px] rounded-[18px] overflow-hidden opacity-80 blur-[6px]"
            >
              <span className="absolute -inset-[65%] prism-revolve-ring" />
            </span>
            <span className="relative inline-flex p-[4px] rounded-[16px] overflow-hidden shadow-[0_0_12px_rgba(0,122,255,0.22)]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[65%] prism-revolve-ring"
              />
              <button
                type="button"
                onClick={toggleParamsSidebar}
                title="Expand system parameters"
                aria-label="Expand system parameters"
                className="relative z-10 p-2 text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#007AFF] bg-white dark:bg-[#121216] rounded-xl transition-colors cursor-pointer flex items-center justify-center"
              >
                <PanelRightOpen className="w-4 h-4" />
              </button>
            </span>
          </div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-[#86868B] dark:text-[#9CA3AF] lg:[writing-mode:vertical-rl] lg:rotate-180 select-none">
            Parameters
          </span>
        </aside>
      ) : (
        <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 bg-[#F5F5F7]/70 dark:bg-[#121216] border-t lg:border-t-0 lg:border-l border-[#E5E5EA] dark:border-[#242429] lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 overflow-y-auto p-4 flex flex-col gap-4 transition-colors">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E5EA] dark:border-[#242429] gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={toggleParamsSidebar}
                title="Collapse parameters sidebar"
                aria-label="Collapse parameters sidebar"
                className="p-1.5 text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white dark:hover:bg-[#18181D] rounded-lg border border-transparent hover:border-[#E5E5EA] dark:hover:border-[#26262C] transition-all cursor-pointer shrink-0"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                System Parameters
              </span>
            </div>
            <span className="text-[11px] font-mono text-[#007AFF] shrink-0">
              {inputMode === 'tf' ? 'G(s)H(s)' : 'P(s)'}
            </span>
          </div>

          {/* Input Mode Switch */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
              System Formulation
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setInputMode('tf');
                  setSelectedPresetId('');
                }}
                className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                  inputMode === 'tf'
                    ? 'bg-[#1D1D1F] dark:bg-[#007AFF] text-white border-[#1D1D1F] dark:border-[#007AFF]'
                    : 'bg-white dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#D2D2D7] dark:hover:border-[#3F3F46]'
                }`}
              >
                <span className="text-xs font-semibold">Feedback Loop</span>
                <span
                  className={`text-[10px] font-mono ${
                    inputMode === 'tf' ? 'text-white/85' : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                  }`}
                >
                  1 + K·G(s)H(s)
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputMode('poly');
                  setSelectedPresetId('');
                }}
                className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                  inputMode === 'poly'
                    ? 'bg-[#1D1D1F] dark:bg-[#007AFF] text-white border-[#1D1D1F] dark:border-[#007AFF]'
                    : 'bg-white dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#D2D2D7] dark:hover:border-[#3F3F46]'
                }`}
              >
                <span className="text-xs font-semibold">Polynomial</span>
                <span
                  className={`text-[10px] font-mono ${
                    inputMode === 'poly' ? 'text-white/85' : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                  }`}
                >
                  P(s) = 0
                </span>
              </button>
            </div>
          </div>

          {/* Function / Polynomial Inputs */}
          {inputMode === 'tf' ? (
            <>
              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-1.5">
                <label
                  htmlFor="routh-num"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]"
                >
                  Numerator N(s)
                </label>
                <input
                  id="routh-num"
                  type="text"
                  value={numInput}
                  onChange={(e) => {
                    setNumInput(e.target.value);
                    setSelectedPresetId('');
                  }}
                  placeholder="e.g. 1 or s+3"
                  className="w-full px-2.5 py-1.5 bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-xs font-mono text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#007AFF]"
                />
                <span className="text-[11px] font-mono text-[#86868B] dark:text-[#71717A] truncate">
                  N(s) = {analysis.valid ? analysis.zerosPreview : '—'}
                </span>
              </div>

              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-1.5">
                <label
                  htmlFor="routh-den"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]"
                >
                  Denominator D(s)
                </label>
                <input
                  id="routh-den"
                  type="text"
                  value={denInput}
                  onChange={(e) => {
                    setDenInput(e.target.value);
                    setSelectedPresetId('');
                  }}
                  placeholder="e.g. s(s+1)(s+2) or 1, 3, 2, 0"
                  className="w-full px-2.5 py-1.5 bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-xs font-mono text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#007AFF]"
                />
                <span className="text-[11px] font-mono text-[#86868B] dark:text-[#71717A] truncate">
                  P(s) = {analysis.valid ? analysis.polyPreview : '—'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-1.5">
                <label
                  htmlFor="routh-poly"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]"
                >
                  Characteristic Polynomial P(s) = 0
                </label>
                <input
                  id="routh-poly"
                  type="text"
                  value={polyInput}
                  onChange={(e) => {
                    setPolyInput(e.target.value);
                    setSelectedPresetId('');
                  }}
                  placeholder="e.g. s^4 + 2s^2 + 1 or 1, 2, 3, 4"
                  className="w-full px-2.5 py-1.5 bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-xs font-mono text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#007AFF]"
                />
                <span className="text-[11px] font-mono text-[#86868B] dark:text-[#71717A] truncate">
                  P(s) = {analysis.valid ? analysis.polyPreview : '—'}
                </span>
              </div>

              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-1.5">
                <label
                  htmlFor="routh-zeros"
                  className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]"
                >
                  Optional Zeros N(s) for s-Plane
                </label>
                <input
                  id="routh-zeros"
                  type="text"
                  value={optionalZerosInput}
                  onChange={(e) => {
                    setOptionalZerosInput(e.target.value);
                    setSelectedPresetId('');
                  }}
                  placeholder="e.g. 1 or s+2"
                  className="w-full px-2.5 py-1.5 bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-xs font-mono text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-[#007AFF]"
                />
                <span className="text-[11px] font-mono text-[#86868B] dark:text-[#71717A] truncate">
                  N(s) = {analysis.valid ? analysis.zerosPreview : '1'}
                </span>
              </div>
            </>
          )}

          {/* Gain / Parameter K Card */}
          {usesSymbolicK && (
            <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="routh-gain-k" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                  {inputMode === 'tf' ? 'Loop Gain K' : 'Parameter K'}
                </label>
                <input
                  id="routh-gain-k"
                  type="number"
                  step="0.5"
                  value={gainK}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) setGainK(v);
                  }}
                  className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                />
              </div>
              <input
                type="range"
                min="0"
                max="25"
                step="0.1"
                value={Math.min(25, Math.max(0, gainK))}
                onChange={(e) => setGainK(parseFloat(e.target.value))}
                className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
              />
            </div>
          )}

          {/* Accepted Syntax Reference */}
          <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
              Accepted Syntax
            </span>
            <p className="text-[11px] font-mono text-[#86868B] dark:text-[#9CA3AF] leading-relaxed">
              Coefficients (1, 2, 3, 4), expanded (s^3 + 2s^2 + 3s + 4), or factored s(s+1)(s+2).
            </p>
          </div>
        </aside>
      )}
    </div>
  );
};
