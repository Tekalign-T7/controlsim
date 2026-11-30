import React, { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';

export interface ProjectCardData {
  id: string;
  number: string;
  title: string;
  description: string;
  buttonLabel: string;
  gradientTheme: string;
  visualType: 'lti' | 'drone' | 'resonator';
}

interface ProjectCardsSectionProps {
  onLaunchProject: (projectId: string) => void;
  onShareProject?: (project: ProjectCardData) => void;
}

export const PROJECTS: ProjectCardData[] = [
  {
    id: 'time-domain',
    number: '1',
    title: 'Time-Domain Response Simulator',
    description:
      'Lab Project 1: Interactive 1st-, 2nd-, and 3rd-order LTI simulator visualizing s-plane poles and transient responses.',
    buttonLabel: 'Launch simulation',
    gradientTheme: 'from-[#3b386e] via-[#1e1b38] to-[#0a0a0f]',
    visualType: 'lti',
  },
  {
    id: 'routh-stability',
    number: '2',
    title: 'Routh Array Stability Test',
    description:
      'Algebraic determination of system stability and root distribution without solving polynomial equations directly.',
    buttonLabel: 'Explore Concept',
    gradientTheme: 'from-[#1e3a5f] via-[#122035] to-[#0a0a0f]',
    visualType: 'lti',
  },
  {
    id: 'bode-plot',
    number: '3',
    title: 'Bode Plot Frequency Analysis',
    description:
      'Graphical representation of transfer function frequency response, depicting logarithmic magnitude and phase versus frequency to determine stability margins.',
    buttonLabel: 'Explore Concept',
    gradientTheme: 'from-[#2e294e] via-[#1b1830] to-[#0a0a0f]',
    visualType: 'lti',
  },
];

export const ProjectCardsSection: React.FC<ProjectCardsSectionProps> = ({
  onLaunchProject,
  onShareProject,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const sectionCenter = rect.top + rect.height * 0.5;
      const viewportCenter = vh * 0.5;
      const normalized = Math.max(-1, Math.min(1, (sectionCenter - viewportCenter) / (vh * 0.72)));
      setScrollOffset(normalized);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const isDesktop = typeof window !== 'undefined' ? window.innerWidth >= 768 : true;

  return (
    <section
      ref={sectionRef}
      id="projects"
      className="w-full pt-16 pb-24 px-6 lg:px-12 bg-white dark:bg-[#0B0B0E] overflow-x-clip transition-colors"
    >
      <div className="max-w-7xl mx-auto flex flex-col items-center gap-10">
        {/* Section Header with scroll-reveal */}
        <div
          className={`flex flex-col items-center text-center gap-2 max-w-xl mx-auto transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          <span className="text-xs font-semibold tracking-widest uppercase text-[#1D1D1F]/50 dark:text-[#A1A1AA] font-sans">
            CONTROL SYSTEM CONCEPTS &amp; SIMULATIONS
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#1D1D1F] dark:text-[#F5F5F7] font-normal tracking-tight">
            Curated Control System Concepts and Dynamic Simulations
          </h2>
          <p className="text-sm text-[#1D1D1F]/70 dark:text-[#A1A1AA] font-sans leading-relaxed">
            Select any system or concept below to explore its interactive simulation environment and tune feedback parameters.
          </p>
        </div>

        {/* 3-Card Project Grid (min-h-[440px]) with bold staggered staircase cascade & scroll depth parallax */}
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
          {PROJECTS.map((project, idx) => {
            const columnParallaxY = isDesktop ? Math.max(0, scrollOffset) * (idx * 58) : 0;
            const backdropParallaxY = scrollOffset * -24;

            return (
              <div
                key={project.id}
                style={{ transitionDelay: isVisible ? `${idx * 160}ms` : '0ms' }}
                className={`transition-[opacity,transform] duration-800 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isVisible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-20 scale-[0.93]'
                }`}
              >
                <div
                  style={{
                    transform: `translate3d(0, ${columnParallaxY.toFixed(1)}px, 0)`,
                  }}
                  className="will-change-transform"
                >
                  <div className="group relative w-full rounded-[34px] p-6 bg-[#0b0c10] border border-black/10 dark:border-white/15 shadow-2xl flex flex-col justify-between overflow-hidden min-h-[440px] transition-transform duration-300 hover:-translate-y-1.5">
                    {/* Uploaded Grainy Gradient Background Image with subtle vertical scroll parallax */}
                    <img
                      src="/assets/aistudio/934215516464648766_64c590a6.jpg"
                      alt=""
                      aria-hidden="true"
                      style={{
                        transform: `translate3d(0, ${backdropParallaxY.toFixed(1)}px, 0) scale(1.14)`,
                      }}
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none will-change-transform"
                    />

                  {/* Subtle Contrast Scrim so texture stays prominent while white text remains crisp */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15 pointer-events-none" />

                  {/* Top Bar inside Card: Number Badge (1) & Frosted Share Button */}
                  <div className="relative z-10 flex items-start justify-between w-full">
                    {/* Number Badge */}
                    <div className="w-12 h-12 rounded-[18px] bg-white text-[#1D1D1F] shadow-lg flex items-center justify-center font-bold text-xl select-none border border-white/40 font-mono transition-transform duration-300 group-hover:scale-105">
                      {project.number}
                    </div>

                    {/* Top Right Frosted Glass Share / Action Button */}
                    <button
                      onClick={() => {
                        if (project.id !== 'time-domain') return;
                        onShareProject ? onShareProject(project) : onLaunchProject(project.id);
                      }}
                      aria-label="Share or export project"
                      disabled={project.id !== 'time-domain'}
                      className={`w-11 h-11 rounded-[18px] backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-all shadow-md ${
                        project.id === 'time-domain'
                          ? 'bg-black/35 hover:bg-black/50 active:scale-95 cursor-pointer'
                          : 'bg-black/20 opacity-40 cursor-default select-none'
                      }`}
                    >
                      <Upload className="w-5 h-5 text-white stroke-[2.2]" />
                    </button>
                  </div>

                  {/* Lower Card Area: Title, Description, and Full-Width Pill Action Button */}
                  <div className="relative z-10 flex flex-col mt-12 mb-[20px]">
                    {/* Title (Editorial Serif font) */}
                    <h3 className="font-serif text-[28px] sm:text-[32px] text-white font-normal leading-[1.12] tracking-tight mb-2">
                      {project.title}
                    </h3>

                    {/* Subtitle / Description text */}
                    <p className="text-xs text-white/70 font-sans leading-relaxed mb-6 font-normal">
                      {project.description}
                    </p>

                    {/* Full-Width Pill Action Button */}
                    <button
                      onClick={() => {
                        if (project.id === 'time-domain') {
                          onLaunchProject(project.id);
                        }
                      }}
                      disabled={project.id !== 'time-domain'}
                      className={`w-full py-4 px-6 rounded-full font-semibold text-sm transition-all text-center shadow-lg font-sans ${
                        project.id === 'time-domain'
                          ? 'bg-white text-[#1D1D1F] hover:bg-slate-100 active:scale-[0.98] cursor-pointer'
                          : 'bg-white/30 text-white/70 cursor-default select-none'
                      }`}
                    >
                      {project.buttonLabel}
                    </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

