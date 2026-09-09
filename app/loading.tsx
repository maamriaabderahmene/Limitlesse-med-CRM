'use client';

import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

// DNA Helix strand
function DNAStrand({ offset = 0 }: { offset?: number }) {
  const nodes = Array.from({ length: 12 }, (_, i) => i);
  
  return (
    <div className="relative h-full flex flex-col justify-between py-4">
      {nodes.map((i) => (
        <div
          key={i}
          className="relative flex items-center justify-center"
          style={{ animationDelay: `${(i * 0.1) + offset}s` }}
        >
          {/* Left node */}
          <div 
            className="absolute w-3 h-3 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
            style={{
              animation: `dna-left 2s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
          {/* Connector */}
          <div 
            className="w-12 h-0.5 bg-gradient-to-r from-accent via-purple-500 to-accent opacity-30"
            style={{
              animation: `dna-connector 2s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
          {/* Right node */}
          <div 
            className="absolute w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_10px_rgb(139,92,246)]"
            style={{
              animation: `dna-right 2s ease-in-out infinite`,
              animationDelay: `${(i * 0.15) + offset}s`,
            }}
          />
        </div>
      ))}
    </div>
  );
}

// Pulsing ring
function PulseRing({ delay = 0, size = 100 }: { delay?: number; size?: number }) {
  return (
    <div
      className="absolute rounded-full border-2 border-accent/50"
      style={{
        width: size,
        height: size,
        animation: `pulse-ring 2s ease-out infinite`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

// Morphing blob
function MorphingBlob() {
  return (
    <div className="relative w-32 h-32">
      <div 
        className="absolute inset-0 bg-gradient-to-br from-accent to-purple-600 rounded-full blur-xl opacity-50 animate-morph-blob"
      />
      <div 
        className="absolute inset-4 bg-gradient-to-br from-accent to-cyan-400 rounded-full blur-md opacity-70 animate-morph-blob"
        style={{ animationDelay: '-1s' }}
      />
      <div 
        className="absolute inset-8 bg-surface rounded-full flex items-center justify-center"
      >
        <Zap className="w-8 h-8 text-accent animate-pulse drop-shadow-[0_0_10px_var(--accent)]" />
      </div>
    </div>
  );
}

// Circuit lines
function CircuitLines() {
  return (
    <svg className="absolute inset-0 w-full h-full opacity-10" viewBox="0 0 400 400">
      <defs>
        <linearGradient id="circuit-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="50%" stopColor="var(--accent)" stopOpacity="1" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      
      {/* Horizontal lines */}
      <path d="M 0 100 H 150 L 170 120 H 400" stroke="url(#circuit-gradient)" strokeWidth="1" fill="none">
        <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="3s" repeatCount="indefinite" />
      </path>
      <path d="M 400 200 H 250 L 230 180 H 0" stroke="url(#circuit-gradient)" strokeWidth="1" fill="none">
        <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="4s" repeatCount="indefinite" />
      </path>
      <path d="M 0 300 H 100 L 120 280 H 300 L 320 300 H 400" stroke="url(#circuit-gradient)" strokeWidth="1" fill="none">
        <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="5s" repeatCount="indefinite" />
      </path>
      
      {/* Vertical lines */}
      <path d="M 100 0 V 150 L 120 170 V 400" stroke="url(#circuit-gradient)" strokeWidth="1" fill="none">
        <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="3.5s" repeatCount="indefinite" />
      </path>
      <path d="M 300 400 V 250 L 280 230 V 0" stroke="url(#circuit-gradient)" strokeWidth="1" fill="none">
        <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="4.5s" repeatCount="indefinite" />
      </path>
      
      {/* Junction dots */}
      <circle cx="150" cy="100" r="3" fill="var(--accent)">
        <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite" />
      </circle>
      <circle cx="250" cy="200" r="3" fill="var(--accent)">
        <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite" begin="0.5s" />
      </circle>
      <circle cx="120" cy="280" r="3" fill="var(--accent)">
        <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite" begin="1s" />
      </circle>
    </svg>
  );
}

// Progress bar with glow
function GlowingProgress({ progress }: { progress: number }) {
  return (
    <div className="w-64 h-1.5 bg-surface-sunken rounded-full overflow-hidden relative">
      <div 
        className="h-full bg-gradient-to-r from-accent via-cyan-400 to-accent rounded-full transition-all duration-300 relative"
        style={{ width: `${progress}%` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
      </div>
      {/* Glow effect */}
      <div 
        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-accent rounded-full blur-md opacity-80 transition-all duration-300"
        style={{ left: `calc(${progress}% - 8px)` }}
      />
    </div>
  );
}

// Loading tips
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

export default function Loading() {
  const [progress, setProgress] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    // Simulate progress
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) return 100;
        const increment = Math.random() * 15 + 5;
        return Math.min(prev + increment, 100);
      });
    }, 500);

    // Cycle tips
    const tipInterval = setInterval(() => {
      setTipIndex(prev => (prev + 1) % loadingTips.length);
    }, 3000);

    return () => {
      clearInterval(progressInterval);
      clearInterval(tipInterval);
    };
  }, []);

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center overflow-hidden relative">
      {/* Animated background gradient */}
      <div 
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(
              ellipse at 30% 20%,
              rgba(6, 182, 212, 0.15) 0%,
              transparent 50%
            ),
            radial-gradient(
              ellipse at 70% 80%,
              rgba(139, 92, 246, 0.1) 0%,
              transparent 50%
            ),
            var(--surface)
          `,
        }}
      />

      {/* Circuit lines */}
      <CircuitLines />

      {/* Hex grid pattern */}
      <div 
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0l25.98 15v30L30 60 4.02 45V15z' fill='none' stroke='%2306b6d4' stroke-width='1'/%3E%3C/svg%3E")`,
          backgroundSize: '60px 60px',
        }}
      />

      {/* DNA strands on sides */}
      <div className="absolute left-8 top-1/2 -translate-y-1/2 h-64 opacity-30 hidden lg:block">
        <DNAStrand offset={0} />
      </div>
      <div className="absolute right-8 top-1/2 -translate-y-1/2 h-64 opacity-30 hidden lg:block">
        <DNAStrand offset={0.5} />
      </div>

      {/* Main content */}
      <div className={`relative z-10 flex flex-col items-center transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
        {/* Central loader */}
        <div className="relative mb-12">
          {/* Pulse rings */}
          <div className="absolute inset-0 flex items-center justify-center">
            <PulseRing delay={0} size={160} />
            <PulseRing delay={0.5} size={200} />
            <PulseRing delay={1} size={240} />
          </div>
          
          {/* Morphing blob */}
          <MorphingBlob />
        </div>

        {/* Brand */}
        <h1 className="text-2xl font-bold text-ink mb-2 flex items-center gap-3">
          <span className="text-gradient">Limitlesse Med</span>
          <span className="text-ink-muted">CRM</span>
        </h1>

        {/* Progress bar */}
        <div className="mb-6">
          <GlowingProgress progress={progress} />
        </div>

        {/* Percentage */}
        <div className="text-4xl font-bold text-ink mb-4 font-mono tabular-nums">
          {Math.round(progress)}%
        </div>

        {/* Loading tip */}
        <div className="h-6 overflow-hidden">
          <p 
            key={tipIndex}
            className="text-ink-muted text-sm animate-fade-in text-center"
          >
            {loadingTips[tipIndex]}
          </p>
        </div>

        {/* Animated dots */}
        <div className="flex gap-2 mt-8">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-accent"
              style={{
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
        <span className="text-xs font-mono text-ink-faint">SYSTEM.INIT</span>
      </div>
      <div className="absolute top-6 right-6 text-xs font-mono text-ink-faint">
        v1.0.0
      </div>
      <div className="absolute bottom-6 left-6 text-xs font-mono text-ink-faint">
        SECURE_CONNECTION
      </div>
      <div className="absolute bottom-6 right-6 flex items-center gap-2">
        <span className="text-xs font-mono text-ink-faint">LOADING</span>
        <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
      </div>

      {/* CSS for animations */}
      <style jsx>{`
        @keyframes pulse-ring {
          0% {
            transform: scale(0.8);
            opacity: 1;
          }
          100% {
            transform: scale(1.5);
            opacity: 0;
          }
        }

        @keyframes dna-left {
          0%, 100% {
            transform: translateX(-20px);
          }
          50% {
            transform: translateX(20px);
          }
        }

        @keyframes dna-right {
          0%, 100% {
            transform: translateX(20px);
          }
          50% {
            transform: translateX(-20px);
          }
        }

        @keyframes dna-connector {
          0%, 100% {
            transform: scaleX(0.5) rotate(0deg);
            opacity: 0.3;
          }
          50% {
            transform: scaleX(1) rotate(180deg);
            opacity: 0.6;
          }
        }

        @keyframes bounce-dot {
          0%, 80%, 100% {
            transform: translateY(0);
          }
          40% {
            transform: translateY(-8px);
          }
        }

        @keyframes morph-blob {
          0%, 100% {
            border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%;
            transform: rotate(0deg);
          }
          25% {
            border-radius: 30% 60% 70% 40% / 50% 60% 30% 60%;
          }
          50% {
            border-radius: 50% 60% 30% 60% / 30% 60% 70% 40%;
            transform: rotate(180deg);
          }
          75% {
            border-radius: 60% 40% 60% 30% / 70% 30% 50% 60%;
          }
        }

        .animate-morph-blob {
          animation: morph-blob 8s ease-in-out infinite;
        }

        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }

        .animate-shimmer {
          animation: shimmer 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
