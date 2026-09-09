'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Zap, Sparkles, Activity } from 'lucide-react';

// Minimum display time for loading screens (ms) - ensures premium feel
const MIN_LOADING_TIME = 1500;

interface LoadingContextType {
  isLoading: boolean;
  startLoading: () => void;
  stopLoading: () => void;
  progress: number;
  loadingText: string;
}

const LoadingContext = createContext<LoadingContextType | undefined>(undefined);

// Premium loading tips
const loadingTips = [
  "Syncing your data across dimensions...",
  "Warming up the quantum processors...",
  "Aligning the neural pathways...",
  "Calibrating temporal flux...",
  "Establishing secure connection...",
  "Loading your personalized experience...",
  "Optimizing performance matrices...",
  "Preparing your dashboard...",
];

// Enhanced particle with glow
function Particle({ index }: { index: number }) {
  const size = 2 + Math.random() * 4;
  const x = Math.random() * 100;
  const y = Math.random() * 100;
  const duration = 8 + Math.random() * 12;
  const delay = index * 0.3;
  const hue = 180 + Math.random() * 60; // Cyan to purple range

  return (
    <div
      className="absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        top: `${y}%`,
        background: `hsl(${hue}, 80%, 60%)`,
        boxShadow: `0 0 ${size * 2}px hsl(${hue}, 80%, 60%)`,
        animation: `particle-float-loading ${duration}s ease-in-out infinite`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

// DNA Helix strand for pharma aesthetic
function DNAStrand({ offset = 0 }: { offset?: number }) {
  const nodes = Array.from({ length: 10 }, (_, i) => i);
  
  return (
    <div className="relative h-full flex flex-col justify-between py-4">
      {nodes.map((i) => (
        <div key={i} className="relative flex items-center justify-center">
          <div 
            className="absolute w-2.5 h-2.5 rounded-full bg-accent"
            style={{
              boxShadow: '0 0 10px var(--accent)',
              animation: `dna-left 2.5s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
          <div 
            className="w-10 h-0.5 bg-gradient-to-r from-accent via-purple-500 to-accent opacity-40"
            style={{
              animation: `dna-connector 2.5s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
          <div 
            className="absolute w-2.5 h-2.5 rounded-full bg-purple-500"
            style={{
              boxShadow: '0 0 10px rgb(139,92,246)',
              animation: `dna-right 2.5s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
        </div>
      ))}
    </div>
  );
}

// Enhanced orbital ring with colors
function OrbitalRing({ size, duration, delay, reverse, color = 'accent' }: { 
  size: number; 
  duration: number; 
  delay: number;
  reverse?: boolean;
  color?: 'accent' | 'purple' | 'blue';
}) {
  const colors = {
    accent: { border: 'rgba(6,182,212,0.2)', dot: '#06b6d4', glow: 'rgba(6,182,212,0.6)' },
    purple: { border: 'rgba(139,92,246,0.2)', dot: '#8b5cf6', glow: 'rgba(139,92,246,0.6)' },
    blue: { border: 'rgba(59,130,246,0.2)', dot: '#3b82f6', glow: 'rgba(59,130,246,0.6)' },
  };
  const c = colors[color];

  return (
    <div
      className="absolute left-1/2 top-1/2 rounded-full"
      style={{
        width: size,
        height: size,
        border: `1px solid ${c.border}`,
        animation: `orbital-spin-loading ${duration}s linear infinite ${reverse ? 'reverse' : ''}`,
        animationDelay: `${delay}s`,
      }}
    >
      <div
        className="absolute w-3 h-3 rounded-full"
        style={{ 
          top: -6, 
          left: '50%', 
          transform: 'translateX(-50%)',
          background: c.dot,
          boxShadow: `0 0 15px ${c.glow}`,
        }}
      />
    </div>
  );
}

// Pulsing ring effect
function PulseRing({ delay = 0, size = 100 }: { delay?: number; size?: number }) {
  return (
    <div
      className="absolute rounded-full border-2 border-accent/40"
      style={{
        width: size,
        height: size,
        animation: `pulse-ring-loading 2.5s ease-out infinite`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

// Full-screen loading overlay - INSANE experience
function LoadingOverlay({ progress, loadingText }: { progress: number; loadingText: string }) {
  const particles = Array.from({ length: 30 }, (_, i) => i);

  return (
    <div className="fixed inset-0 z-[100] bg-surface flex items-center justify-center overflow-hidden">
      {/* Animated mesh gradient background */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse at 20% 20%, rgba(6, 182, 212, 0.2) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 20%, rgba(139, 92, 246, 0.15) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 80%, rgba(59, 130, 246, 0.1) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 80%, rgba(6, 182, 212, 0.1) 0%, transparent 40%),
            var(--surface)
          `,
        }}
      />

      {/* Hex grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0l25.98 15v30L30 60 4.02 45V15z' fill='none' stroke='%2306b6d4' stroke-width='0.5'/%3E%3C/svg%3E")`,
          backgroundSize: '60px 60px',
        }}
      />

      {/* Floating particles */}
      <div className="absolute inset-0">
        {particles.map((i) => (
          <Particle key={i} index={i} />
        ))}
      </div>

      {/* DNA strands on sides */}
      <div className="absolute left-8 top-1/2 -translate-y-1/2 h-64 opacity-40 hidden lg:block">
        <DNAStrand offset={0} />
      </div>
      <div className="absolute right-8 top-1/2 -translate-y-1/2 h-64 opacity-40 hidden lg:block">
        <DNAStrand offset={0.5} />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Central loader */}
        <div className="relative mb-12">
          {/* Pulse rings */}
          <div className="absolute inset-0 flex items-center justify-center">
            <PulseRing delay={0} size={180} />
            <PulseRing delay={0.5} size={220} />
            <PulseRing delay={1} size={260} />
          </div>

          {/* Orbital rings */}
          <OrbitalRing size={160} duration={10} delay={0} color="accent" />
          <OrbitalRing size={200} duration={14} delay={0.5} reverse color="purple" />
          <OrbitalRing size={240} duration={18} delay={1} color="blue" />

          {/* Core with morphing glow */}
          <div className="relative w-28 h-28">
            <div 
              className="absolute inset-0 bg-gradient-to-br from-accent to-purple-600 rounded-full blur-xl opacity-60"
              style={{ animation: 'morph-blob 8s ease-in-out infinite' }}
            />
            <div 
              className="absolute inset-3 bg-gradient-to-br from-accent to-cyan-400 rounded-full blur-md opacity-70"
              style={{ animation: 'morph-blob 8s ease-in-out infinite', animationDelay: '-2s' }}
            />
            <div className="absolute inset-6 bg-surface rounded-full flex items-center justify-center shadow-2xl">
              <Zap 
                className="w-10 h-10 text-accent drop-shadow-[0_0_20px_var(--accent)]" 
                style={{ animation: 'glow-pulse-loading 2s ease-in-out infinite' }} 
              />
            </div>
          </div>
        </div>

        {/* Brand */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-3 justify-center">
            <span className="text-gradient-accent">Limitlesse Med</span>
            <span className="text-ink-muted font-normal">CRM</span>
          </h1>
          <p className="text-ink-faint text-sm h-5 overflow-hidden">
            <span key={loadingText} className="block animate-fade-in">{loadingText}</span>
          </p>
        </div>

        {/* Progress bar with glow */}
        <div className="w-72 mb-6">
          <div className="h-2 bg-surface-sunken rounded-full overflow-hidden relative">
            <div
              className="h-full bg-gradient-to-r from-accent via-cyan-400 to-purple-500 rounded-full transition-all duration-300 relative"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
            </div>
            {/* Glow at progress tip */}
            <div 
              className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-accent rounded-full blur-md opacity-80 transition-all duration-300"
              style={{ left: `calc(${Math.min(progress, 98)}% - 8px)` }}
            />
          </div>
        </div>

        {/* Percentage with gradient */}
        <div className="text-4xl font-bold font-mono tabular-nums mb-2 text-gradient-accent">
          {Math.round(progress)}%
        </div>

        {/* Status indicator */}
        <div className="flex items-center gap-2 text-ink-faint text-xs">
          <Activity className="w-3 h-3 animate-pulse" />
          <span>Initializing system</span>
        </div>

        {/* Animated dots */}
        <div className="flex gap-2 mt-8">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-accent"
              style={{
                boxShadow: '0 0 10px var(--accent)',
                animation: 'bounce-dot 1.4s ease-in-out infinite',
                animationDelay: `${i * 0.16}s`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Corner decorations */}
      <div className="absolute top-6 left-6 flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
        <span className="text-xs font-mono text-ink-faint tracking-wider">SYSTEM.INIT</span>
      </div>
      <div className="absolute top-6 right-6 text-xs font-mono text-ink-faint">
        v1.0.0
      </div>
      <div className="absolute bottom-6 left-6 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-accent/50 animate-pulse" />
        <span className="text-xs font-mono text-ink-faint">SECURE_CONNECTION</span>
      </div>
      <div className="absolute bottom-6 right-6 flex items-center gap-2">
        <span className="text-xs font-mono text-ink-faint">LOADING</span>
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      </div>

      {/* CSS for animations */}
      <style jsx>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s ease-in-out infinite;
        }
        @keyframes bounce-dot {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-8px); }
        }
        @keyframes particle-float-loading {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.5; }
          25% { transform: translate(15px, -20px) scale(1.2); opacity: 0.8; }
          50% { transform: translate(25px, -10px) scale(0.9); opacity: 0.6; }
          75% { transform: translate(10px, -25px) scale(1.1); opacity: 0.9; }
        }
        @keyframes orbital-spin-loading {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes pulse-ring-loading {
          0% { transform: scale(0.8); opacity: 1; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes glow-pulse-loading {
          0%, 100% { filter: drop-shadow(0 0 10px var(--accent)); }
          50% { filter: drop-shadow(0 0 25px var(--accent)) drop-shadow(0 0 40px var(--accent)); }
        }
        @keyframes morph-blob {
          0%, 100% { border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%; transform: rotate(0deg); }
          25% { border-radius: 30% 60% 70% 40% / 50% 60% 30% 60%; }
          50% { border-radius: 50% 60% 30% 60% / 30% 60% 70% 40%; transform: rotate(180deg); }
          75% { border-radius: 60% 40% 60% 30% / 70% 30% 50% 60%; }
        }
        @keyframes dna-left {
          0%, 100% { transform: translateX(-18px); }
          50% { transform: translateX(18px); }
        }
        @keyframes dna-right {
          0%, 100% { transform: translateX(18px); }
          50% { transform: translateX(-18px); }
        }
        @keyframes dna-connector {
          0%, 100% { transform: scaleX(0.5) rotate(0deg); opacity: 0.3; }
          50% { transform: scaleX(1) rotate(180deg); opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}

export function LoadingProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loadingText, setLoadingText] = useState(loadingTips[0]);
  const [loadingStartTime, setLoadingStartTime] = useState(Date.now());
  const [tipIndex, setTipIndex] = useState(0);

  // Simulate progress
  useEffect(() => {
    if (!isLoading) return;

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev; // Cap at 90 until ready
        return prev + Math.random() * 15 + 5;
      });
    }, 200);

    const tipInterval = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % loadingTips.length);
    }, 2000);

    return () => {
      clearInterval(progressInterval);
      clearInterval(tipInterval);
    };
  }, [isLoading]);

  // Update loading text
  useEffect(() => {
    setLoadingText(loadingTips[tipIndex]);
  }, [tipIndex]);

  // Handle route changes
  useEffect(() => {
    setIsLoading(true);
    setProgress(0);
    setLoadingStartTime(Date.now());
  }, [pathname]);

  // Initial load handling with minimum time
  useEffect(() => {
    const checkAndStopLoading = () => {
      const elapsed = Date.now() - loadingStartTime;
      const remaining = Math.max(0, MIN_LOADING_TIME - elapsed);

      // Animate to 100%
      setProgress(100);

      setTimeout(() => {
        setIsLoading(false);
      }, remaining + 300); // Extra 300ms for smooth 100% display
    };

    // Wait for document ready state
    if (document.readyState === 'complete') {
      checkAndStopLoading();
    } else {
      window.addEventListener('load', checkAndStopLoading);
      return () => window.removeEventListener('load', checkAndStopLoading);
    }
  }, [loadingStartTime]);

  const startLoading = useCallback(() => {
    setIsLoading(true);
    setProgress(0);
    setLoadingStartTime(Date.now());
  }, []);

  const stopLoading = useCallback(() => {
    const elapsed = Date.now() - loadingStartTime;
    const remaining = Math.max(0, MIN_LOADING_TIME - elapsed);

    setProgress(100);
    setTimeout(() => {
      setIsLoading(false);
    }, remaining + 300);
  }, [loadingStartTime]);

  return (
    <LoadingContext.Provider value={{ isLoading, startLoading, stopLoading, progress, loadingText }}>
      {isLoading && <LoadingOverlay progress={progress} loadingText={loadingText} />}
      <div className={isLoading ? 'opacity-0' : 'opacity-100 animate-fade-in'}>
        {children}
      </div>
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error('useLoading must be used within a LoadingProvider');
  }
  return context;
}
