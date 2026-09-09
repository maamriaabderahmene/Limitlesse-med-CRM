'use client';

import { useEffect, useState, useCallback } from 'react';
import { splashClasses } from './classes';
import { cn } from '@/lib/utils';

interface SplashScreenProps {
  /** Minimum display time in ms (default: 1500) */
  minDuration?: number;
  /** Callback when splash finishes */
  onComplete?: () => void;
}

export function SplashScreen({ 
  minDuration = 1500, 
  onComplete 
}: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const handleComplete = useCallback(() => {
    setIsExiting(true);
    // Wait for exit animation before fully unmounting
    setTimeout(() => {
      setIsComplete(true);
      onComplete?.();
    }, 500);
  }, [onComplete]);

  useEffect(() => {
    // Animate progress bar
    const startTime = Date.now();
    const animationDuration = minDuration - 300; // Leave 300ms for completion

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const newProgress = Math.min((elapsed / animationDuration) * 100, 100);
      setProgress(newProgress);

      if (newProgress >= 100) {
        clearInterval(interval);
      }
    }, 16); // ~60fps

    // Trigger completion after minDuration
    const timeout = setTimeout(() => {
      handleComplete();
    }, minDuration);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [minDuration, handleComplete]);

  // Don't render anything after complete
  if (isComplete) {
    return null;
  }

  return (
    <div
      className={cn(
        splashClasses.overlay,
        isExiting ? splashClasses.overlayHidden : splashClasses.overlayVisible
      )}
      role="progressbar"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Loading Limitlesse Med CRM"
    >
      {/* Decorative background elements */}
      <div className={splashClasses.decorativeOrb1} />
      <div className={splashClasses.decorativeOrb2} />
      
      {/* Grid pattern overlay */}
      <div className={splashClasses.decorativeGrid}>
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="splash-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#splash-grid)" />
        </svg>
      </div>

      {/* Main content */}
      <div className={splashClasses.content}>
        {/* Logo */}
        <div className={splashClasses.logoContainer}>
          <div className={splashClasses.logoGlow} />
          <div className={splashClasses.logoWrapper}>
            {/* Logo Icon */}
            <div className={splashClasses.logoIcon}>
              <span className={splashClasses.logoIconInner}>LM</span>
            </div>
            
            {/* Brand Text */}
            <div className={splashClasses.brandText}>
              <span className={splashClasses.brandName}>Limitlesse Med</span>
              <span className={splashClasses.brandTagline}>CRM Platform</span>
            </div>
          </div>
        </div>

        {/* Progress */}
        <div className={splashClasses.progressSection}>
          <div className={splashClasses.progressBar}>
            <div 
              className={splashClasses.progressFill}
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className={splashClasses.loadingText}>
            {progress < 30 && 'Initializing...'}
            {progress >= 30 && progress < 60 && 'Loading resources...'}
            {progress >= 60 && progress < 90 && 'Preparing dashboard...'}
            {progress >= 90 && 'Almost ready...'}
          </span>
        </div>
      </div>

      {/* Version number */}
      <span className={splashClasses.version}>v1.0.0</span>
    </div>
  );
}

export default SplashScreen;
