"use client";

import {
  Suspense,
  ComponentType,
  lazy,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Zap, Activity } from "lucide-react";

// Minimum loading time constant
const MIN_LOADING_TIME = 1500; // 1.5 seconds

interface PageLoaderProps {
  children: ReactNode;
}

const LOADING_TEXTS = [
  "Initializing",
  "Loading modules",
  "Fetching data",
  "Preparing interface",
  "Almost ready",
];

// Animated loading component
function AnimatedLoader() {
  const [progress, setProgress] = useState(0);
  const [loadingText, setLoadingText] = useState(LOADING_TEXTS[0]);

  useEffect(() => {
    // Progress animation
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return prev;
        return prev + Math.random() * 15;
      });
    }, 200);

    // Text rotation
    let textIndex = 0;
    const textInterval = setInterval(() => {
      textIndex = (textIndex + 1) % LOADING_TEXTS.length;
      setLoadingText(LOADING_TEXTS[textIndex]);
    }, 400);

    return () => {
      clearInterval(progressInterval);
      clearInterval(textInterval);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] animate-fade-in">
      {/* Logo/Brand animation */}
      <div className="relative mb-8">
        {/* Outer glow rings */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-24 h-24 rounded-full border-2 border-accent/20 animate-ping"
            style={{ animationDuration: "2s" }}
          />
          <div
            className="absolute w-32 h-32 rounded-full border border-purple-500/10 animate-ping"
            style={{ animationDuration: "3s", animationDelay: "0.5s" }}
          />
        </div>

        {/* Central loader */}
        <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-accent to-purple-500 flex items-center justify-center shadow-2xl shadow-accent/30">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/20 to-transparent" />
          <Zap className="w-10 h-10 text-white animate-pulse" />

          {/* Orbiting particles */}
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="absolute w-2 h-2 bg-white rounded-full"
              style={{
                animation: `orbit 2s linear infinite`,
                animationDelay: `${i * 0.66}s`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Loading text */}
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold text-ink mb-1 flex items-center gap-2 justify-center">
          <Activity className="w-4 h-4 text-accent animate-pulse" />
          {loadingText}
        </h3>
        <p className="text-sm text-ink-muted">Please wait a moment</p>
      </div>

      {/* Progress bar */}
      <div className="w-64 h-1.5 bg-surface-sunken rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-200 ease-out"
          style={{
            width: `${Math.min(progress, 95)}%`,
            background: "linear-gradient(90deg, var(--accent), #8b5cf6)",
          }}
        />
      </div>
      <p className="text-xs text-ink-faint mt-2 font-mono">
        {Math.round(Math.min(progress, 95))}%
      </p>

      {/* CSS for orbit animation */}
      <style jsx>{`
        @keyframes orbit {
          0% {
            transform: rotate(0deg) translateX(40px) rotate(0deg);
          }
          100% {
            transform: rotate(360deg) translateX(40px) rotate(-360deg);
          }
        }
      `}</style>
    </div>
  );
}

// Skeleton variants
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="h-12 bg-surface-sunken border-b border-surface-border flex items-center px-4 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-4 bg-surface-overlay rounded shimmer"
            style={{ width: `${60 + Math.random() * 60}px` }}
          />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-14 border-b border-surface-border flex items-center px-4 gap-4"
          style={{ animationDelay: `${i * 50}ms` }}
        >
          {[1, 2, 3, 4, 5].map((j) => (
            <div
              key={j}
              className="h-4 bg-surface-sunken rounded shimmer"
              style={{ width: `${40 + Math.random() * 80}px` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="card p-6"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-surface-sunken shimmer" />
            <div className="h-4 w-20 bg-surface-sunken rounded shimmer" />
          </div>
          <div className="h-8 w-16 bg-surface-sunken rounded shimmer mb-2" />
          <div className="h-3 w-24 bg-surface-sunken rounded shimmer" />
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-10 h-10 rounded-xl bg-surface-sunken shimmer" />
        <div>
          <div className="h-6 w-48 bg-surface-sunken rounded shimmer mb-2" />
          <div className="h-4 w-32 bg-surface-sunken rounded shimmer" />
        </div>
      </div>
      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <div className="h-48 bg-surface-sunken rounded-xl shimmer" />
          </div>
          <div className="card p-6">
            <div className="h-32 bg-surface-sunken rounded-xl shimmer" />
          </div>
        </div>
        <div className="card p-6">
          <div className="h-96 bg-surface-sunken rounded-xl shimmer" />
        </div>
      </div>
    </div>
  );
}

// Page loader with minimum display time
export function PageLoader({ children }: PageLoaderProps) {
  const [showLoader, setShowLoader] = useState(true);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoader(false);
    }, MIN_LOADING_TIME);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Content is ready when loader finishes
    if (!showLoader) {
      setIsReady(true);
    }
  }, [showLoader]);

  if (showLoader) {
    return <AnimatedLoader />;
  }

  return <div className={isReady ? "animate-fade-in" : ""}>{children}</div>;
}

// Lazy component wrapper - using explicit any cast for complex generic types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyLoad<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  fallback?: ReactNode,
) {
  const LazyComponent = lazy(importFn);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function LazyWrapper(props: any) {
    return (
      <Suspense fallback={fallback || <AnimatedLoader />}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}

// Hook for delayed loading state
export function useDelayedLoading(
  isLoading: boolean,
  minDelay = MIN_LOADING_TIME,
) {
  const [showLoading, setShowLoading] = useState(isLoading);
  const [loadingStartTime, setLoadingStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (isLoading && !loadingStartTime) {
      setLoadingStartTime(Date.now());
      setShowLoading(true);
    } else if (!isLoading && loadingStartTime) {
      const elapsed = Date.now() - loadingStartTime;
      const remaining = Math.max(0, minDelay - elapsed);

      if (remaining > 0) {
        const timer = setTimeout(() => {
          setShowLoading(false);
          setLoadingStartTime(null);
        }, remaining);
        return () => clearTimeout(timer);
      } else {
        setShowLoading(false);
        setLoadingStartTime(null);
      }
    }
  }, [isLoading, loadingStartTime, minDelay]);

  return showLoading;
}

export { AnimatedLoader };
export default PageLoader;
