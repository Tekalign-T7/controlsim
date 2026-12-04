import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  LayoutGrid,
  Search,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  ArrowUpRight,
  Play,
  Pause,
  RotateCcw,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Home,
  Minimize2,
  Sun,
  Moon,
  Table2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Latex } from '../Common/Latex';
import { LtiBlockDiagram } from '../Playground/LtiBlockDiagram';
import {
  LtiInputSignal,
  LtiParameterMode,
  LtiParameters,
  LtiTimeDomainCanvas,
  resolveLtiCoefficients,
  simulateLtiResponse,
} from '../Playground/LtiTimeDomainCanvas';
import {
  StandardSignalsCanvas,
  StandardSignalParams,
  StandardSignalType,
  evaluateStandardSignal,
} from '../Playground/StandardSignalsCanvas';
import { StandardSignalRealLifeCanvas } from '../Playground/StandardSignalRealLifeCanvas';
import { LtiRealLifeCanvas } from '../Playground/LtiRealLifeCanvas';
import { LtiSPlaneCanvas } from '../Playground/LtiSPlaneCanvas';
import { RouthLabView, RouthStatusSummary, RouthSubTab } from './RouthLabView';

export type DashboardTab = 'overview' | 'standard-signals' | 'time-domain' | 'routh-stability';

interface ControlSimDashboardProps {
  initialTab?: DashboardTab;
  initialSubTab?: RouthSubTab;
  onBackToLanding: () => void;
}

interface ExperimentRow {
  id: string;
  code: string;
  name: string;
  orderLabel: string;
  regime: string;
  status: 'Stable' | 'Oscillatory' | 'Marginal';
  preset: LtiParameters;
}

const EXPERIMENT_ROWS: ExperimentRow[] = [
  {
    id: 'exp-1',
    code: '#LEC-01',
    name: '1st-Order Step (K = 10, T = 1.5s)',
    orderLabel: '1st-Order LTI',
    regime: 'K = 10, T = 1.5 s',
    status: 'Stable',
    preset: {
      order: 1,
      parameterMode: 'standard',
      gain: 10.0,
      tau: 1.5,
      wn: 3.0,
      zeta: 0.7,
      pole1: -0.67,
      polyA1: 4.2,
      polyA0: 9.0,
      inputType: 'step',
      inputAmplitude: 1.0,
      durationSec: 10,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: true,
      showEnvelope: false,
    },
  },
  {
    id: 'exp-2',
    code: '#LEC-02',
    name: '2nd-Order Underdamped (ωn = 4, ζ = 0.5)',
    orderLabel: '2nd-Order LTI',
    regime: 'ωn = 4.0, ζ = 0.50',
    status: 'Oscillatory',
    preset: {
      order: 2,
      parameterMode: 'standard',
      gain: 1.0,
      tau: 0.6,
      wn: 4.0,
      zeta: 0.5,
      pole1: -1.67,
      polyA1: 4.0,
      polyA0: 16.0,
      inputType: 'step',
      inputAmplitude: 1.0,
      durationSec: 5,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: true,
      showEnvelope: true,
    },
  },
  {
    id: 'exp-3',
    code: '#LEC-03',
    name: '2nd-Order Critically Damped (ζ = 1.0)',
    orderLabel: '2nd-Order LTI',
    regime: 'ωn = 3.5, ζ = 1.00',
    status: 'Stable',
    preset: {
      order: 2,
      parameterMode: 'standard',
      gain: 1.0,
      tau: 0.6,
      wn: 3.5,
      zeta: 1.0,
      pole1: -1.67,
      polyA1: 7.0,
      polyA0: 12.25,
      inputType: 'step',
      inputAmplitude: 1.0,
      durationSec: 5,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: true,
      showEnvelope: false,
    },
  },
  {
    id: 'exp-4',
    code: '#LEC-04',
    name: '2nd-Order Undamped Oscillator (ζ = 0)',
    orderLabel: '2nd-Order LTI',
    regime: 'ωn = 3.0, ζ = 0.00',
    status: 'Marginal',
    preset: {
      order: 2,
      parameterMode: 'standard',
      gain: 1.0,
      tau: 0.6,
      wn: 3.0,
      zeta: 0.0,
      pole1: -1.67,
      polyA1: 0.0,
      polyA0: 9.0,
      inputType: 'step',
      inputAmplitude: 1.0,
      durationSec: 10,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: false,
      showEnvelope: false,
    },
  },
  {
    id: 'exp-5',
    code: '#LEC-05',
    name: '1st-Order Ramp Lag (t·u(t))',
    orderLabel: '1st-Order LTI',
    regime: 'K = 1.0, T = 1.2 s',
    status: 'Stable',
    preset: {
      order: 1,
      parameterMode: 'standard',
      gain: 1.0,
      tau: 1.2,
      wn: 3.0,
      zeta: 0.7,
      pole1: -0.83,
      polyA1: 4.2,
      polyA0: 9.0,
      inputType: 'ramp',
      inputAmplitude: 1.0,
      durationSec: 10,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: true,
      showEnvelope: false,
    },
  },
  {
    id: 'exp-6',
    code: '#LEC-06',
    name: '3rd-Order Cascade Pole-Zero',
    orderLabel: '3rd-Order LTI',
    regime: 'T = 0.6s, ωn = 3.5, ζ = 0.5',
    status: 'Stable',
    preset: {
      order: 3,
      parameterMode: 'standard',
      gain: 1.0,
      tau: 0.6,
      wn: 3.5,
      zeta: 0.5,
      pole1: -1.67,
      polyA1: 3.5,
      polyA0: 12.25,
      inputType: 'step',
      inputAmplitude: 1.0,
      durationSec: 10,
      settlingTolerance: 0.02,
      showReference: true,
      showMilestones: true,
      showEnvelope: false,
    },
  },
];

const SPEED_OPTIONS = [0.2, 0.5, 1, 2] as const;
const DURATION_OPTIONS = [5, 10, 15, 20] as const;

const INPUT_SIGNALS: { id: LtiInputSignal; label: string; latex: string }[] = [
  { id: 'impulse', label: 'Impulse', latex: '\\delta(t)' },
  { id: 'step', label: 'Step', latex: 'u(t)' },
  { id: 'ramp', label: 'Ramp', latex: 't\\,u(t)' },
  { id: 'parabolic', label: 'Parabolic', latex: '\\tfrac{1}{2}t^2 u(t)' },
];

export const ControlSimDashboard: React.FC<ControlSimDashboardProps> = ({
  initialTab = 'overview',
  initialSubTab = 'tabulation',
  onBackToLanding,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [ltiSubmenuOpen, setLtiSubmenuOpen] = useState(true);
  const [routhResetCount, setRouthResetCount] = useState(0);
  const [routhStatus, setRouthStatus] = useState<RouthStatusSummary | null>(null);
  const [routhScrolled, setRouthScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [paramsSidebarCollapsed, setParamsSidebarCollapsed] = useState(true);
  const [isRunning, setIsRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [expandedCard, setExpandedCard] = useState<
    'signal-chart' | 'object-sim' | 'lti-chart' | 'lti-sim' | 'lti-splane' | null
  >(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setExpandedCard(null);
    setParamsSidebarCollapsed(true);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'routh-stability') {
      setRouthScrolled(false);
      return;
    }
    const handleScroll = () => {
      setRouthScrolled(window.scrollY > 90);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedCard(null);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSidebarCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        setSidebarCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

const DEFAULT_LTI_PARAMS: LtiParameters = {
  order: 2,
  parameterMode: 'standard',
  gain: 1.0,
  tau: 0.6,
  wn: 4.0,
  zeta: 0.5,
  pole1: -1.67,
  polyA1: 4.0,
  polyA0: 16.0,
  inputType: 'step',
  inputAmplitude: 1.0,
  durationSec: 5,
  settlingTolerance: 0.02,
  showReference: true,
  showMilestones: true,
  showEnvelope: true,
};

const DEFAULT_STD_SIGNAL_PARAMS: StandardSignalParams = {
  signalType: 'impulse',
  amplitude: 1.0,
  delaySec: 1.0,
  omega: 3.0,
  durationSec: 5,
  showUnitReference: true,
  showDerivative: false,
  showIntegral: false,
  showSampleMarkers: true,
};

  const [ltiParams, setLtiParams] = useState<LtiParameters>(DEFAULT_LTI_PARAMS);
  const [ltiCursorTime, setLtiCursorTime] = useState<number>(0);

  const [stdSignalParams, setStdSignalParams] = useState<StandardSignalParams>(
    DEFAULT_STD_SIGNAL_PARAMS
  );

  const durationSec = ltiParams.durationSec ?? 5;
  const activeSweepDuration =
    activeTab === 'standard-signals' ? stdSignalParams.durationSec : durationSec;
  const showReference = ltiParams.showReference ?? true;
  const showMilestones = ltiParams.showMilestones ?? true;
  const showEnvelope = ltiParams.showEnvelope ?? true;
  const settlingTolerance = ltiParams.settlingTolerance ?? 0.02;

  const ltiResponseData = useMemo(
    () => simulateLtiResponse(ltiParams, durationSec, 0.01),
    [ltiParams, durationSec]
  );

  const resolvedCoeffs = useMemo(() => resolveLtiCoefficients(ltiParams), [ltiParams]);

  useEffect(() => {
    let frameId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const elapsed = (time - lastTime) / 1000;
      lastTime = time;

      if (isRunning) {
        setLtiCursorTime(
          (prev) => (prev + Math.min(0.05, elapsed) * 1.2 * simSpeed) % activeSweepDuration
        );
      }

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [isRunning, simSpeed, activeSweepDuration]);

  const handleReset = () => {
    setLtiCursorTime(0);
    setSimSpeed(1);
    setLtiParams(DEFAULT_LTI_PARAMS);
    setStdSignalParams(DEFAULT_STD_SIGNAL_PARAMS);
    setRouthResetCount((c) => c + 1);
  };

  const handleLoadPreset = (preset: LtiParameters, switchToFullView = true) => {
    setLtiParams(preset);
    setLtiCursorTime(0);
    if (switchToFullView) {
      setActiveTab('time-domain');
    }
  };

  const handleSwitchParameterMode = (mode: LtiParameterMode) => {
    if (mode === (ltiParams.parameterMode ?? 'standard')) return;
    if (mode === 'poles') {
      const coeffs = resolveLtiCoefficients(ltiParams);
      setLtiParams((p) => ({
        ...p,
        parameterMode: 'poles',
        pole1: Number(coeffs.realPole.toFixed(2)),
        polyA1: Number(coeffs.a1.toFixed(2)),
        polyA0: Number(coeffs.a0.toFixed(2)),
      }));
    } else {
      const coeffs = resolveLtiCoefficients(ltiParams);
      const safeTau =
        Math.abs(coeffs.realPole) > 0.05 ? -1 / coeffs.realPole : ltiParams.tau;
      setLtiParams((p) => ({
        ...p,
        parameterMode: 'standard',
        tau: Number(Math.max(0.05, Math.min(5, Math.abs(safeTau))).toFixed(2)),
        wn: Number(Math.max(0.2, Math.min(15, coeffs.effectiveWn || 4.0)).toFixed(2)),
        zeta: Number(Math.max(-1, Math.min(3, coeffs.effectiveZeta)).toFixed(2)),
      }));
    }
  };

  const updateNumericParam = (key: keyof LtiParameters, rawValue: string) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setLtiParams((p) => ({ ...p, [key]: parsed }));
  };

  const filteredExperiments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return EXPERIMENT_ROWS;
    return EXPERIMENT_ROWS.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.orderLabel.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const probePoint = useMemo(() => {
    const pts = ltiResponseData.points;
    const targetT = ltiCursorTime % durationSec;
    return (
      pts.find((p) => p.t >= targetT) ||
      pts[pts.length - 1] || { t: 0, y: 0, r: 0 }
    );
  }, [ltiResponseData.points, ltiCursorTime, durationSec]);

  const stdSignalProbe = useMemo(() => {
    const t = ltiCursorTime % stdSignalParams.durationSec;
    const ev = evaluateStandardSignal(
      stdSignalParams.signalType,
      t,
      stdSignalParams.amplitude,
      stdSignalParams.delaySec,
      stdSignalParams.omega
    );
    return { t, ...ev };
  }, [ltiCursorTime, stdSignalParams]);

  const stdSignalLatex = useMemo(() => {
    const { signalType, amplitude, delaySec, omega } = stdSignalParams;
    const A = amplitude.toFixed(1).replace(/\.0$/, '');
    const t0 = delaySec.toFixed(1).replace(/\.0$/, '');
    const tArg = delaySec > 0 ? `(t - ${t0})` : 't';
    const condGe = delaySec > 0 ? `t \\ge ${t0}` : 't \\ge 0';
    const condLt = delaySec > 0 ? `t < ${t0}` : 't < 0';
    const condEq = delaySec > 0 ? `t = ${t0}` : 't = 0';
    const condNeq = delaySec > 0 ? `t \\ne ${t0}` : 't \\ne 0';
    const delayFactor = delaySec > 0 ? `e^{-${t0}s}` : '';

    switch (signalType) {
      case 'impulse':
        return {
          title: 'Impulse Signal',
          piecewise: `\\delta${delaySec > 0 ? `(t-${t0})` : '(t)'} = \\begin{cases} ${A} & \\text{for } ${condEq} \\\\ 0 & \\text{for } ${condNeq} \\end{cases}`,
          laplace: `\\mathcal{L}[${A === '1' ? '' : A}\\delta${delaySec > 0 ? `(t-${t0})` : '(t)'}] = ${A}${delayFactor}`,
          deriv: `\\frac{d}{dt}\\delta(t) = \\delta'(t)`,
          integ: `\\int_{-\\infty}^{t} ${A === '1' ? '' : A}\\delta(\\tau)\\,d\\tau = ${A === '1' ? '' : A}u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
        };
      case 'step':
        return {
          title: 'Step Signal',
          piecewise: `U${delaySec > 0 ? `(t-${t0})` : '(t)'} = \\begin{cases} ${A} & \\text{for } ${condGe} \\\\ 0 & \\text{for } ${condLt} \\end{cases}`,
          laplace: `\\mathcal{L}[${A === '1' ? '' : A}u${delaySec > 0 ? `(t-${t0})` : '(t)'}] = \\frac{${A}${delayFactor}}{s}`,
          deriv: `\\frac{d}{dt}U(t) = ${A === '1' ? '' : A}\\delta${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
          integ: `\\int_0^t U(\\tau)\\,d\\tau = ${A === '1' ? '' : A}${tArg}\\,u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
        };
      case 'ramp':
        return {
          title: 'Ramp Signal',
          piecewise: `r(t) = \\begin{cases} ${A === '1' ? '' : A}${tArg} & \\text{for } ${condGe} \\\\ 0 & \\text{for } ${condLt} \\end{cases}`,
          laplace: `\\mathcal{L}[r(t)] = \\frac{${A}${delayFactor}}{s^2}`,
          deriv: `\\frac{d}{dt}r(t) = ${A === '1' ? '' : A}u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
          integ: `\\int_0^t r(\\tau)\\,d\\tau = \\frac{${A === '1' ? '' : A}${tArg}^2}{2}\\,u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
        };
      case 'parabolic':
        return {
          title: 'Parabolic Signal',
          piecewise: `p(t) = \\begin{cases} \\dfrac{${A === '1' ? '' : A}${tArg}^2}{2} & \\text{for } ${condGe} \\\\ 0 & \\text{for } ${condLt} \\end{cases}`,
          laplace: `\\mathcal{L}[p(t)] = \\frac{${A}${delayFactor}}{s^3}`,
          deriv: `\\frac{d}{dt}p(t) = ${A === '1' ? '' : A}${tArg}\\,u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
          integ: `\\int_0^t p(\\tau)\\,d\\tau = \\frac{${A === '1' ? '' : A}${tArg}^3}{6}\\,u${delaySec > 0 ? `(t-${t0})` : '(t)'}`,
        };
      case 'sinusoid': {
        const wStr = omega.toFixed(1).replace(/\.0$/, '');
        return {
          title: 'Sinusoidal Signal',
          piecewise: `x(t) = \\begin{cases} ${A === '1' ? '' : A}\\sin(${wStr}${tArg}) & \\text{for } ${condGe} \\\\ 0 & \\text{for } ${condLt} \\end{cases}`,
          laplace: `\\mathcal{L}[x(t)] = \\frac{${A}\\cdot ${wStr}${delayFactor}}{s^2 + ${wStr}^2}`,
          deriv: `\\frac{d}{dt}x(t) = ${(amplitude * omega).toFixed(1)}\\cos(${wStr}${tArg})`,
          integ: `\\int_0^t x(\\tau)\\,d\\tau = \\frac{${A}}{${wStr}}(1 - \\cos(${wStr}${tArg}))`,
        };
      }
    }
  }, [stdSignalParams]);

  const ltiSubLinks: { id: DashboardTab; label: string }[] = [
    { id: 'standard-signals', label: 'Standard Signals' },
    { id: 'time-domain', label: 'System Response' },
  ];

  // Overview preview waveform data (White Theme)
  const previewChart = useMemo(() => {
    const W = 380;
    const H = 178;
    const padL = 34;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const ys = ltiResponseData.points.map((p) => p.y);
    const rs = ltiResponseData.points.map((p) => p.r);
    const minY = Math.min(0, ...ys);
    const maxY = Math.max(
      1.2,
      resolvedCoeffs.gain * resolvedCoeffs.amplitude * 1.4,
      ...ys,
      ...(ltiParams.inputType !== 'impulse' ? rs : [])
    );
    const spanY = Math.max(0.5, maxY - minY);

    const toX = (t: number) => padL + (t / durationSec) * plotW;
    const toY = (y: number) => padT + plotH - ((y - minY) / spanY) * plotH;

    const sampled = ltiResponseData.points.filter((_, idx) => idx % 2 === 0);
    const fullPath = sampled
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.t).toFixed(1)} ${toY(p.y).toFixed(1)}`)
      .join(' ');

    const activePoints = sampled.filter((p) => p.t <= ltiCursorTime);
    const activePath =
      activePoints.length > 0
        ? activePoints
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.t).toFixed(1)} ${toY(p.y).toFixed(1)}`)
            .join(' ')
        : '';

    const cursorPt =
      ltiResponseData.points.find((p) => p.t >= ltiCursorTime) ||
      ltiResponseData.points[ltiResponseData.points.length - 1];

    const targetVal =
      ltiParams.inputType === 'step' ? resolvedCoeffs.gain * resolvedCoeffs.amplitude : 0;

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      fullPath,
      activePath,
      cursorX: toX(cursorPt.t),
      cursorY: toY(cursorPt.y),
      targetY: toY(targetVal),
      zeroY: toY(0),
      maxY,
    };
  }, [ltiResponseData, ltiCursorTime, resolvedCoeffs, ltiParams.inputType, durationSec]);

  // LaTeX Formulas aligned with Lecture-5 (Slides 13-32)
  const latexFormulas = useMemo(() => {
    const { gain, amplitude, realPole, a1, a0, effectiveWn, effectiveZeta, effectiveTau } =
      resolvedCoeffs;
    const mode = ltiParams.parameterMode ?? 'standard';
    const A = amplitude;
    const AK = (A * gain).toFixed(2).replace(/\.00$/, '');
    const Kstr = gain.toFixed(2).replace(/\.00$/, '');
    const Tstr = effectiveTau.toFixed(2).replace(/\.00$/, '');

    let tfLatex = '';
    if (mode === 'poles') {
      const pAbs = Math.abs(realPole).toFixed(2);
      const pTerm = realPole <= 0 ? `s + ${pAbs}` : `s - ${pAbs}`;
      const a1Term = a1 >= 0 ? `+ ${a1.toFixed(2)}s` : `- ${Math.abs(a1).toFixed(2)}s`;
      const a0Term = a0 >= 0 ? `+ ${a0.toFixed(2)}` : `- ${Math.abs(a0).toFixed(2)}`;
      if (ltiParams.order === 1) {
        tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${(gain * Math.abs(realPole || 1)).toFixed(2)}}{${pTerm}}`;
      } else if (ltiParams.order === 2) {
        tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${(gain * Math.abs(a0 || 1)).toFixed(2)}}{s^2 ${a1Term} ${a0Term}}`;
      } else {
        tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${(gain * Math.abs(realPole || 1) * Math.abs(a0 || 1)).toFixed(2)}}{(${pTerm})(s^2 ${a1Term} ${a0Term})}`;
      }
    } else if (ltiParams.order === 1) {
      tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${Kstr}}{${Tstr}s + 1}`;
    } else if (ltiParams.order === 2) {
      tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${Kstr}\\,\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2} = \\frac{${(gain * effectiveWn * effectiveWn).toFixed(2)}}{s^2 + ${(2 * effectiveZeta * effectiveWn).toFixed(2)}s + ${(effectiveWn * effectiveWn).toFixed(2)}}`;
    } else {
      tfLatex = `\\frac{C(s)}{R(s)} = \\frac{${Kstr}\\,\\omega_n^2}{(${Tstr}s + 1)(s^2 + 2\\zeta\\omega_n s + \\omega_n^2)}`;
    }

    // Output C(s) and Inverse Laplace Time Response c(t)
    let timeLatex = '';
    if (ltiParams.order === 1 && effectiveTau > 0) {
      if (ltiParams.inputType === 'impulse') {
        timeLatex = `c(t) = \\frac{${AK}}{${Tstr}} e^{-t/${Tstr}}\\,u(t)`;
      } else if (ltiParams.inputType === 'step') {
        timeLatex = `c(t) = ${AK}\\left(1 - e^{-t/${Tstr}}\\right)u(t)`;
      } else if (ltiParams.inputType === 'ramp') {
        timeLatex = `c(t) = ${AK}\\left(t - ${Tstr} + ${Tstr}e^{-t/${Tstr}}\\right)u(t)`;
      } else {
        timeLatex = `c(t) = ${AK}\\left(\\frac{t^2}{2} - ${Tstr}t + ${Tstr}^2 - ${Tstr}^2 e^{-t/${Tstr}}\\right)u(t)`;
      }
    } else if (
      ltiParams.order === 2 &&
      ltiParams.inputType === 'step' &&
      ltiResponseData.metrics.dampingRegime === 'underdamped'
    ) {
      const sigma = (effectiveZeta * effectiveWn).toFixed(2);
      const wd = ltiResponseData.metrics.dampedFreqWd.toFixed(2);
      const zCoeff = (effectiveZeta / Math.sqrt(Math.max(1e-4, 1 - effectiveZeta * effectiveZeta))).toFixed(2);
      timeLatex = `c(t) = ${AK}\\left(1 - e^{-${sigma}t}\\cos ${wd}t - ${zCoeff}\\,e^{-${sigma}t}\\sin ${wd}t\\right)u(t)`;
    } else if (ltiParams.order === 2 && ltiParams.inputType === 'step' && ltiResponseData.metrics.dampingRegime === 'critically-damped') {
      const wnStr = effectiveWn.toFixed(2);
      timeLatex = `c(t) = ${AK}\\left(1 - e^{-${wnStr}t}(1 + ${wnStr}t)\\right)u(t)`;
    } else {
      timeLatex = `c(t) = \\mathcal{L}^{-1}\\!\\left[G(s)\\,R(s)\\right]`;
    }

    return { tfLatex, timeLatex };
  }, [ltiParams, resolvedCoeffs, ltiResponseData.metrics]);

  const parameterMode: LtiParameterMode = ltiParams.parameterMode ?? 'standard';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0B0E] text-[#1D1D1F] dark:text-[#F5F5F7] flex font-sans transition-colors">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* =========================================
          LEFT NAVIGATION SIDEBAR (Collapsible with PanelLeftClose/Open)
         ========================================= */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen shrink-0 bg-[#F5F5F7] dark:bg-[#121216] border-r border-[#E5E5EA] dark:border-[#242429] flex flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[74px] p-3' : 'lg:w-[258px] p-4'
        } w-[258px] ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col gap-4 overflow-y-auto">
          {/* Workspace Header + Modern Collapse Button */}
          <div
            className={`flex items-center pt-1 ${
              sidebarCollapsed ? 'justify-center' : 'justify-between px-1'
            }`}
          >
            {!sidebarCollapsed && (
              <button
                onClick={() => setActiveTab('overview')}
                className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
              >
                <img
                  src="/assets/aistudio/controlsim_logo_transparent.png"
                  alt="ControlSim Logo"
                  className="w-7 h-7 object-contain shrink-0 dark:invert"
                />
                <div className="flex flex-col truncate">
                  <span className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#007AFF] transition-colors truncate">
                    ControlSim
                  </span>
                  <span className="text-[11px] text-[#86868B] dark:text-[#9CA3AF] leading-tight truncate">
                    Simulation Workspace
                  </span>
                </div>
              </button>
            )}

            {/* Modern Sidebar Collapse Toggle Icon */}
            <button
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setSidebarOpen(false);
                } else {
                  setSidebarCollapsed(!sidebarCollapsed);
                }
              }}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white dark:hover:bg-[#18181D] rounded-lg border border-transparent hover:border-[#E5E5EA] dark:hover:border-[#26262C] transition-all cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Search Input (shown when expanded) */}
          {!sidebarCollapsed ? (
            <div className="relative flex items-center bg-[#E8E8ED]/80 dark:bg-[#18181D] rounded-xl px-3 py-2 border border-transparent dark:border-[#26262C] focus-within:border-[#007AFF]/50 focus-within:bg-white dark:focus-within:bg-[#1C1C22] transition-all">
              <Search className="w-3.5 h-3.5 text-[#86868B] dark:text-[#9CA3AF] shrink-0 mr-2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="w-full bg-transparent text-xs text-[#1D1D1F] dark:text-[#F5F5F7] placeholder-[#86868B] dark:placeholder-[#71717A] focus:outline-none"
              />
              <div className="hidden sm:flex items-center gap-1 ml-1 shrink-0">
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-[#86868B] dark:text-[#9CA3AF] bg-white dark:bg-[#121216] rounded border border-[#D2D2D7]/70 dark:border-[#26262C]">
                  ⌘K
                </kbd>
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-[#86868B] dark:text-[#9CA3AF] bg-white dark:bg-[#121216] rounded border border-[#D2D2D7]/70 dark:border-[#26262C]">
                  /
                </kbd>
              </div>
            </div>
          ) : (
            <button
              onClick={() => {
                setSidebarCollapsed(false);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
              title="Search presets (⌘K)"
              className="mx-auto p-2.5 rounded-xl text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white dark:hover:bg-[#18181D] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Quick Search Results */}
          {!sidebarCollapsed && searchQuery.trim().length > 0 && (
            <div className="flex flex-col gap-1 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] p-2">
              <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#86868B] dark:text-[#9CA3AF]">
                Presets ({filteredExperiments.length})
              </span>
              {filteredExperiments.length === 0 ? (
                <span className="px-1.5 py-1 text-[11px] text-[#86868B] dark:text-[#9CA3AF]">No presets found</span>
              ) : (
                filteredExperiments.map((row) => (
                  <button
                    key={row.id}
                    onClick={() => {
                      handleLoadPreset(row.preset, true);
                      setSidebarOpen(false);
                      setSidebarCollapsed(true);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#F5F5F7] dark:hover:bg-[#222229] text-[11px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate transition-colors cursor-pointer"
                  >
                    {row.name}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Main Menu */}
          <div className="flex flex-col gap-1">
            {!sidebarCollapsed && (
              <span className="px-2.5 pb-1 text-[11px] font-medium text-[#86868B] dark:text-[#9CA3AF]">
                Main Menu
              </span>
            )}

            {/* Dashboard Link */}
            <button
              onClick={() => {
                setActiveTab('overview');
                setSidebarOpen(false);
                setSidebarCollapsed(true);
              }}
              title={sidebarCollapsed ? 'Dashboard' : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
              } rounded-xl text-[13px] transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#E5E5EA]/90 dark:bg-[#1F2028] text-[#1D1D1F] dark:text-white font-semibold'
                  : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#18181D] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <LayoutGrid
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'overview' ? 'text-[#1D1D1F] dark:text-white' : 'text-[#86868B] dark:text-[#9CA3AF]'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">Dashboard</span>}
              </span>
            </button>

            {/* Time-Domain LTI Parent Link + Collapsible Sub-Links */}
            <div className="flex flex-col">
              <button
                onClick={() => {
                  if (sidebarCollapsed) {
                    setSidebarCollapsed(false);
                    setLtiSubmenuOpen(true);
                  } else {
                    setLtiSubmenuOpen(!ltiSubmenuOpen);
                  }
                }}
                title={sidebarCollapsed ? 'Time-Domain LTI' : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                } rounded-xl text-[13px] transition-all cursor-pointer ${
                  activeTab === 'standard-signals' || activeTab === 'time-domain'
                    ? 'text-[#1D1D1F] dark:text-white font-medium hover:bg-white/60 dark:hover:bg-[#18181D]'
                    : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#18181D] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === 'standard-signals' || activeTab === 'time-domain'
                        ? 'text-[#007AFF]'
                        : 'text-[#86868B] dark:text-[#9CA3AF]'
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 18L10 6" />
                    <path d="M10 18L14 6" />
                    <path d="M14 18L18 6" />
                  </svg>
                  {!sidebarCollapsed && <span className="truncate">Time-Domain LTI</span>}
                </span>
                {!sidebarCollapsed &&
                  (ltiSubmenuOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#86868B] dark:text-[#9CA3AF]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#86868B] dark:text-[#9CA3AF]" />
                  ))}
              </button>

              {/* Hierarchical Sub-Links with Dots */}
              {!sidebarCollapsed && ltiSubmenuOpen && (
                <div className="relative pl-7 pr-1 pt-0.5 pb-1 flex flex-col gap-0.5">
                  {ltiSubLinks.map((sub) => {
                    const isSubActive = activeTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        onClick={() => {
                          setActiveTab(sub.id);
                          setSidebarOpen(false);
                          setSidebarCollapsed(true);
                        }}
                        className={`relative w-full text-left px-3 py-2 rounded-xl text-[13px] transition-all cursor-pointer flex items-center ${
                          isSubActive
                            ? 'bg-[#E5E5EA]/90 dark:bg-[#1F2028] text-[#1D1D1F] dark:text-white font-semibold'
                            : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#18181D] font-medium'
                        }`}
                      >
                        {/* Dot aligned onto vertical line */}
                        <span
                          className={`absolute -left-[11px] top-1/2 -translate-y-1/2 w-[6px] h-[6px] rounded-full transition-colors ${
                            isSubActive ? 'bg-[#1D1D1F] dark:bg-[#007AFF]' : 'bg-[#C7C7CC] dark:bg-[#3F3F46]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Routh Array Stability Nav (at bottom of current sidebar nav) */}
            <button
              onClick={() => {
                setActiveTab('routh-stability');
                setSidebarOpen(false);
                setSidebarCollapsed(true);
              }}
              title={sidebarCollapsed ? 'Routh Array Stability' : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
              } rounded-xl text-[13px] transition-all cursor-pointer ${
                activeTab === 'routh-stability'
                  ? 'bg-[#E5E5EA]/90 dark:bg-[#1F2028] text-[#1D1D1F] dark:text-white font-semibold'
                  : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#18181D] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Table2
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'routh-stability'
                      ? 'text-[#007AFF]'
                      : 'text-[#86868B] dark:text-[#9CA3AF]'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">Routh Array Stability</span>}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Back to Landing Action */}
        <div className="pt-3 border-t border-[#E5E5EA] dark:border-[#242429]">
          <button
            onClick={onBackToLanding}
            title="Back to Landing Page"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#1D1D1F]/70 dark:text-[#A1A1AA] hover:text-[#1D1D1F] dark:hover:text-white bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Back to Landing Page</span>}
          </button>
        </div>
      </aside>

      {/* =========================================
          MAIN WORKSPACE CANVAS (#F8FAFC Outer Page Background)
         ========================================= */}
      <main className={`flex-1 ${activeTab === 'overview' ? 'bg-white dark:bg-[#0B0B0E]' : 'bg-[#E8F0FA] dark:bg-[#0B0B0E]'} min-w-0 flex flex-col transition-colors`}>
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-30 bg-[#FFFFFF] dark:bg-[#121216] border-b border-[#E2E8F0] dark:border-[#242429] px-5 lg:px-8 h-16 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#18181D] rounded-lg border border-[#E5E5EA] dark:border-[#26262C]"
              aria-label="Toggle menu"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono truncate">
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">ControlSim</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#AAAAAA] dark:text-[#52525B] shrink-0" />
              {activeTab === 'overview' ? (
                <span className="text-[#6E6E73] dark:text-[#9CA3AF] truncate">Overview</span>
              ) : activeTab === 'routh-stability' ? (
                <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  Routh Array Stability
                </span>
              ) : (
                <>
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF] truncate">Time-Domain LTI</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#AAAAAA] dark:text-[#52525B] shrink-0" />
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    {activeTab === 'standard-signals' ? 'Standard Signals' : 'System Response'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right Controls: Speed Multiplier + Pause/Run + Reset + Theme Toggle + Params Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {(activeTab === 'standard-signals' || activeTab === 'time-domain' || activeTab === 'overview') && (
              <>
                <div className="hidden sm:flex items-center bg-white dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl p-0.5 font-mono text-[11px]">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setSimSpeed(spd)}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer tabular-nums ${
                        simSpeed === spd
                          ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                          : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setIsRunning(!isRunning)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Run</span>
                    </>
                  )}
                </button>
              </>
            )}

            {activeTab === 'routh-stability' && routhScrolled && routhStatus?.valid && (
              <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                <span className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border border-[#E5E5EA] dark:border-[#26262C] text-[11px]">
                  Sign changes: {routhStatus.signChanges}
                </span>
                <span
                  className={`font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap ${
                    routhStatus.stabilityStatus === 'Stable'
                      ? 'bg-[#007AFF]/10 text-[#007AFF]'
                      : routhStatus.stabilityStatus === 'Marginally Stable'
                      ? 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border border-[#D2D2D7] dark:border-[#3F3F46]'
                      : 'bg-[#EB302A] text-white'
                  }`}
                >
                  {routhStatus.stabilityStatus === 'Stable' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>{routhStatus.stabilityStatus}</span>
                </span>
              </div>
            )}

            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {(activeTab === 'standard-signals' ||
              activeTab === 'time-domain' ||
              activeTab === 'routh-stability') && (
              <button
                onClick={() => setParamsSidebarCollapsed(!paramsSidebarCollapsed)}
                title={paramsSidebarCollapsed ? 'Show parameters' : 'Hide parameters'}
                aria-label={paramsSidebarCollapsed ? 'Show parameters' : 'Hide parameters'}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
              >
                {paramsSidebarCollapsed ? (
                  <PanelRightOpen className="w-4 h-4 text-[#007AFF]" />
                ) : (
                  <PanelRightClose className="w-4 h-4 text-[#6E6E73] dark:text-[#9CA3AF]" />
                )}
                <span className="hidden md:inline">Params</span>
              </button>
            )}
          </div>
        </header>

        {/* =========================================
            VIEW: ROUTH ARRAY STABILITY TEST
           ========================================= */}
        {activeTab === 'routh-stability' && (
          <RouthLabView
            initialSubTab={initialSubTab}
            resetSignal={routhResetCount}
            paramsSidebarCollapsed={paramsSidebarCollapsed}
            onToggleParamsSidebar={() => setParamsSidebarCollapsed(!paramsSidebarCollapsed)}
            onStatusChange={setRouthStatus}
          />
        )}

        {/* =========================================
            VIEW 1: DASHBOARD OVERVIEW (Introductory Studio View)
           ========================================= */}
        {activeTab === 'overview' && (
          <div className="flex-1 flex flex-col justify-center">
            <section className="max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column */}
              <div className="lg:col-span-6 flex flex-col items-start">
                <span className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#86868B] dark:text-[#9CA3AF] mb-3">
                  CONTROLSIM · TIME-DOMAIN LABORATORY
                </span>

                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] leading-none mb-2">
                  ControlSim
                </h1>

                <h2 className="text-3xl sm:text-[38px] font-bold tracking-tight text-[#007AFF] leading-[1.12] mb-6">
                  Time-Domain LTI &amp;
                  <br />
                  <Latex math="s" />-Plane Response Studio.
                </h2>

                <p className="text-sm sm:text-[15px] font-mono text-[#1D1D1F] dark:text-[#D4D4D8] leading-relaxed max-w-md mb-8">
                  Analyze 1st-, 2nd-, and 3rd-order linear time-invariant systems across impulse{' '}
                  <Latex math="\delta(t)" />, step <Latex math="u(t)" />, ramp{' '}
                  <Latex math="t\,u(t)" />, and parabolic{' '}
                  <Latex math="\tfrac{1}{2}t^2 u(t)" /> excitations.
                </p>

                <div className="flex flex-wrap items-center gap-5">
                  <button
                    onClick={() => setActiveTab('time-domain')}
                    className="flex items-center gap-2 px-7 py-3.5 bg-[#1D1D1F] hover:bg-[#000000] dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#111318] text-xs font-bold tracking-widest uppercase rounded-sm transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap"
                  >
                    <span>Enter the laboratory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setActiveTab('standard-signals')}
                    className="text-xs sm:text-sm font-mono text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Explore standard signals</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Column: Black Tilted Live Signal Card */}
              <div className="lg:col-span-6 flex justify-center lg:justify-end">
                <div className="w-full max-w-[490px] bg-[#1D1D1F] dark:bg-[#14151A] text-white rounded-[26px] p-5 sm:p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.28)] border border-[#1D1D1F] dark:border-[#2A2C34] rotate-[1.6deg] hover:rotate-0 transition-transform duration-500">
                  <div className="flex items-center justify-between text-[10px] font-mono tracking-[0.14em] uppercase mb-3">
                    <span className="text-[#007AFF] font-semibold">TRANSIENT STUDY · LIVE</span>
                    <span className="text-white/55">
                      {ltiParams.order === 1
                        ? '1ST-ORDER'
                        : ltiParams.order === 2
                        ? '2ND-ORDER'
                        : '3RD-ORDER'}{' '}
                      + S-PLANE
                    </span>
                  </div>

                  <div className="mb-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white leading-none">
                        {ltiParams.order === 1
                          ? Math.abs(resolvedCoeffs.realPole).toFixed(2)
                          : resolvedCoeffs.effectiveWn.toFixed(2)}
                      </span>
                      <span className="text-xs font-mono text-white/55">rad/s</span>
                    </div>
                    <div className="text-[11px] font-mono text-white/65 mt-1 tabular-nums">
                      {ltiParams.order === 1 ? (
                        <Latex math={`s = ${resolvedCoeffs.realPole.toFixed(2)},\\; K = ${resolvedCoeffs.gain.toFixed(1)}`} />
                      ) : (
                        <Latex math={`\\zeta = ${resolvedCoeffs.effectiveZeta.toFixed(2)},\\; K = ${resolvedCoeffs.gain.toFixed(1)}`} />
                      )}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#0F1115] rounded-2xl border border-white/15 dark:border-[#26262C] p-3 mb-4 transition-colors">
                    <svg
                      viewBox={`0 0 ${previewChart.W} ${previewChart.H}`}
                      className="w-full h-auto block select-none"
                    >
                      {[0.25, 0.5, 0.75].map((frac, idx) => {
                        const gy = previewChart.padT + frac * previewChart.plotH;
                        return (
                          <line
                            key={idx}
                            x1={previewChart.padL}
                            y1={gy}
                            x2={previewChart.W - previewChart.padR}
                            y2={gy}
                            className="stroke-[#E2E8F0] dark:stroke-[#1E222D]"
                            strokeWidth="1"
                          />
                        );
                      })}
                      {[0.25, 0.5, 0.75].map((frac, idx) => {
                        const gx = previewChart.padL + frac * previewChart.plotW;
                        return (
                          <line
                            key={idx}
                            x1={gx}
                            y1={previewChart.padT}
                            x2={gx}
                            y2={previewChart.H - previewChart.padB}
                            className="stroke-[#E2E8F0] dark:stroke-[#1E222D]"
                            strokeWidth="1"
                          />
                        );
                      })}
                      <rect
                        x={previewChart.padL}
                        y={previewChart.padT}
                        width={previewChart.plotW}
                        height={previewChart.plotH}
                        fill="none"
                        className="stroke-[#94A3B8] dark:stroke-[#475569]"
                        strokeWidth="1"
                      />
                      {ltiParams.inputType === 'step' && (
                        <line
                          x1={previewChart.padL}
                          y1={previewChart.targetY}
                          x2={previewChart.W - previewChart.padR}
                          y2={previewChart.targetY}
                          className="stroke-[#6E6E73] dark:stroke-[#9CA3AF]"
                          strokeWidth="1.2"
                          strokeDasharray="3 3"
                          opacity="0.7"
                        />
                      )}
                      <path
                        d={previewChart.fullPath}
                        fill="none"
                        className="stroke-[#1D1D1F] dark:stroke-white"
                        strokeWidth="1.2"
                        opacity="0.16"
                      />
                      {previewChart.activePath && (
                        <path
                          d={previewChart.activePath}
                          fill="none"
                          stroke="#007AFF"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      <circle cx={previewChart.cursorX} cy={previewChart.cursorY} r="4" fill="#007AFF" />
                      <circle
                        cx={previewChart.cursorX}
                        cy={previewChart.cursorY}
                        r="7"
                        fill="#007AFF"
                        opacity="0.2"
                      />
                      <text
                        x={previewChart.padL - 6}
                        y={previewChart.padT + 8}
                        textAnchor="end"
                        className="fill-[#86868B] text-[9px] font-mono"
                      >
                        {previewChart.maxY.toFixed(1)}
                      </text>
                      <text
                        x={previewChart.padL - 6}
                        y={previewChart.zeroY + 3}
                        textAnchor="end"
                        className="fill-[#86868B] text-[9px] font-mono"
                      >
                        0
                      </text>
                      <text
                        x={previewChart.padL}
                        y={previewChart.H - 9}
                        textAnchor="start"
                        className="fill-[#86868B] text-[9px] font-mono"
                      >
                        0 s
                      </text>
                      <text
                        x={previewChart.padL + previewChart.plotW * 0.5}
                        y={previewChart.H - 9}
                        textAnchor="middle"
                        className="fill-[#86868B] text-[9px] font-mono"
                      >
                        Time / s
                      </text>
                      <text
                        x={previewChart.W - previewChart.padR}
                        y={previewChart.H - 9}
                        textAnchor="end"
                        className="fill-[#86868B] text-[9px] font-mono"
                      >
                        {durationSec.toFixed(1)} s
                      </text>
                    </svg>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-white truncate">
                      <Latex math={latexFormulas.tfLatex} />
                    </div>
                    <button
                      onClick={() => setActiveTab('time-domain')}
                      className="text-xs font-mono text-[#007AFF] hover:underline transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Open LTI Studio
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* =========================================
            SUB-LINK 1: STANDARD SIGNALS LAB (Lecture-5 Slides 5-9)
           ========================================= */}
        {activeTab === 'standard-signals' && (
          <div className="flex-1 flex flex-col lg:flex-row bg-[#E8F0FA] dark:bg-[#0B0B0E] min-w-0 transition-colors">
            {/* CENTER VISUALIZATION WORKSPACE */}
            <div className="flex-1 min-w-0 p-5 lg:p-6 flex flex-col gap-4 bg-[#E8F0FA] dark:bg-[#0B0B0E]">
              {/* Top Signal Header & Live Probe Bar */}
              <div className="w-full bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-wrap items-center justify-between gap-3 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {stdSignalLatex.title}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF] text-[11px] font-mono font-medium">
                    {stdSignalParams.amplitude === 1 ? 'Unit Signal (A = 1)' : `Scaled (A = ${stdSignalParams.amplitude.toFixed(1)})`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono tabular-nums">
                  <span>
                    <Latex math="t=" className="text-[#86868B] dark:text-[#9CA3AF]" />
                    <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{stdSignalProbe.t.toFixed(2)}s</strong>
                  </span>
                  <span>
                    <Latex math="x(t)=" className="text-[#007AFF]" />
                    <strong className="text-[#007AFF]">{stdSignalProbe.val.toFixed(2)}</strong>
                  </span>
                  <span>
                    <Latex math="\dot{x}(t)=" className="text-[#6E6E73] dark:text-[#9CA3AF]" />
                    <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{stdSignalProbe.deriv.toFixed(2)}</strong>
                  </span>
                  <span>
                    <Latex math="\int x=" className="text-[#1D1D1F] dark:text-[#F5F5F7]" />
                    <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{stdSignalProbe.integ.toFixed(2)}</strong>
                  </span>
                </div>
              </div>

              {/* Synchronized Signal Waveform + Real-World Physical Simulation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <StandardSignalsCanvas
                  params={stdSignalParams}
                  cursorTime={ltiCursorTime % stdSignalParams.durationSec}
                  onExpand={() => setExpandedCard('signal-chart')}
                />
                <StandardSignalRealLifeCanvas
                  params={stdSignalParams}
                  cursorTime={ltiCursorTime % stdSignalParams.durationSec}
                  onExpand={() => setExpandedCard('object-sim')}
                />
              </div>

              {/* LaTeX Piecewise Definition, Laplace Transform & Calculus Relationships */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-7 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col gap-3 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Time-Domain &amp; Laplace Definition
                    </span>
                    <span className="text-[11px] font-mono text-[#007AFF]">LaTeX</span>
                  </div>

                  <div className="p-3 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                    <Latex math={stdSignalLatex.piecewise} className="text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7]" />
                  </div>

                  <div className="p-3 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                    <Latex math={stdSignalLatex.laplace} className="text-xs sm:text-sm text-[#007AFF]" />
                  </div>
                </div>

                <div className="xl:col-span-5 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col justify-between gap-3 transition-colors">
                  <div className="flex flex-col gap-2.5">
                    <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Derivative &amp; Integral Relation
                    </span>
                    <div className="p-2.5 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                      <Latex math={stdSignalLatex.deriv} className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7]" />
                    </div>
                    <div className="p-2.5 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                      <Latex math={stdSignalLatex.integ} className="text-xs text-[#1D1D1F] dark:text-[#F5F5F7]" />
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (stdSignalParams.signalType !== 'sinusoid') {
                        setLtiParams((p) => ({
                          ...p,
                          inputType: stdSignalParams.signalType as LtiInputSignal,
                          inputAmplitude: stdSignalParams.amplitude,
                        }));
                      }
                      setActiveTab('time-domain');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Apply to System Response</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT-SIDE SCROLLABLE & COLLAPSIBLE PARAMETER SIDEBAR (Standard Signals) */}
            {paramsSidebarCollapsed ? (
              <aside className="w-full lg:w-[54px] shrink-0 bg-[#F5F5F7]/70 dark:bg-[#121216] border-t lg:border-t-0 lg:border-l border-[#E5E5EA] dark:border-[#242429] lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 px-1.5 py-2.5 flex lg:flex-col items-center justify-between lg:justify-start gap-4 transition-colors">
                <div className="relative inline-flex items-center justify-center group">
                  {/* Soft ambient outer multi-color glow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[4px] rounded-[18px] overflow-hidden opacity-80 blur-[6px]"
                  >
                    <span className="absolute -inset-[65%] prism-revolve-ring" />
                  </span>
                  {/* Crisp 4px revolving multi-color prismatic border maintaining rounded-xl button shape */}
                  <span className="relative inline-flex p-[4px] rounded-[16px] overflow-hidden shadow-[0_0_12px_rgba(0,122,255,0.22)]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[65%] prism-revolve-ring"
                    />
                    <button
                      onClick={() => setParamsSidebarCollapsed(false)}
                      title="Expand signal parameters"
                      aria-label="Expand signal parameters"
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
                    onClick={() => setParamsSidebarCollapsed(true)}
                    title="Collapse parameters sidebar"
                    aria-label="Collapse parameters sidebar"
                    className="p-1.5 text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white dark:hover:bg-[#18181D] rounded-lg border border-transparent hover:border-[#E5E5EA] dark:hover:border-[#26262C] transition-all cursor-pointer shrink-0"
                  >
                    <PanelRightClose className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    Signal Parameters
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#007AFF] capitalize shrink-0">
                  {stdSignalParams.signalType}
                </span>
              </div>

              {/* Signal Selection */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Standard Test Signal
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'impulse', label: 'Impulse', latex: '\\delta(t)' },
                      { id: 'step', label: 'Step', latex: 'U(t)' },
                      { id: 'ramp', label: 'Ramp', latex: 'At\\,u(t)' },
                      { id: 'parabolic', label: 'Parabolic', latex: '\\tfrac{1}{2}At^2 u(t)' },
                      { id: 'sinusoid', label: 'Sinusoidal', latex: 'A\\sin(\\omega t)' },
                    ] as { id: StandardSignalType; label: string; latex: string }[]
                  ).map((sig) => (
                    <button
                      key={sig.id}
                      onClick={() => {
                        setStdSignalParams((p) => ({ ...p, signalType: sig.id }));
                        setLtiCursorTime(0);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                        stdSignalParams.signalType === sig.id
                          ? 'bg-[#1D1D1F] dark:bg-[#007AFF] text-white border-[#1D1D1F] dark:border-[#007AFF]'
                          : 'bg-white dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#D2D2D7] dark:hover:border-[#3F3F46]'
                      }`}
                    >
                      <span className="text-xs font-semibold">{sig.label}</span>
                      <span
                        className={`text-[11px] ${
                          stdSignalParams.signalType === sig.id ? 'text-white/85' : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                        }`}
                      >
                        <Latex math={sig.latex} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amplitude / Slope A */}
              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="std-amp" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Latex math="\text{Amplitude / Slope } A" />
                  </label>
                  <input
                    id="std-amp"
                    type="number"
                    step="0.5"
                    value={stdSignalParams.amplitude}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val)) {
                        setStdSignalParams((p) => ({ ...p, amplitude: val }));
                      }
                    }}
                    className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                  />
                </div>
                <input
                  type="range"
                  min="-5"
                  max="5"
                  step="0.5"
                  value={Math.max(-5, Math.min(5, stdSignalParams.amplitude))}
                  onChange={(e) =>
                    setStdSignalParams((p) => ({ ...p, amplitude: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                />
              </div>

              {/* Application Time t0 */}
              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="std-delay" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Latex math="\text{Shift Time } t_0\ (\text{s})" />
                  </label>
                  <input
                    id="std-delay"
                    type="number"
                    step="0.5"
                    min="0"
                    value={stdSignalParams.delaySec}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val)) {
                        setStdSignalParams((p) => ({ ...p, delaySec: Math.max(0, val) }));
                      }
                    }}
                    className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="4"
                  step="0.5"
                  value={Math.max(0, Math.min(4, stdSignalParams.delaySec))}
                  onChange={(e) =>
                    setStdSignalParams((p) => ({ ...p, delaySec: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                />
              </div>

              {/* Frequency ω for Sinusoidal */}
              {stdSignalParams.signalType === 'sinusoid' && (
                <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor="std-omega" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                      <Latex math="\text{Frequency } \omega\ (\text{rad/s})" />
                    </label>
                    <input
                      id="std-omega"
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={stdSignalParams.omega}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (Number.isFinite(val)) {
                          setStdSignalParams((p) => ({ ...p, omega: Math.max(0.2, val) }));
                        }
                      }}
                      className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                    />
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="10"
                    step="0.5"
                    value={Math.max(0.5, Math.min(10, stdSignalParams.omega))}
                    onChange={(e) =>
                      setStdSignalParams((p) => ({ ...p, omega: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                  />
                </div>
              )}

              {/* Time Window & Overlays */}
              <div className="flex flex-col gap-2 pt-2 border-t border-[#E5E5EA] dark:border-[#242429]">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Window &amp; Overlays
                </span>
                <div className="grid grid-cols-4 gap-1 bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  {DURATION_OPTIONS.map((dur) => (
                    <button
                      key={dur}
                      onClick={() => {
                        setStdSignalParams((p) => ({ ...p, durationSec: dur }));
                        setLtiCursorTime(0);
                      }}
                      className={`py-1 rounded-lg transition-colors cursor-pointer ${
                        stdSignalParams.durationSec === dur
                          ? 'bg-[#007AFF] text-white font-semibold'
                          : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {dur}s
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Unit Signal (<Latex math="A = 1" />)
                  </span>
                  <input
                    type="checkbox"
                    checked={stdSignalParams.showUnitReference}
                    onChange={(e) =>
                      setStdSignalParams((p) => ({ ...p, showUnitReference: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Derivative (<Latex math="\frac{d}{dt}x(t)" />)
                  </span>
                  <input
                    type="checkbox"
                    checked={stdSignalParams.showDerivative}
                    onChange={(e) =>
                      setStdSignalParams((p) => ({ ...p, showDerivative: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Integral (<Latex math="\int x(t)\,dt" />)
                  </span>
                  <input
                    type="checkbox"
                    checked={stdSignalParams.showIntegral}
                    onChange={(e) =>
                      setStdSignalParams((p) => ({ ...p, showIntegral: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">Coordinate Markers</span>
                  <input
                    type="checkbox"
                    checked={stdSignalParams.showSampleMarkers}
                    onChange={(e) =>
                      setStdSignalParams((p) => ({ ...p, showSampleMarkers: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>
              </div>
            </aside>
            )}
          </div>
        )}

        {/* =========================================
            SUB-LINK 2: SYSTEM RESPONSE (1st/2nd/3rd-Order LTI + Scrollable Right Parameter Sidebar)
           ========================================= */}
        {activeTab === 'time-domain' && (
          <div className="flex-1 flex flex-col lg:flex-row bg-[#E8F0FA] dark:bg-[#0B0B0E] min-w-0 transition-colors">
            {/* CENTER VISUALIZATION WORKSPACE */}
            <div className="flex-1 min-w-0 p-5 lg:p-6 flex flex-col gap-4 bg-[#E8F0FA] dark:bg-[#0B0B0E]">
              {/* 1. Interactive Block Diagram & Live Probe Strip */}
              <LtiBlockDiagram
                params={ltiParams}
                metrics={ltiResponseData.metrics}
                probePoint={probePoint}
              />

              {/* 2. Time-Domain Response Plot + Physical Simulation Side-by-Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LtiTimeDomainCanvas
                  params={ltiParams}
                  cursorTime={ltiCursorTime}
                  responseData={ltiResponseData}
                  durationSec={durationSec}
                  showReference={showReference}
                  showMilestones={showMilestones}
                  showEnvelope={showEnvelope}
                  settlingTolerance={settlingTolerance}
                  onExpand={() => setExpandedCard('lti-chart')}
                />
                <LtiRealLifeCanvas
                  params={ltiParams}
                  cursorTime={ltiCursorTime}
                  responseData={ltiResponseData}
                  durationSec={durationSec}
                  showMilestones={showMilestones}
                  settlingTolerance={settlingTolerance}
                  onExpand={() => setExpandedCard('lti-sim')}
                />
              </div>

              {/* 3. Interactive Draggable s-Plane Pole Map (Below Response & Animation) */}
              <LtiSPlaneCanvas
                params={ltiParams}
                metrics={ltiResponseData.metrics}
                onChangeParams={setLtiParams}
                onExpand={() => setExpandedCard('lti-splane')}
              />

              {/* 3. LaTeX Equations & Response Characteristics Grid (No Excess Notes) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* System Equations & Analytical Time Solution (LaTeX) */}
                <div className="xl:col-span-7 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col gap-3 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Transfer Function &amp; Time Solution
                    </span>
                    <span className="text-[11px] font-mono text-[#007AFF]">LaTeX</span>
                  </div>

                  <div className="p-3 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                    <Latex math={latexFormulas.tfLatex} className="text-xs sm:text-sm text-[#1D1D1F] dark:text-[#F5F5F7]" />
                  </div>

                  <div className="p-3 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] overflow-x-auto">
                    <Latex math={latexFormulas.timeLatex} className="text-xs sm:text-sm text-[#007AFF]" />
                  </div>

                  {/* Analytical Timing Specs (Lecture-5 Slides 29-32) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="t_d\ (50\%)" />
                      </div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                        {ltiResponseData.metrics.delayTime !== null
                          ? `${ltiResponseData.metrics.delayTime.toFixed(2)} s`
                          : '—'}
                      </div>
                    </div>

                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="t_r = \frac{\pi-\theta}{\omega_d}" />
                      </div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                        {ltiResponseData.metrics.riseTime !== null
                          ? `${ltiResponseData.metrics.riseTime.toFixed(2)} s`
                          : '—'}
                      </div>
                    </div>

                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="t_p = \frac{\pi}{\omega_d}" />
                      </div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                        {ltiResponseData.metrics.peakTime !== null
                          ? `${ltiResponseData.metrics.peakTime.toFixed(2)} s`
                          : '—'}
                      </div>
                    </div>

                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="\%M_p" />
                      </div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                        {ltiResponseData.metrics.overshootPercent.toFixed(1)}%
                      </div>
                    </div>

                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex
                          math={
                            settlingTolerance === 0.02
                              ? 't_s = \\frac{4}{\\zeta\\omega_n}'
                              : 't_s = \\frac{3}{\\zeta\\omega_n}'
                          }
                        />
                      </div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                        {ltiResponseData.metrics.settlingTime !== null
                          ? `${ltiResponseData.metrics.settlingTime.toFixed(2)} s`
                          : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* s-Plane Pole Values & Key Metrics Card */}
                <div className="xl:col-span-5 bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-4 flex flex-col gap-3 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      <Latex math="s" />-Plane Poles &amp; Steady-State Error
                    </span>
                    <span className="text-[11px] font-mono text-[#86868B] dark:text-[#9CA3AF]">
                      {ltiResponseData.metrics.poles.length}{' '}
                      {ltiResponseData.metrics.poles.length === 1 ? 'pole' : 'poles'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {ltiResponseData.metrics.poles.map((pole, idx) => {
                      const plane =
                        pole.real < -1e-4 ? 'LHP' : Math.abs(pole.real) <= 1e-4 ? 'jω' : 'RHP';
                      const poleTex =
                        Math.abs(pole.imag) > 1e-3
                          ? `s_${idx + 1} = ${pole.real.toFixed(2)} ${pole.imag >= 0 ? '+' : '-'} j${Math.abs(pole.imag).toFixed(2)}`
                          : `s_${idx + 1} = ${pole.real.toFixed(2)}`;
                      return (
                        <div
                          key={idx}
                          className="px-3 py-2 bg-[#F5F5F7]/70 dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex items-center justify-between gap-2 text-xs"
                        >
                          <Latex math={poleTex} className="text-[#1D1D1F] dark:text-[#F5F5F7]" />
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="text-[#6E6E73] dark:text-[#9CA3AF] tabular-nums">
                              <Latex math={`|\\sigma|=${Math.abs(pole.real).toFixed(2)}`} />
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                plane === 'LHP'
                                  ? 'bg-[#007AFF]/10 dark:bg-[#007AFF]/15 text-[#007AFF]'
                                  : plane === 'jω'
                                  ? 'bg-[#1D1D1F]/8 dark:bg-white/10 text-[#1D1D1F] dark:text-[#F5F5F7]'
                                  : 'bg-[#1D1D1F] dark:bg-rose-500/20 text-white dark:text-rose-300'
                              }`}
                            >
                              {plane}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Geometry & Error Summary Row */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="\omega_d,\ \theta = \cos^{-1}\zeta" />
                      </div>
                      <div className="text-xs font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                        {ltiResponseData.metrics.dampedFreqWd > 0.05
                          ? `${ltiResponseData.metrics.dampedFreqWd.toFixed(2)} rad/s · ${ltiResponseData.metrics.dampingAngleDeg?.toFixed(1) ?? '—'}°`
                          : 'Real poles (θ = 0°)'}
                      </div>
                    </div>

                    <div className="p-2.5 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        <Latex math="e_{ss} = |r(T) - c(T)|" />
                      </div>
                      <div className="text-xs font-mono font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                        {ltiResponseData.metrics.steadyStateError !== null
                          ? ltiResponseData.metrics.steadyStateError.toFixed(3)
                          : 'Unstable'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* =========================================
                RIGHT-SIDE SCROLLABLE & COLLAPSIBLE PARAMETER SIDEBAR
               ========================================= */}
            {paramsSidebarCollapsed ? (
              <aside className="w-full lg:w-[54px] shrink-0 bg-[#F5F5F7]/70 dark:bg-[#121216] border-t lg:border-t-0 lg:border-l border-[#E5E5EA] dark:border-[#242429] lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 px-1.5 py-2.5 flex lg:flex-col items-center justify-between lg:justify-start gap-4 transition-colors">
                <div className="relative inline-flex items-center justify-center group">
                  {/* Soft ambient outer multi-color glow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[4px] rounded-[18px] overflow-hidden opacity-80 blur-[6px]"
                  >
                    <span className="absolute -inset-[65%] prism-revolve-ring" />
                  </span>
                  {/* Crisp 4px revolving multi-color prismatic border maintaining rounded-xl button shape */}
                  <span className="relative inline-flex p-[4px] rounded-[16px] overflow-hidden shadow-[0_0_12px_rgba(0,122,255,0.22)]">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[65%] prism-revolve-ring"
                    />
                    <button
                      onClick={() => setParamsSidebarCollapsed(false)}
                      title="Expand simulation parameters"
                      aria-label="Expand simulation parameters"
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
                    onClick={() => setParamsSidebarCollapsed(true)}
                    title="Collapse parameters sidebar"
                    aria-label="Collapse parameters sidebar"
                    className="p-1.5 text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-white dark:hover:bg-[#18181D] rounded-lg border border-transparent hover:border-[#E5E5EA] dark:hover:border-[#26262C] transition-all cursor-pointer shrink-0"
                  >
                    <PanelRightClose className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    Simulation Parameters
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#007AFF] shrink-0">
                  {ltiParams.order === 1 ? '1st' : ltiParams.order === 2 ? '2nd' : '3rd'}-Order
                </span>
              </div>

              {/* 1. System Order */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">System Order</span>
                <div className="grid grid-cols-3 gap-1 bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs font-mono">
                  {([1, 2, 3] as const).map((ord) => (
                    <button
                      key={ord}
                      onClick={() => setLtiParams((p) => ({ ...p, order: ord }))}
                      className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                        ltiParams.order === ord
                          ? 'bg-[#007AFF] text-white font-semibold'
                          : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {ord === 1 ? '1st' : ord === 2 ? '2nd' : '3rd'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Standard Test Signal */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Standard Test Input
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {INPUT_SIGNALS.map((sig) => (
                    <button
                      key={sig.id}
                      onClick={() => {
                        setLtiParams((p) => ({ ...p, inputType: sig.id }));
                        setLtiCursorTime(0);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                        ltiParams.inputType === sig.id
                          ? 'bg-[#1D1D1F] dark:bg-[#007AFF] text-white border-[#1D1D1F] dark:border-[#007AFF]'
                          : 'bg-white dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#D2D2D7] dark:hover:border-[#3F3F46]'
                      }`}
                    >
                      <span className="text-xs font-semibold">{sig.label}</span>
                      <span
                        className={`text-[11px] ${
                          ltiParams.inputType === sig.id ? 'text-white/85' : 'text-[#6E6E73] dark:text-[#9CA3AF]'
                        }`}
                      >
                        <Latex math={sig.latex} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Amplitude / Slope A */}
              <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="lti-amp" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Latex math="\text{Amplitude / Slope } A" />
                  </label>
                  <input
                    id="lti-amp"
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={ltiParams.inputAmplitude ?? 1.0}
                    onChange={(e) => updateNumericParam('inputAmplitude', e.target.value)}
                    className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                  />
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="5.0"
                  step="0.5"
                  value={Math.max(0.5, Math.min(5.0, ltiParams.inputAmplitude ?? 1.0))}
                  onChange={(e) => updateNumericParam('inputAmplitude', e.target.value)}
                  className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                />
              </div>

              {/* 3. Entry Mode Toggle */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">Parameter Form</span>
                <div className="grid grid-cols-2 gap-1 bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  <button
                    onClick={() => handleSwitchParameterMode('standard')}
                    className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                      parameterMode === 'standard'
                        ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                        : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    <Latex math="K, T, \omega_n, \zeta" />
                  </button>
                  <button
                    onClick={() => handleSwitchParameterMode('poles')}
                    className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                      parameterMode === 'poles'
                        ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                        : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    <Latex math="p, a_1, a_0" />
                  </button>
                </div>
              </div>

              {/* 4. Model Numeric Inputs & Sliders */}
              <div className="flex flex-col gap-2.5">
                {/* Gain K */}
                <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor="lti-gain" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                      <Latex math="\text{DC Gain } K" />
                    </label>
                    <input
                      id="lti-gain"
                      type="number"
                      step="0.5"
                      value={ltiParams.gain}
                      onChange={(e) => updateNumericParam('gain', e.target.value)}
                      className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                    />
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="10.0"
                    step="0.5"
                    value={Math.max(0.5, Math.min(10.0, ltiParams.gain))}
                    onChange={(e) => updateNumericParam('gain', e.target.value)}
                    className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                  />
                </div>

                {parameterMode === 'standard' ? (
                  <>
                    {(ltiParams.order === 1 || ltiParams.order === 3) && (
                      <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label htmlFor="lti-tau" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                            <Latex math="\text{Time Const } T\ (\tau)" />
                          </label>
                          <input
                            id="lti-tau"
                            type="number"
                            step="0.1"
                            value={ltiParams.tau}
                            onChange={(e) => updateNumericParam('tau', e.target.value)}
                            className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                          />
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="7.0"
                          step="0.1"
                          value={Math.max(0.1, Math.min(7.0, Math.abs(ltiParams.tau)))}
                          onChange={(e) => updateNumericParam('tau', e.target.value)}
                          className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                        />
                      </div>
                    )}

                    {ltiParams.order >= 2 && (
                      <>
                        <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <label htmlFor="lti-wn" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                              <Latex math="\text{Nat. Freq } \omega_n" />
                            </label>
                            <input
                              id="lti-wn"
                              type="number"
                              step="0.2"
                              min="0.1"
                              value={ltiParams.wn}
                              onChange={(e) => updateNumericParam('wn', e.target.value)}
                              className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                            />
                          </div>
                          <input
                            type="range"
                            min="0.5"
                            max="10.0"
                            step="0.1"
                            value={Math.max(0.5, Math.min(10.0, ltiParams.wn))}
                            onChange={(e) => updateNumericParam('wn', e.target.value)}
                            className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                          />
                        </div>

                        <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <label htmlFor="lti-zeta" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                              <Latex math="\text{Damping } \zeta" />
                            </label>
                            <input
                              id="lti-zeta"
                              type="number"
                              step="0.05"
                              value={ltiParams.zeta}
                              onChange={(e) => updateNumericParam('zeta', e.target.value)}
                              className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                            />
                          </div>
                          <input
                            type="range"
                            min="-0.5"
                            max="2.0"
                            step="0.05"
                            value={Math.max(-0.5, Math.min(2.0, ltiParams.zeta))}
                            onChange={(e) => updateNumericParam('zeta', e.target.value)}
                            className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                          />
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {(ltiParams.order === 1 || ltiParams.order === 3) && (
                      <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label htmlFor="lti-p1" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                            <Latex math="\text{Real Pole } p" />
                          </label>
                          <input
                            id="lti-p1"
                            type="number"
                            step="0.1"
                            value={ltiParams.pole1 ?? -1.67}
                            onChange={(e) => updateNumericParam('pole1', e.target.value)}
                            className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                          />
                        </div>
                        <input
                          type="range"
                          min="-6.0"
                          max="1.5"
                          step="0.1"
                          value={Math.max(-6.0, Math.min(1.5, ltiParams.pole1 ?? -1.67))}
                          onChange={(e) => updateNumericParam('pole1', e.target.value)}
                          className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                        />
                      </div>
                    )}

                    {ltiParams.order >= 2 && (
                      <>
                        <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <label htmlFor="lti-a1" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                              <Latex math="a_1\ (s^2 + a_1 s + a_0)" />
                            </label>
                            <input
                              id="lti-a1"
                              type="number"
                              step="0.2"
                              value={ltiParams.polyA1 ?? 4.0}
                              onChange={(e) => updateNumericParam('polyA1', e.target.value)}
                              className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                            />
                          </div>
                          <input
                            type="range"
                            min="-2.0"
                            max="14.0"
                            step="0.2"
                            value={Math.max(-2.0, Math.min(14.0, ltiParams.polyA1 ?? 4.0))}
                            onChange={(e) => updateNumericParam('polyA1', e.target.value)}
                            className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                          />
                        </div>

                        <div className="p-3 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <label htmlFor="lti-a0" className="text-[#6E6E73] dark:text-[#9CA3AF]">
                              <Latex math="a_0\ (s^2 + a_1 s + a_0)" />
                            </label>
                            <input
                              id="lti-a0"
                              type="number"
                              step="0.5"
                              value={ltiParams.polyA0 ?? 16.0}
                              onChange={(e) => updateNumericParam('polyA0', e.target.value)}
                              className="w-18 px-2 py-1 text-right font-mono bg-[#F5F5F7] dark:bg-[#121216] border border-[#D2D2D7] dark:border-[#2E2E36] rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] font-bold tabular-nums focus:outline-none focus:border-[#007AFF]"
                            />
                          </div>
                          <input
                            type="range"
                            min="-4.0"
                            max="36.0"
                            step="0.5"
                            value={Math.max(-4.0, Math.min(36.0, ltiParams.polyA0 ?? 16.0))}
                            onChange={(e) => updateNumericParam('polyA0', e.target.value)}
                            className="w-full accent-[#007AFF] h-1.5 bg-[#E5E5EA] dark:bg-[#26262C] rounded cursor-pointer"
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>

              {/* 5. Plot Window & Visual Overlays */}
              <div className="flex flex-col gap-2 pt-2 border-t border-[#E5E5EA] dark:border-[#242429]">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Window &amp; Visual Overlays
                </span>

                <div className="grid grid-cols-4 gap-1 bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  {DURATION_OPTIONS.map((dur) => (
                    <button
                      key={dur}
                      onClick={() => {
                        setLtiParams((p) => ({ ...p, durationSec: dur }));
                        setLtiCursorTime(0);
                      }}
                      className={`py-1 rounded-lg transition-colors cursor-pointer ${
                        durationSec === dur
                          ? 'bg-[#007AFF] text-white font-semibold'
                          : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {dur}s
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1 bg-white dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono">
                  {([0.02, 0.05] as const).map((tol) => (
                    <button
                      key={tol}
                      onClick={() => setLtiParams((p) => ({ ...p, settlingTolerance: tol }))}
                      className={`py-1 rounded-lg transition-colors cursor-pointer ${
                        settlingTolerance === tol
                          ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                          : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      ±{tol * 100}% Band
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Reference <Latex math="r(t)" />
                  </span>
                  <input
                    type="checkbox"
                    checked={showReference}
                    onChange={(e) =>
                      setLtiParams((p) => ({ ...p, showReference: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Milestones (<Latex math="1T\text{–}5T,\ t_p,\ t_s" />)
                  </span>
                  <input
                    type="checkbox"
                    checked={showMilestones}
                    onChange={(e) =>
                      setLtiParams((p) => ({ ...p, showMilestones: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#18181D] rounded-xl border border-[#E5E5EA] dark:border-[#26262C] text-xs cursor-pointer">
                  <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">Decay Envelope</span>
                  <input
                    type="checkbox"
                    checked={showEnvelope}
                    onChange={(e) =>
                      setLtiParams((p) => ({ ...p, showEnvelope: e.target.checked }))
                    }
                    className="accent-[#007AFF] cursor-pointer"
                  />
                </label>
              </div>

              {/* 6. Quick Presets */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E5E5EA] dark:border-[#242429]">
                <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Quick Lecture-5 Presets
                </span>
                {EXPERIMENT_ROWS.map((row) => (
                  <button
                    key={row.id}
                    onClick={() => handleLoadPreset(row.preset, false)}
                    className="w-full text-left px-3 py-2 bg-white dark:bg-[#18181D] hover:bg-[#007AFF]/6 dark:hover:bg-[#007AFF]/15 border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF]/40 rounded-xl transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{row.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#AAAAAA] dark:text-[#71717A] shrink-0" />
                  </button>
                ))}
              </div>
            </aside>
            )}
          </div>
        )}
      </main>

      {/* =========================================
          FULL-PAGE EXPANDED STUDIO OVERLAY
         ========================================= */}
      {expandedCard && (
        <div
          className="fixed inset-0 z-50 bg-[#E8F0FA] dark:bg-[#0B0B0E] flex flex-col transition-colors"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded simulation workspace"
        >
          {/* Full-Page Top Bar */}
          <header className="bg-white dark:bg-[#121216] border-b border-[#E2E8F0] dark:border-[#242429] px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0 transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {expandedCard === 'lti-chart'
                  ? 'System Response · Time-Domain Plot c(t)'
                  : expandedCard === 'lti-sim'
                  ? 'System Response · Time Response & Physical Simulation'
                  : expandedCard === 'lti-splane'
                  ? 'System Response · Interactive s-Plane Pole Map'
                  : expandedCard === 'object-sim'
                  ? `${stdSignalLatex.title} · Signal & Real-World Simulation`
                  : `${stdSignalLatex.title} · Expanded Signal Chart`}
              </span>

              {expandedCard === 'signal-chart' || expandedCard === 'object-sim' ? (
                <div className="hidden md:flex items-center gap-3 px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono tabular-nums">
                  <span>
                    t=<strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{stdSignalProbe.t.toFixed(2)}s</strong>
                  </span>
                  <span>
                    x(t)=<strong className="text-[#007AFF]">{stdSignalProbe.val.toFixed(2)}</strong>
                  </span>
                </div>
              ) : (
                <div className="hidden md:flex items-center gap-3 px-3 py-1 rounded-xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[11px] font-mono tabular-nums">
                  <span>
                    t=<strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{probePoint.t.toFixed(2)}s</strong>
                  </span>
                  <span>
                    c(t)=<strong className="text-[#007AFF]">{probePoint.y.toFixed(3)}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center bg-white dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl p-0.5 font-mono text-[11px]">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setSimSpeed(spd)}
                    className={`px-2 py-1 rounded-lg transition-colors cursor-pointer tabular-nums ${
                      simSpeed === spd
                        ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] font-semibold'
                        : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <button
                onClick={() => setIsRunning(!isRunning)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
              >
                {isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span className="hidden sm:inline">Run</span>
                  </>
                )}
              </button>

              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 text-[#1D1D1F] dark:text-[#F5F5F7] bg-white dark:bg-[#18181D] hover:bg-[#F5F5F7] dark:hover:bg-[#222229] border border-[#E5E5EA] dark:border-[#26262C] rounded-xl transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setExpandedCard(null)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#111318] bg-[#1D1D1F] dark:bg-white hover:bg-[#007AFF] dark:hover:bg-[#007AFF] dark:hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Full View</span>
              </button>
            </div>
          </header>

          {/* Full-Page Visualization Body */}
          <div className="flex-1 min-h-0 p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto">
            {expandedCard === 'signal-chart' && (
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                <div className="flex-1 min-h-0">
                  <StandardSignalsCanvas
                    params={stdSignalParams}
                    cursorTime={ltiCursorTime % stdSignalParams.durationSec}
                    fullHeight
                  />
                </div>
              </div>
            )}

            {expandedCard === 'object-sim' && (
              <>
                <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-6 h-full min-h-[340px]">
                    <StandardSignalsCanvas
                      params={stdSignalParams}
                      cursorTime={ltiCursorTime % stdSignalParams.durationSec}
                      fullHeight
                    />
                  </div>
                  <div className="md:col-span-6 h-full min-h-[340px]">
                    <StandardSignalRealLifeCanvas
                      params={stdSignalParams}
                      cursorTime={ltiCursorTime % stdSignalParams.durationSec}
                      fullHeight
                    />
                  </div>
                </div>

                {/* Synchronized Quick Signal & Parameter Bar */}
                <div className="bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] px-4 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'impulse', label: 'Impulse δ(t)' },
                        { id: 'step', label: 'Step u(t)' },
                        { id: 'ramp', label: 'Ramp r(t)' },
                        { id: 'parabolic', label: 'Parabolic p(t)' },
                        { id: 'sinusoid', label: 'Sinusoid' },
                      ] as { id: StandardSignalType; label: string }[]
                    ).map((sig) => (
                      <button
                        key={sig.id}
                        onClick={() =>
                          setStdSignalParams((p) => ({ ...p, signalType: sig.id }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          stdSignalParams.signalType === sig.id
                            ? 'bg-[#007AFF] text-white border-[#007AFF]'
                            : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF]/50'
                        }`}
                      >
                        {sig.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-5 text-xs">
                    <label className="flex items-center gap-2">
                      <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">A</span>
                      <input
                        type="range"
                        min={0.5}
                        max={3.0}
                        step={0.1}
                        value={stdSignalParams.amplitude}
                        onChange={(e) =>
                          setStdSignalParams((p) => ({
                            ...p,
                            amplitude: parseFloat(e.target.value),
                          }))
                        }
                        className="w-24 accent-[#007AFF] cursor-pointer"
                      />
                      <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-8">
                        {stdSignalParams.amplitude.toFixed(1)}
                      </span>
                    </label>

                    <label className="flex items-center gap-2">
                      <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">t₀</span>
                      <input
                        type="range"
                        min={0}
                        max={2.5}
                        step={0.1}
                        value={stdSignalParams.delaySec}
                        onChange={(e) =>
                          setStdSignalParams((p) => ({
                            ...p,
                            delaySec: parseFloat(e.target.value),
                          }))
                        }
                        className="w-24 accent-[#007AFF] cursor-pointer"
                      />
                      <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-9">
                        {stdSignalParams.delaySec.toFixed(1)}s
                      </span>
                    </label>

                    {stdSignalParams.signalType === 'sinusoid' && (
                      <label className="flex items-center gap-2">
                        <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">ω</span>
                        <input
                          type="range"
                          min={1.0}
                          max={8.0}
                          step={0.2}
                          value={stdSignalParams.omega}
                          onChange={(e) =>
                            setStdSignalParams((p) => ({
                              ...p,
                              omega: parseFloat(e.target.value),
                            }))
                          }
                          className="w-24 accent-[#007AFF] cursor-pointer"
                        />
                        <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-10">
                          {stdSignalParams.omega.toFixed(1)}
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              </>
            )}

            {expandedCard === 'lti-chart' && (
              <div className="flex flex-col gap-4 pb-4">
                <div className="shrink-0">
                  <LtiBlockDiagram
                    params={ltiParams}
                    metrics={ltiResponseData.metrics}
                    probePoint={probePoint}
                  />
                </div>
                <div className="h-[430px] shrink-0">
                  <LtiTimeDomainCanvas
                    params={ltiParams}
                    cursorTime={ltiCursorTime}
                    responseData={ltiResponseData}
                    durationSec={durationSec}
                    showReference={showReference}
                    showMilestones={showMilestones}
                    showEnvelope={showEnvelope}
                    settlingTolerance={settlingTolerance}
                    fullHeight
                  />
                </div>
                <div className="shrink-0">
                  <LtiSPlaneCanvas
                    params={ltiParams}
                    metrics={ltiResponseData.metrics}
                    onChangeParams={setLtiParams}
                  />
                </div>
              </div>
            )}

            {expandedCard === 'lti-splane' && (
              <div className="flex-1 min-h-0 flex flex-col gap-4">
                <div className="shrink-0">
                  <LtiBlockDiagram
                    params={ltiParams}
                    metrics={ltiResponseData.metrics}
                    probePoint={probePoint}
                  />
                </div>
                <div className="flex-1 min-h-0">
                  <LtiSPlaneCanvas
                    params={ltiParams}
                    metrics={ltiResponseData.metrics}
                    onChangeParams={setLtiParams}
                    fullHeight
                  />
                </div>
              </div>
            )}

            {expandedCard === 'lti-sim' && (
              <div className="flex flex-col gap-4 pb-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 shrink-0">
                  <div className="md:col-span-6 h-[430px] sm:h-[460px]">
                    <LtiTimeDomainCanvas
                      params={ltiParams}
                      cursorTime={ltiCursorTime}
                      responseData={ltiResponseData}
                      durationSec={durationSec}
                      showReference={showReference}
                      showMilestones={showMilestones}
                      showEnvelope={showEnvelope}
                      settlingTolerance={settlingTolerance}
                      fullHeight
                    />
                  </div>
                  <div className="md:col-span-6 h-[430px] sm:h-[460px]">
                    <LtiRealLifeCanvas
                      params={ltiParams}
                      cursorTime={ltiCursorTime}
                      responseData={ltiResponseData}
                      durationSec={durationSec}
                      showMilestones={showMilestones}
                      settlingTolerance={settlingTolerance}
                      fullHeight
                    />
                  </div>
                </div>

                {/* Quick System Order, Input Signal & Damping/Time-Constant Bar */}
                <div className="bg-white dark:bg-[#121216] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] px-4 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-[#F5F5F7] dark:bg-[#18181D] p-1 rounded-xl border border-[#E5E5EA] dark:border-[#26262C]">
                      {([1, 2, 3] as const).map((ord) => (
                        <button
                          key={ord}
                          onClick={() =>
                            setLtiParams((p) => ({ ...p, order: ord }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            ltiParams.order === ord
                              ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318]'
                              : 'text-[#6E6E73] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white'
                          }`}
                        >
                          {ord === 1 ? '1st-Order' : ord === 2 ? '2nd-Order' : '3rd-Order'}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {INPUT_SIGNALS.map((sig) => (
                        <button
                          key={sig.id}
                          onClick={() =>
                            setLtiParams((p) => ({ ...p, inputType: sig.id }))
                          }
                          className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            ltiParams.inputType === sig.id
                              ? 'bg-[#007AFF] text-white border-[#007AFF]'
                              : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF]/50'
                          }`}
                        >
                          {sig.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 text-xs">
                    <label className="flex items-center gap-2">
                      <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">K</span>
                      <input
                        type="range"
                        min={0.5}
                        max={3.0}
                        step={0.1}
                        value={ltiParams.gain}
                        onChange={(e) =>
                          setLtiParams((p) => ({ ...p, gain: parseFloat(e.target.value) }))
                        }
                        className="w-20 accent-[#007AFF] cursor-pointer"
                      />
                      <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-7">
                        {ltiParams.gain.toFixed(1)}
                      </span>
                    </label>

                    {ltiParams.order === 1 ? (
                      <label className="flex items-center gap-2">
                        <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">T</span>
                        <input
                          type="range"
                          min={0.2}
                          max={3.0}
                          step={0.05}
                          value={ltiParams.tau}
                          onChange={(e) =>
                            setLtiParams((p) => ({ ...p, tau: parseFloat(e.target.value) }))
                          }
                          className="w-24 accent-[#007AFF] cursor-pointer"
                        />
                        <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-10">
                          {ltiParams.tau.toFixed(2)}s
                        </span>
                      </label>
                    ) : (
                      <>
                        <label className="flex items-center gap-2">
                          <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">ωₙ</span>
                          <input
                            type="range"
                            min={1.0}
                            max={10.0}
                            step={0.2}
                            value={ltiParams.wn}
                            onChange={(e) =>
                              setLtiParams((p) => ({
                                ...p,
                                parameterMode: 'standard',
                                wn: parseFloat(e.target.value),
                              }))
                            }
                            className="w-20 accent-[#007AFF] cursor-pointer"
                          />
                          <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-8">
                            {ltiParams.wn.toFixed(1)}
                          </span>
                        </label>

                        <label className="flex items-center gap-2">
                          <span className="text-[#6E6E73] dark:text-[#9CA3AF] font-medium">ζ</span>
                          <input
                            type="range"
                            min={0}
                            max={2.0}
                            step={0.05}
                            value={ltiParams.zeta}
                            onChange={(e) =>
                              setLtiParams((p) => ({
                                ...p,
                                parameterMode: 'standard',
                                zeta: parseFloat(e.target.value),
                              }))
                            }
                            className="w-24 accent-[#007AFF] cursor-pointer"
                          />
                          <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums w-9">
                            {ltiParams.zeta.toFixed(2)}
                          </span>
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {/* Interactive Draggable s-Plane Pole Map (Scroll down in Expanded View) */}
                <div className="shrink-0">
                  <LtiSPlaneCanvas
                    params={ltiParams}
                    metrics={ltiResponseData.metrics}
                    onChangeParams={setLtiParams}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
