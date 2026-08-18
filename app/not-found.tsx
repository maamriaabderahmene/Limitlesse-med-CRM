'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Home, ArrowLeft, Search, Zap, RefreshCw } from 'lucide-react';

// Floating particle component
function Particle({ index }: { index: number }) {
  const style = {
    '--delay': `${index * 0.5}s`,
    '--duration': `${15 + Math.random() * 10}s`,
    '--x-start': `${Math.random() * 100}%`,
    '--y-start': `${Math.random() * 100}%`,
    '--size': `${2 + Math.random() * 4}px`,
    '--opacity': Math.random() * 0.5 + 0.2,
  } as React.CSSProperties;

  return (
    <div
      className="absolute rounded-full bg-accent animate-particle"
      style={{
        ...style,
        width: 'var(--size)',
        height: 'var(--size)',
        left: 'var(--x-start)',
        top: 'var(--y-start)',
        opacity: 'var(--opacity)',
        animationDelay: 'var(--delay)',
        animationDuration: 'var(--duration)',
      }}
    />
  );
}

// Glitch text component
function GlitchText({ children, className }: { children: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <span className="glitch-text" data-text={children}>
        {children}
      </span>
    </div>
  );
}

// Scan line overlay
function ScanLines() {
  return (
    <div 
      className="absolute inset-0 pointer-events-none z-20 opacity-[0.03]"
      style={{
        background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.3) 2px, rgba(0,0,0,0.3) 4px)',
      }}
    />
  );
}

// Noise texture overlay
function NoiseOverlay() {
  return (
    <div 
      className="absolute inset-0 pointer-events-none z-10 opacity-[0.15] mix-blend-overlay"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
      }}
    />
  );
}

// Orbiting ring
function OrbitRing({ radius, duration, delay, reverse }: { 
  radius: number; 
  duration: number; 
  delay: number;
  reverse?: boolean;
}) {
  return (
    <div 
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/20"
      style={{
        width: `${radius}px`,
        height: `${radius}px`,
        animation: `orbit ${duration}s linear infinite ${reverse ? 'reverse' : ''}`,
        animationDelay: `${delay}s`,
      }}
    >
      <div 
        className="absolute w-2 h-2 bg-accent rounded-full shadow-[0_0_10px_var(--accent)]"
        style={{
          top: '-4px',
          left: '50%',
          transform: 'translateX(-50%)',
        }}
      />
    </div>
  );
}

export default function NotFound() {
  const [mousePos, setMousePos] = useState({ x: 0.5, y: 0.5 });
  const [, setIsHovering] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setMousePos({
          x: (e.clientX - rect.left) / rect.width,
          y: (e.clientY - rect.top) / rect.height,
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const particles = Array.from({ length: 30 }, (_, i) => i);

  return (
    <div 
      ref={containerRef}
      className="min-h-screen bg-surface overflow-hidden relative flex items-center justify-center"
    >
      {/* Animated gradient background */}
      <div 
        className="absolute inset-0 transition-all duration-1000 ease-out"
        style={{
          background: `
            radial-gradient(
              800px circle at ${mousePos.x * 100}% ${mousePos.y * 100}%,
              rgba(6, 182, 212, 0.15),
              transparent 40%
            ),
            radial-gradient(
              600px circle at ${100 - mousePos.x * 100}% ${100 - mousePos.y * 100}%,
              rgba(139, 92, 246, 0.1),
              transparent 40%
            ),
            radial-gradient(
              circle at 50% 50%,
              var(--surface-raised),
              var(--surface) 70%
            )
          `,
        }}
      />

      {/* Grid pattern */}
      <div 
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `
            linear-gradient(var(--accent) 1px, transparent 1px),
            linear-gradient(90deg, var(--accent) 1px, transparent 1px)
          `,
          backgroundSize: '100px 100px',
        }}
      />

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden">
        {particles.map((i) => (
          <Particle key={i} index={i} />
        ))}
      </div>

      {/* Orbiting rings */}
      <div className="absolute inset-0 pointer-events-none">
        <OrbitRing radius={300} duration={20} delay={0} />
        <OrbitRing radius={450} duration={30} delay={5} reverse />
        <OrbitRing radius={600} duration={40} delay={10} />
      </div>

      {/* Scan lines */}
      <ScanLines />

      {/* Noise overlay */}
      <NoiseOverlay />

      {/* Main content */}
      <div className="relative z-30 text-center px-6">
        {/* Glitchy 404 */}
        <div className="mb-8">
          <GlitchText className="text-[12rem] sm:text-[16rem] md:text-[20rem] font-black leading-none tracking-tighter">
            404
          </GlitchText>
        </div>

        {/* Portal/void visual */}
        <div className="relative w-32 h-32 mx-auto mb-8">
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-accent/20 to-purple-500/20 blur-xl animate-pulse" />
          <div className="absolute inset-2 rounded-full bg-surface border-2 border-accent/30 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent to-purple-500 animate-spin-slow opacity-80 blur-sm" />
            <Zap className="absolute w-8 h-8 text-white drop-shadow-[0_0_10px_var(--accent)]" />
          </div>
        </div>

        {/* Message */}
        <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-3">
          You&apos;ve entered the void
        </h1>
        <p className="text-ink-muted max-w-md mx-auto mb-10 text-lg">
          The page you&apos;re looking for has drifted into another dimension. 
          Don&apos;t worry, we&apos;ll guide you back to reality.
        </p>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
            className="group relative inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-accent to-cyan-400 text-white font-semibold rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-[0_0_40px_rgba(6,182,212,0.4)] hover:scale-105"
          >
            <span className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            <Home className="w-5 h-5 relative z-10" />
            <span className="relative z-10">Return Home</span>
          </Link>

          <button
            onClick={() => window.history.back()}
            className="group inline-flex items-center gap-3 px-8 py-4 bg-surface-overlay border border-surface-border text-ink font-semibold rounded-2xl transition-all duration-300 hover:border-accent/50 hover:bg-surface-sunken"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Go Back
          </button>
        </div>

        {/* Quick links */}
        <div className="mt-16 flex flex-wrap items-center justify-center gap-6 text-sm">
          <Link href="/businesses" className="flex items-center gap-2 text-ink-muted hover:text-accent transition-colors">
            <Search className="w-4 h-4" />
            Browse Businesses
          </Link>
          <Link href="/performance" className="flex items-center gap-2 text-ink-muted hover:text-accent transition-colors">
            <RefreshCw className="w-4 h-4" />
            Dashboard
          </Link>
        </div>
      </div>

      {/* Corner decorations */}
      <div className="absolute top-8 left-8 text-xs font-mono text-ink-faint opacity-50">
        ERR_PAGE_NOT_FOUND
      </div>
      <div className="absolute bottom-8 right-8 text-xs font-mono text-ink-faint opacity-50">
        LOCATION: /void/404
      </div>

      {/* Animated corner brackets */}
      <div className="absolute top-12 right-12 w-16 h-16 border-t-2 border-r-2 border-accent/30 animate-pulse" />
      <div className="absolute bottom-12 left-12 w-16 h-16 border-b-2 border-l-2 border-accent/30 animate-pulse" style={{ animationDelay: '1s' }} />

      {/* CSS for animations */}
      <style jsx>{`
        @keyframes orbit {
          from {
            transform: translate(-50%, -50%) rotate(0deg);
          }
          to {
            transform: translate(-50%, -50%) rotate(360deg);
          }
        }

        @keyframes particle {
          0%, 100% {
            transform: translate(0, 0) scale(1);
            opacity: var(--opacity);
          }
          25% {
            transform: translate(100px, -50px) scale(1.5);
            opacity: calc(var(--opacity) * 1.5);
          }
          50% {
            transform: translate(-50px, 100px) scale(0.8);
            opacity: calc(var(--opacity) * 0.5);
          }
          75% {
            transform: translate(-100px, -100px) scale(1.2);
            opacity: var(--opacity);
          }
        }

        .animate-particle {
          animation: particle var(--duration) ease-in-out infinite;
        }

        .animate-spin-slow {
          animation: spin 8s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .glitch-text {
          position: relative;
          color: var(--ink);
          font-family: var(--font-display);
        }

        .glitch-text::before,
        .glitch-text::after {
          content: attr(data-text);
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
        }

        .glitch-text::before {
          color: #0ff;
          animation: glitch-1 2s infinite linear alternate-reverse;
          clip-path: polygon(0 0, 100% 0, 100% 35%, 0 35%);
        }

        .glitch-text::after {
          color: #f0f;
          animation: glitch-2 3s infinite linear alternate-reverse;
          clip-path: polygon(0 65%, 100% 65%, 100% 100%, 0 100%);
        }

        @keyframes glitch-1 {
          0%, 100% { transform: translate(0); }
          20% { transform: translate(-3px, 3px); }
          40% { transform: translate(-3px, -3px); }
          60% { transform: translate(3px, 3px); }
          80% { transform: translate(3px, -3px); }
        }

        @keyframes glitch-2 {
          0%, 100% { transform: translate(0); }
          20% { transform: translate(3px, -3px); }
          40% { transform: translate(3px, 3px); }
          60% { transform: translate(-3px, -3px); }
          80% { transform: translate(-3px, 3px); }
        }
      `}</style>
    </div>
  );
}
