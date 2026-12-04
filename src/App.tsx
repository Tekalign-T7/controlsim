/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { LandingHeader } from './components/LandingHeader';
import { LandingHero } from './components/LandingHero';
import { ProjectCardsSection, ProjectCardData } from './components/ProjectCardsSection';
import { LandingFooter } from './components/LandingFooter';
import { ControlSimDashboard, DashboardTab } from './components/Dashboard/ControlSimDashboard';
import { RouthSubTab } from './components/Dashboard/RouthLabView';

export default function App() {
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');
  const [dashboardSubTab, setDashboardSubTab] = useState<RouthSubTab>('tabulation');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openDashboard = (tab: DashboardTab = 'overview', subTab: RouthSubTab = 'tabulation') => {
    setDashboardTab(tab);
    setDashboardSubTab(subTab);
    setView('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleLaunchProject = (projectId: string) => {
    if (projectId === 'time-domain') {
      openDashboard('overview');
      return;
    }
    if (projectId === 'routh-stability') {
      openDashboard('routh-stability', 'tabulation');
      return;
    }
    if (projectId === 'bode-plot') {
      setToastMessage('Bode Plot Frequency Analysis: Frequency-domain stability and margin analysis card.');
      return;
    }
    openDashboard('overview');
  };

  const handleScrollToProjects = () => {
    const el = document.getElementById('projects');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleShareProject = (project: ProjectCardData) => {
    setToastMessage(`Project link copied: ${project.title}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  if (view === 'dashboard') {
    return (
      <ControlSimDashboard
        initialTab={dashboardTab}
        initialSubTab={dashboardSubTab}
        onBackToLanding={() => {
          setView('landing');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B0B0E] text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col font-sans transition-colors selection:bg-[#007AFF]/20 selection:text-[#007AFF]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 px-4 py-2.5 bg-[#1D1D1F] dark:bg-[#18181D] text-white text-xs font-medium rounded-full shadow-xl border border-white/10 dark:border-white/15 animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* 1. Header */}
      <LandingHeader
        onLoginClick={() => openDashboard('overview')}
        onNavigateToProjects={handleScrollToProjects}
      />

      {/* 2. Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Hero Section */}
        <LandingHero
          onPrimaryClick={() => openDashboard('overview')}
          onSecondaryClick={handleScrollToProjects}
        />

        {/* 3 Project Cards Section */}
        <ProjectCardsSection
          onLaunchProject={handleLaunchProject}
          onShareProject={handleShareProject}
        />
      </main>

      {/* 3. Footer */}
      <LandingFooter
        onOpenDashboard={openDashboard}
        onNavigateToProjects={handleScrollToProjects}
      />
    </div>
  );
}
