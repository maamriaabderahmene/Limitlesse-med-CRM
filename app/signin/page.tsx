'use client';

import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, useEffect } from 'react';
import {
  Building2,
  Phone,
  Users,
  ArrowRight,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Animated counter component
function AnimatedCounter({ target, duration = 2000 }: { target: number; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(target * easeProgress));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [target, duration]);

  return <>{count.toLocaleString()}</>;
}

// Floating shapes for background
function FloatingShape({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <div 
      className={`absolute rounded-full opacity-20 animate-float ${className}`}
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

export default function SignInPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      setError(t('auth.invalidCredentials'));
      setLoading(false);
    } else {
      router.push('/businesses');
    }
  }

  const stats = [
    { icon: Building2, label: t('business.title'), value: 2847, color: 'cyan' },
    { icon: Phone, label: 'Calls Logged', value: 15234, color: 'green' },
    { icon: Users, label: 'Active Users', value: 42, color: 'purple' },
  ];

  return (
    <div className="min-h-screen flex bg-surface overflow-hidden">
      {/* Left Panel — Hero Section */}
      <div className="hidden lg:flex lg:w-3/5 relative bg-gradient-to-br from-surface-raised via-surface to-surface-sunken">
        {/* Animated background elements */}
        <div className="absolute inset-0">
          {/* Grid pattern */}
          <div 
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: `linear-gradient(var(--accent) 1px, transparent 1px), linear-gradient(90deg, var(--accent) 1px, transparent 1px)`,
              backgroundSize: '80px 80px',
            }}
          />
          
          {/* Gradient orbs */}
          <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full bg-accent/10 blur-[100px] animate-float" />
          <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-purple-500/10 blur-[80px] animate-float" style={{ animationDelay: '2s' }} />
          <div className="absolute top-1/2 left-1/2 w-[300px] h-[300px] rounded-full bg-blue-500/10 blur-[60px] animate-float" style={{ animationDelay: '4s' }} />

          {/* Floating shapes */}
          <FloatingShape className="w-4 h-4 bg-accent top-[20%] left-[15%]" delay={0} />
          <FloatingShape className="w-6 h-6 bg-purple-500 top-[60%] left-[25%]" delay={1.5} />
          <FloatingShape className="w-3 h-3 bg-blue-500 top-[40%] left-[70%]" delay={3} />
          <FloatingShape className="w-5 h-5 bg-green-500 top-[75%] left-[60%]" delay={2} />
          <FloatingShape className="w-4 h-4 bg-amber-500 top-[15%] left-[80%]" delay={4} />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center px-16 xl:px-24">
          {/* Logo & Brand */}
          <div className={`mb-12 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-accent flex items-center justify-center shadow-glow">
                <Zap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-ink">{t('app.name')}</h1>
                <p className="text-sm text-ink-muted">{t('app.tagline')}</p>
              </div>
            </div>
          </div>

          {/* Main headline */}
          <div className={`mb-12 transition-all duration-700 delay-150 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <h2 className="text-4xl xl:text-5xl font-bold text-ink leading-tight mb-4">
              Manage your leads with
              <span className="text-gradient"> precision</span>
            </h2>
            <p className="text-lg text-ink-muted max-w-lg leading-relaxed">
              Enterprise-grade CRM for tracking businesses, logging calls, and converting leads into customers.
            </p>
          </div>

          {/* Stats */}
          <div className={`grid grid-cols-3 gap-6 transition-all duration-700 delay-300 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            {stats.map((stat, index) => {
              const colorClasses = {
                cyan: 'bg-cyan-500/10 text-cyan-500',
                green: 'bg-emerald-500/10 text-emerald-500',
                purple: 'bg-purple-500/10 text-purple-500',
              };
              return (
                <div 
                  key={stat.label} 
                  className="card-hover p-5"
                  style={{ animationDelay: `${(index + 1) * 100}ms` }}
                >
                  <div className={`w-10 h-10 rounded-xl ${colorClasses[stat.color as keyof typeof colorClasses]} flex items-center justify-center mb-3`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <div className="text-2xl font-bold text-ink">
                    <AnimatedCounter target={stat.value} />
                    {stat.value > 1000 && '+'}
                  </div>
                  <div className="text-sm text-ink-faint">{stat.label}</div>
                </div>
              );
            })}
          </div>

          {/* Feature highlights */}
          <div className={`mt-12 flex items-center gap-6 transition-all duration-700 delay-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            {['Real-time Analytics', 'Team Collaboration', 'Audit Logging'].map((feature) => (
              <div key={feature} className="flex items-center gap-2 text-sm text-ink-muted">
                <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                {feature}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-surface to-transparent" />
      </div>

      {/* Right Panel — Login Form */}
      <div className="flex-1 flex items-center justify-center p-8 lg:p-16">
        <div className={`w-full max-w-md transition-all duration-700 delay-200 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-10">
            <div className="inline-flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-accent flex items-center justify-center">
                <Zap className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold text-ink">{t('app.name')}</span>
            </div>
          </div>

          {/* Login Card */}
          <div className="card p-8 lg:p-10 relative overflow-hidden">
            {/* Card glow */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-accent/5 rounded-full blur-3xl" />
            
            <div className="relative">
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-ink mb-2">{t('auth.welcomeBack')}</h2>
                <p className="text-ink-muted">{t('auth.enterCredentials')}</p>
              </div>

              {error && (
                <div className="mb-6 bg-danger-muted border border-danger/20 text-danger text-sm rounded-xl px-4 py-3 flex items-center gap-3 animate-scale-in">
                  <div className="w-8 h-8 rounded-lg bg-danger/10 flex items-center justify-center flex-shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email field */}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-ink mb-2">
                    {t('auth.email')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="input pl-12"
                      placeholder="you@company.com"
                    />
                  </div>
                </div>

                {/* Password field */}
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-ink mb-2">
                    {t('auth.password')}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-faint" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="input pl-12 pr-12"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Remember me & forgot */}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-surface-border bg-surface-sunken text-accent focus:ring-accent"
                    />
                    <span className="text-sm text-ink-muted">{t('auth.rememberMe')}</span>
                  </label>
                  <button type="button" className="text-sm text-accent hover:text-accent-hover transition-colors">
                    {t('auth.forgotPassword')}
                  </button>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full py-3 group"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      {t('auth.signingIn')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      {t('auth.signIn')}
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </span>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-4 my-8">
                <div className="flex-1 h-px bg-surface-border" />
                <span className="text-xs text-ink-faint uppercase tracking-wider">or</span>
                <div className="flex-1 h-px bg-surface-border" />
              </div>

              {/* Contact admin */}
              <div className="text-center">
                <p className="text-sm text-ink-muted">
                  {t('auth.noAccount')}{' '}
                  <button className="text-accent hover:text-accent-hover font-medium transition-colors">
                    {t('auth.contactAdmin')}
                  </button>
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-ink-faint text-xs mt-8">
            Limitlesse Med CRM v1.0 — Secure enterprise lead management
          </p>
        </div>
      </div>
    </div>
  );
}
