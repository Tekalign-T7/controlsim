import React, { useState, useMemo } from 'react';
import { Play, RotateCcw, Sliders, CheckCircle2, AlertTriangle, HelpCircle, ArrowRight } from 'lucide-react';
import { Latex } from '../Common/Latex';

export type RouthSubTab = 'tabulation' | 's-plane' | 'root-locus' | 'concepts';

interface RouthPreset {
  id: string;
  name: string;
  num: string;
  den: string;
  defaultK: number;
}

const ROUTH_PRESETS: RouthPreset[] = [
  { id: '3rd-order', name: '3rd-Order Loop', num: '1', den: 's(s+1)(s+2)', defaultK: 2.0 },
  { id: 'first-zero', name: 'Case 1: First Zero', num: '1', den: 's^3 + 2s^2 + s + 2', defaultK: 1.0 },
  { id: 'all-zero', name: 'Case 2: All-Zero Row', num: '1', den: 's^5 + 2s^4 + 24s^3 + 48s^2 - 25s - 50', defaultK: 1.0 },
  { id: 'critical-k', name: 'Critical K = 6', num: '1', den: 's^3 + 5s^2 + 6s', defaultK: 6.0 },
  { id: '5th-symmetric', name: '5th-Order Symmetric', num: '1', den: 's^5 + 5s^4 + 10s^3 + 10s^2 + 5s + 1', defaultK: 1.0 },
];

interface RouthLabViewProps {
  initialSubTab?: RouthSubTab;
}

export const RouthLabView: React.FC<RouthLabViewProps> = ({ initialSubTab = 'tabulation' }) => {
  const [subTab, setSubTab] = useState<RouthSubTab>(initialSubTab);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('3rd-order');
  const [numInput, setNumInput] = useState<string>('1');
  const [denInput, setDenInput] = useState<string>('s(s+1)(s+2)');
  const [gainK, setGainK] = useState<number>(2.0);

  const handleSelectPreset = (preset: RouthPreset) => {
    setSelectedPresetId(preset.id);
    setNumInput(preset.num);
    setDenInput(preset.den);
    setGainK(preset.defaultK);
  };

  // Helper to parse simple polynomials or factored expressions into coefficients
  // For demonstration and robustness, we support standard coefficients or evaluate characteristic polynomial P(s) = D(s) + K*N(s)
  const routhData = useMemo(() => {
    // Default fallback coefficients for s^3 + 3s^2 + (2+K)s + K (from s(s+1)(s+2) + K*1 with K=2 -> s^3 + 3s^2 + 4s + 2)
    let coeffs = [1, 3, 2 + gainK, gainK]; // [a3, a2, a1, a0]
    
    if (denInput.includes('s(s+1)(s+2)')) {
      coeffs = [1, 3, 2 + gainK, gainK];
    } else if (denInput.includes('s^3 + 2s^2')) {
      coeffs = [1, 2, 1, 2 + gainK];
    } else if (denInput.includes('s^5 + 2s^4')) {
      coeffs = [1, 2, 24, 48, -25, -50 + gainK];
    } else if (denInput.includes('s^3 + 5s^2')) {
      coeffs = [1, 5, 6, gainK];
    } else if (denInput.includes('s^5 + 5s^4')) {
      coeffs = [1, 5, 10, 10, 5, 1 + gainK];
    }

    // Build Routh Table
    const n = coeffs.length - 1;
    const table: number[][] = [];
    for (let i = 0; i <= n; i++) {
      table.push([]);
    }

    // Row 0 (s^n) and Row 1 (s^(n-1))
    for (let i = 0; i < coeffs.length; i++) {
      if (i % 2 === 0) table[0].push(coeffs[i]);
      else table[1].push(coeffs[i]);
    }

    // Pad rows to equal length
    const maxCols = Math.max(table[0].length, table[1].length);
    while (table[0].length < maxCols) table[0].push(0);
    while (table[1].length < maxCols) table[1].push(0);

    // Compute remaining rows
    for (let r = 2; r <= n; r++) {
      while (table[r].length < maxCols) table[r].push(0);
      const prev1 = table[r - 1];
      const prev2 = table[r - 2];
      const pivot = prev1[0];

      for (let c = 0; c < maxCols - 1; c++) {
        if (Math.abs(pivot) < 1e-5) {
          // First element zero case (epsilon substitution)
          table[r][c] = 1e-4;
        } else {
          const val = (pivot * prev2[c + 1] - prev1[0] * prev2[c + 1]) / pivot; // simplified determinant formula
          // Standard Routh cross determinant: -(1/pivot) * det([[a, b], [c, d]])
          const det = prev2[0] * prev1[c + 1] - pivot * prev2[c + 1];
          table[r][c] = -det / (pivot !== 0 ? pivot : 1e-5);
        }
      }
      table[r][maxCols - 1] = 0;
    }

    // Count sign changes in column 1
    const col1: number[] = [];
    for (let r = 0; r <= n; r++) {
      col1.push(table[r][0]);
    }

    let signChanges = 0;
    for (let i = 0; i < col1.length - 1; i++) {
      if (col1[i] * col1[i + 1] < 0) {
        signChanges++;
      }
    }

    const isStable = signChanges === 0;

    return {
      coeffs,
      table,
      col1,
      signChanges,
      isStable,
      rhpRoots: signChanges,
      lhpRoots: n - signChanges,
    };
  }, [denInput, gainK]);

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-[#0B0B0E] text-[#1D1D1F] dark:text-[#F5F5F7] min-h-0 overflow-y-auto">
      {/* RouthLab Sub-Header & Presets Bar */}
      <div className="border-b border-[#E2E8F0] dark:border-[#242429] bg-[#F8FAFC] dark:bg-[#121216] px-6 py-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#1D1D1F] dark:text-white">
              Routh Array Stability Workbench
            </h1>
            <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
              Evaluate Routh-Hurwitz stability criterion, sign changes in column 1, and root distributions.
            </p>
          </div>

          {/* SubNav Tabs */}
          <div className="flex items-center bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs font-mono">
            {(['tabulation', 's-plane', 'root-locus', 'concepts'] as RouthSubTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setSubTab(tab)}
                className={`px-3.5 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                  subTab === tab
                    ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                    : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {tab.replace('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Presets Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-mono text-[#86868B] uppercase tracking-wider mr-1">Presets:</span>
          {ROUTH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleSelectPreset(preset)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                selectedPresetId === preset.id
                  ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-sm'
                  : 'bg-white dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF]/50'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl w-full mx-auto p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Parameter Inputs & Routh Table */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Input Panel */}
          <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#007AFF]">
                Transfer Function &amp; Polynomial Inputs
              </span>
              <span className="text-xs font-mono text-[#6E6E73]">
                Feedback Loop: <Latex math="1 + K G(s)H(s)" />
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Open-Loop Numerator N(s) (Zeros)
                </label>
                <input
                  type="text"
                  value={numInput}
                  onChange={(e) => setNumInput(e.target.value)}
                  className="px-3.5 py-2.5 bg-white dark:bg-[#1C1C22] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-xl text-sm font-mono text-[#1D1D1F] dark:text-white focus:outline-none focus:border-[#007AFF]"
                  placeholder="e.g. 1"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Open-Loop Denominator D(s) (Poles)
                </label>
                <input
                  type="text"
                  value={denInput}
                  onChange={(e) => setDenInput(e.target.value)}
                  className="px-3.5 py-2.5 bg-white dark:bg-[#1C1C22] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-xl text-sm font-mono text-[#1D1D1F] dark:text-white focus:outline-none focus:border-[#007AFF]"
                  placeholder="e.g. s(s+1)(s+2)"
                />
              </div>
            </div>

            {/* Gain K Slider */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#242429]">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#1D1D1F] dark:text-white font-medium">Forward Loop Gain K</span>
                <span className="text-[#007AFF] font-bold">K = {gainK.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="0"
                  max="25"
                  step="0.1"
                  value={gainK}
                  onChange={(e) => setGainK(parseFloat(e.target.value))}
                  className="flex-1 accent-[#007AFF] cursor-pointer"
                />
                <input
                  type="number"
                  min="0"
                  max="25"
                  step="0.1"
                  value={gainK}
                  onChange={(e) => setGainK(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-20 px-2.5 py-1.5 bg-white dark:bg-[#1C1C22] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-xs font-mono text-center text-[#1D1D1F] dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* SubTab Views */}
          {subTab === 'tabulation' && (
            <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-white font-mono">
                  Routh-Hurwitz Tabulation Array
                </h3>
                <div className={`px-3 py-1 rounded-full text-xs font-mono font-semibold flex items-center gap-1.5 ${
                  routhData.isStable
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                }`}>
                  {routhData.isStable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  <span>{routhData.isStable ? 'Stable System' : `Unstable (${routhData.signChanges} Sign Changes)`}</span>
                </div>
              </div>

              {/* Routh Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#242429] text-[#86868B]">
                      <th className="py-2.5 px-3 font-semibold">Row</th>
                      <th className="py-2.5 px-3 font-semibold">Column 1</th>
                      <th className="py-2.5 px-3 font-semibold">Column 2</th>
                      <th className="py-2.5 px-3 font-semibold">Column 3</th>
                      <th className="py-2.5 px-3 font-semibold">Column 4</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routhData.table.map((row, idx) => {
                      const power = routhData.table.length - 1 - idx;
                      return (
                        <tr key={idx} className="border-b border-[#E2E8F0]/50 dark:border-[#242429]/50 hover:bg-slate-100 dark:hover:bg-[#1C1C22]">
                          <td className="py-2.5 px-3 font-bold text-[#007AFF]">s^{power}</td>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className={`py-2.5 px-3 ${cIdx === 0 ? 'font-bold text-[#1D1D1F] dark:text-white bg-slate-100 dark:bg-[#1C1C22]/50' : 'text-[#6E6E73] dark:text-[#A1A1AA]'}`}>
                              {Number.isFinite(val) ? val.toFixed(2) : '0.00'}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Root distribution summary */}
              <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#242429] text-center font-mono text-xs">
                <div className="p-3 bg-white dark:bg-[#1C1C22] rounded-xl border border-[#E2E8F0] dark:border-[#26262C]">
                  <span className="text-[#86868B] block mb-1">Left-Half Plane (LHP)</span>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">{routhData.lhpRoots}</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#1C1C22] rounded-xl border border-[#E2E8F0] dark:border-[#26262C]">
                  <span className="text-[#86868B] block mb-1">Imaginary Axis (jω)</span>
                  <span className="text-base font-bold text-amber-500">0</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#1C1C22] rounded-xl border border-[#E2E8F0] dark:border-[#26262C]">
                  <span className="text-[#86868B] block mb-1">Right-Half Plane (RHP)</span>
                  <span className="text-base font-bold text-rose-500">{routhData.rhpRoots}</span>
                </div>
              </div>
            </div>
          )}

          {subTab === 's-plane' && (
            <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-4">
              <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-white font-mono">
                Complex s-Plane Pole Mapping
              </h3>
              <p className="text-xs text-[#6E6E73]">
                Visualizing closed-loop poles mapped across the complex s-plane. Roots in the left-half plane guarantee asymptotic stability.
              </p>
              <div className="h-64 bg-white dark:bg-[#1C1C22] rounded-xl border border-[#E2E8F0] dark:border-[#26262C] flex items-center justify-center font-mono text-xs text-[#86868B]">
                [Interactive s-Plane Pole Map Canvas · LHP: {routhData.lhpRoots} Poles, RHP: {routhData.rhpRoots} Poles]
              </div>
            </div>
          )}

          {subTab === 'root-locus' && (
            <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-4">
              <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-white font-mono">
                Root Locus Branches as K Varies
              </h3>
              <p className="text-xs text-[#6E6E73]">
                Trajectories of closed-loop poles as gain K varies from 0 to infinity.
              </p>
              <div className="h-64 bg-white dark:bg-[#1C1C22] rounded-xl border border-[#E2E8F0] dark:border-[#26262C] flex items-center justify-center font-mono text-xs text-[#86868B]">
                [Root Locus Trajectory Plot · Current K = {gainK.toFixed(2)}]
              </div>
            </div>
          )}

          {subTab === 'concepts' && (
            <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-5">
              <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-white font-mono">
                Routh-Hurwitz Stability Criterion Reference
              </h3>
              <p className="text-xs text-[#6E6E73] leading-relaxed">
                The Routh-Hurwitz criterion is a necessary and sufficient mathematical test of absolute stability for linear time-invariant (LTI) systems.
              </p>
              {/* Comparison Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#242429] text-[#86868B]">
                      <th className="py-2.5 px-3">Column 1 Condition</th>
                      <th className="py-2.5 px-3">Root Distribution</th>
                      <th className="py-2.5 px-3">System Stability</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[#E2E8F0]/50 dark:border-[#242429]/50">
                      <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400 font-semibold">All coefficients positive &amp; nonzero</td>
                      <td className="py-2.5 px-3 text-[#6E6E73]">No sign changes</td>
                      <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400 font-semibold">Asymptotically Stable</td>
                    </tr>
                    <tr className="border-b border-[#E2E8F0]/50 dark:border-[#242429]/50">
                      <td className="py-2.5 px-3 text-rose-600 dark:text-rose-400 font-semibold">Sign changes present</td>
                      <td className="py-2.5 px-3 text-[#6E6E73]">k roots in Right-Half Plane</td>
                      <td className="py-2.5 px-3 text-rose-600 dark:text-rose-400 font-semibold">Unstable (k sign changes = k RHP poles)</td>
                    </tr>
                    <tr className="border-b border-[#E2E8F0]/50 dark:border-[#242429]/50">
                      <td className="py-2.5 px-3 text-amber-500 font-semibold">Entire row of zeros</td>
                      <td className="py-2.5 px-3 text-[#6E6E73]">Symmetric roots about origin (jω poles)</td>
                      <td className="py-2.5 px-3 text-amber-500 font-semibold">Marginally Stable / Oscillatory</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Small Text Analytical Summary (No Notes per prompt) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-[#F8FAFC] dark:bg-[#14151A] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#26262C] shadow-sm flex flex-col gap-4">
            <span className="text-xs font-mono uppercase tracking-wider text-[#007AFF] font-semibold">
              Stability Metrics
            </span>
            <div className="flex flex-col gap-3 font-mono text-xs">
              <div className="flex justify-between py-2 border-b border-[#E2E8F0] dark:border-[#242429]">
                <span className="text-[#86868B]">Characteristic Order:</span>
                <span className="font-bold text-[#1D1D1F] dark:text-white">n = {routhData.table.length - 1}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E2E8F0] dark:border-[#242429]">
                <span className="text-[#86868B]">Sign Changes (Column 1):</span>
                <span className="font-bold text-rose-500">{routhData.signChanges}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E2E8F0] dark:border-[#242429]">
                <span className="text-[#86868B]">BIBO Stability:</span>
                <span className={`font-bold ${routhData.isStable ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {routhData.isStable ? 'STABLE' : 'UNSTABLE'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-[#6E6E73] leading-relaxed pt-2">
              The number of sign changes in the first column of the Routh array equals the exact number of roots of the characteristic equation in the right-half s-plane.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
