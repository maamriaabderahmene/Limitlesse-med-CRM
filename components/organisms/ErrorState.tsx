'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Home,
  Bug,
  Wifi,
  Server,
  Database,
  Zap,
  Sparkles,
  User,
  Building2,
  Briefcase,
} from 'lucide-react';

// Error types with specific visuals
type ErrorType = 'network' | 'server' | 'notfound' | 'permission' | 'generic' | 'worker' | 'business' | 'commercial';

interface ErrorStateProps {
  title?: string;
  message?: string;
  errorType?: ErrorType;
  onRetry?: () => void;
  showBack?: boolean;
  showHome?: boolean;
  error?: Error | null;
}

// Enhanced glitch text effect
function GlitchText({ children, className }: { children: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <span className="glitch-text" data-text={children}>{children}</span>
      <style jsx>{`
        .glitch-text {
          position: relative;
          display: inline-block;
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
          color: var(--accent);
          animation: glitch-1 2s infinite linear alternate-reverse;
          clip-path: polygon(0 0, 100% 0, 100% 45%, 0 45%);
        }
        .glitch-text::after {
          color: #a855f7;
          animation: glitch-2 3s infinite linear alternate-reverse;
          clip-path: polygon(0 55%, 100% 55%, 100% 100%, 0 100%);
        }
        @keyframes glitch-1 {
          0%, 100% { transform: translate(0); }
          10% { transform: translate(-3px, 2px); }
          20% { transform: translate(3px, -2px); }
          30% { transform: translate(-2px, 3px); }
          40% { transform: translate(2px, -3px); }
          50% { transform: translate(-3px, 2px); }
          60% { transform: translate(3px, -2px); }
          70% { transform: translate(-2px, 3px); }
          80% { transform: translate(2px, -3px); }
          90% { transform: translate(-3px, 2px); }
        }
        @keyframes glitch-2 {
          0%, 100% { transform: translate(0); }
          10% { transform: translate(3px, -2px); }
          20% { transform: translate(-3px, 2px); }
          30% { transform: translate(2px, -3px); }
          40% { transform: translate(-2px, 3px); }
          50% { transform: translate(3px, -2px); }
          60% { transform: translate(-3px, 2px); }
          70% { transform: translate(2px, -3px); }
          80% { transform: translate(-2px, 3px); }
          90% { transform: translate(3px, -2px); }
        }
      `}</style>
    </div>
  );
}

// Enhanced floating particle with trails
function Particle({ index, color }: { index: number; color: string }) {
  const size = 2 + Math.random() * 4;
  const x = Math.random() * 100;
  const y = Math.random() * 100;
  const duration = 6 + Math.random() * 10;
  const delay = index * 0.2;

  return (
    <div
      className="absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        top: `${y}%`,
        background: color,
        boxShadow: `0 0 ${size * 3}px ${color}`,
        animation: `error-particle-float ${duration}s ease-in-out infinite`,
        animationDelay: `${delay}s`,
      }}
    />
  );
}

// Scan line effect
function ScanLine() {
  return (
    <div 
      className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-danger/50 to-transparent"
      style={{
        animation: 'scan-line-move 4s linear infinite',
      }}
    />
  );
}

// Error icon configurations with enhanced colors
const errorConfigs = {
  network: {
    icon: Wifi,
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    particleColor: '#f59e0b',
    title: 'Connection Lost',
    defaultMessage: 'Unable to reach the server. Please check your internet connection and try again.',
  },
  server: {
    icon: Server,
    color: 'text-red-500',
    bgColor: 'bg-red-500/10',
    glowColor: 'rgba(239, 68, 68, 0.4)',
    particleColor: '#ef4444',
    title: 'Server Error',
    defaultMessage: 'Something went wrong on our end. Our team has been notified.',
  },
  notfound: {
    icon: Database,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    glowColor: 'rgba(139, 92, 246, 0.4)',
    particleColor: '#8b5cf6',
    title: 'Not Found',
    defaultMessage: 'The resource you are looking for does not exist or has been moved.',
  },
  permission: {
    icon: AlertTriangle,
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10',
    glowColor: 'rgba(249, 115, 22, 0.4)',
    particleColor: '#f97316',
    title: 'Access Denied',
    defaultMessage: 'You do not have permission to access this resource.',
  },
  generic: {
    icon: Bug,
    color: 'text-red-500',
    bgColor: 'bg-red-500/10',
    glowColor: 'rgba(239, 68, 68, 0.4)',
    particleColor: '#ef4444',
    title: 'Something Went Wrong',
    defaultMessage: 'An unexpected error occurred. Please try again.',
  },
  worker: {
    icon: User,
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-500/10',
    glowColor: 'rgba(6, 182, 212, 0.4)',
    particleColor: '#06b6d4',
    title: 'Worker Not Found',
    defaultMessage: 'Unable to load worker details. The worker may have been removed or you may not have access.',
  },
  business: {
    icon: Building2,
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
    glowColor: 'rgba(16, 185, 129, 0.4)',
    particleColor: '#10b981',
    title: 'Business Not Found',
    defaultMessage: 'Unable to load business details. The business may have been archived or deleted.',
  },
  commercial: {
    icon: Briefcase,
    color: 'text-violet-500',
    bgColor: 'bg-violet-500/10',
    glowColor: 'rgba(139, 92, 246, 0.4)',
    particleColor: '#8b5cf6',
    title: 'Commercial Data Unavailable',
    defaultMessage: 'Unable to load commercial information. Please check your permissions or try again.',
  },
};

export function ErrorState({
  title,
  message,
  errorType = 'generic',
  onRetry,
  showBack = true,
  showHome = true,
  error,
}: ErrorStateProps) {
  const router = useRouter();
  const [isRetrying, setIsRetrying] = useState(false);
  const [mounted, setMounted] = useState(false);
  const config = errorConfigs[errorType];
  const ErrorIcon = config.icon;

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleRetry = async () => {
    if (!onRetry) return;
    setIsRetrying(true);
    try {
      await onRetry();
    } finally {
      setTimeout(() => setIsRetrying(false), 500);
    }
  };

  const particles = Array.from({ length: 25 }, (_, i) => i);

  return (
    <div className="relative min-h-[500px] flex items-center justify-center overflow-hidden rounded-2xl">
      {/* Animated background */}
      <div className="absolute inset-0">
        {/* Mesh gradient */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 50% 20%, ${config.glowColor} 0%, transparent 50%),
              radial-gradient(ellipse at 20% 80%, rgba(139, 92, 246, 0.15) 0%, transparent 40%),
              radial-gradient(ellipse at 80% 80%, ${config.glowColor.replace('0.4', '0.1')} 0%, transparent 40%)
            `,
          }}
        />
        
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `
              linear-gradient(${config.particleColor} 1px, transparent 1px),
              linear-gradient(90deg, ${config.particleColor} 1px, transparent 1px)
            `,
            backgroundSize: '50px 50px',
          }}
        />

        {/* Floating particles */}
        {particles.map((i) => (
          <Particle key={i} index={i} color={config.particleColor} />
        ))}

        {/* Scan lines effect */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.05) 2px, rgba(255,255,255,0.05) 4px)',
          }}
        />
        
        {/* Moving scan line */}
        <ScanLine />
      </div>

      {/* Content */}
      <div className={`relative z-10 text-center px-8 max-w-xl transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
        {/* Icon container with rings */}
        <div className="relative mb-10 flex items-center justify-center">
          {/* Pulsing rings */}
          <div className="absolute flex items-center justify-center">
            <div
              className="w-36 h-36 rounded-full border-2"
              style={{ 
                borderColor: config.particleColor + '30',
                animation: 'error-ring-pulse 2s ease-out infinite'
              }}
            />
            <div
              className="absolute w-44 h-44 rounded-full border"
              style={{ 
                borderColor: config.particleColor + '20',
                animation: 'error-ring-pulse 2s ease-out infinite 0.3s'
              }}
            />
            <div
              className="absolute w-52 h-52 rounded-full border"
              style={{ 
                borderColor: config.particleColor + '10',
                animation: 'error-ring-pulse 2s ease-out infinite 0.6s'
              }}
            />
          </div>

          {/* Main icon with glow */}
          <div 
            className={`relative w-28 h-28 ${config.bgColor} rounded-3xl flex items-center justify-center`}
            style={{ 
              boxShadow: `0 0 60px ${config.glowColor}, 0 0 100px ${config.glowColor.replace('0.4', '0.2')}`,
            }}
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/10 to-transparent" />
            <ErrorIcon 
              className={`w-14 h-14 ${config.color}`} 
              style={{ animation: 'error-icon-shake 3s ease-in-out infinite' }} 
            />
          </div>
        </div>

        {/* Title with glitch effect */}
        <GlitchText className={`text-3xl font-bold text-ink mb-4`}>
          {title || config.title}
        </GlitchText>

        {/* Message */}
        <p className="text-ink-muted mb-8 leading-relaxed text-base">
          {message || config.defaultMessage}
        </p>

        {/* Error details (dev mode) */}
        {error && process.env.NODE_ENV === 'development' && (
          <div className="mb-8 p-4 bg-surface-sunken/80 backdrop-blur rounded-xl border border-danger/20 text-left">
            <p className="text-xs font-mono text-danger mb-2 flex items-center gap-2">
              <Bug className="w-3 h-3" />
              Debug Info
            </p>
            <p className="text-xs font-mono text-ink-faint break-all">
              {error.message}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          {onRetry && (
            <button
              onClick={handleRetry}
              disabled={isRetrying}
              className="group relative inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-accent to-cyan-400 text-white font-semibold rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-[0_0_40px_rgba(6,182,212,0.5)] hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              <RefreshCw className={`w-5 h-5 relative z-10 ${isRetrying ? 'animate-spin' : ''}`} />
              <span className="relative z-10">{isRetrying ? 'Retrying...' : 'Try Again'}</span>
            </button>
          )}

          {showBack && (
            <button
              onClick={() => router.back()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-surface-overlay/80 backdrop-blur border border-surface-border text-ink font-medium rounded-xl transition-all duration-200 hover:border-accent/40 hover:bg-surface-sunken hover:shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </button>
          )}

          {showHome && (
            <button
              onClick={() => router.push('/')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-surface-overlay/80 backdrop-blur border border-surface-border text-ink-muted font-medium rounded-xl transition-all duration-200 hover:border-accent/40 hover:text-ink hover:shadow-lg"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
          )}
        </div>

        {/* Decorative elements */}
        <div className="mt-14 flex items-center justify-center gap-4">
          <Sparkles className="w-4 h-4 text-ink-faint animate-pulse" />
          <span className="text-xs text-ink-faint font-mono tracking-wider">ERROR_STATE_ACTIVE</span>
          <Zap className="w-4 h-4 text-ink-faint animate-pulse" />
        </div>
      </div>

      {/* CSS */}
      <style jsx>{`
        @keyframes error-icon-shake {
          0%, 100% { transform: translateX(0) rotate(0deg); }
          10% { transform: translateX(-2px) rotate(-2deg); }
          20% { transform: translateX(2px) rotate(2deg); }
          30% { transform: translateX(-2px) rotate(-1deg); }
          40% { transform: translateX(2px) rotate(1deg); }
          50% { transform: translateX(0) rotate(0deg); }
        }
        @keyframes error-particle-float {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.4; }
          25% { transform: translate(25px, -30px) scale(1.3); opacity: 0.8; }
          50% { transform: translate(40px, -15px) scale(0.8); opacity: 0.5; }
          75% { transform: translate(15px, -40px) scale(1.2); opacity: 0.9; }
        }
        @keyframes error-ring-pulse {
          0% { transform: scale(0.9); opacity: 1; }
          100% { transform: scale(1.4); opacity: 0; }
        }
        @keyframes scan-line-move {
          0% { top: -5%; }
          100% { top: 105%; }
        }
      `}</style>
    </div>
  );
}

// Specialized error components for different contexts
export function NetworkError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="network" />;
}

export function ServerError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="server" />;
}

export function NotFoundError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="notfound" />;
}

export function PermissionError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="permission" />;
}

export function WorkerError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="worker" />;
}

export function BusinessError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="business" />;
}

export function CommercialError(props: Omit<ErrorStateProps, 'errorType'>) {
  return <ErrorState {...props} errorType="commercial" />;
}

export default ErrorState;
