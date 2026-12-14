import { useState, type FormEvent } from 'react';
import { ShieldCheck, Clock, MapPin, AppWindow, Eye, EyeOff, Globe } from 'lucide-react';
import { getCopy } from '../i18n';
import type { LanguageCode } from '../types';

interface AuthGateProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  onEmailAuth: (payload: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    fullName: string;
  }) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  signingIn: boolean;
  authError: string | null;
  authNotice: string | null;
}

export function AuthGate({
  lang,
  onToggleLang,
  onEmailAuth,
  onResetPassword,
  signingIn,
  authError,
  authNotice,
}: AuthGateProps) {
  const t = getCopy(lang);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const features = [
    { icon: Clock, title: t.featureTimeTitle, desc: t.featureTimeDesc },
    { icon: AppWindow, title: t.featureAppsTitle, desc: t.featureAppsDesc },
    { icon: MapPin, title: t.featureMapTitle, desc: t.featureMapDesc },
    { icon: Eye, title: t.featureLiveTitle, desc: t.featureLiveDesc },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onEmailAuth({
      mode,
      email: email.trim(),
      password,
      fullName: fullName.trim(),
    });
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t.brand}
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureTimeTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureAppsTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureMapTitle}
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              {t.featureLiveTitle}
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-4 h-4 text-teal-700" />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-10 px-6">
        <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-2.5 text-sm text-slate-600">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{t.brand} Family Console</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              {t.welcomeTitle}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {t.welcomeSubtitle}
            </p>

            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-md"
            >
              <div className="flex border-b border-slate-200 pb-2 gap-4">
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className={`text-sm font-semibold pb-1 border-b-2 transition-colors ${
                    mode === 'signin'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.signIn}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={`text-sm font-semibold pb-1 border-b-2 transition-colors ${
                    mode === 'signup'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.authCreateAccount}
                </button>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.authFullName}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ahmed"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.authEmail}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  dir="ltr"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.authPassword}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    dir="ltr"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute inset-y-0 end-2.5 flex items-center text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 leading-relaxed">
                  {authError}
                </div>
              )}

              {authNotice && (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 leading-relaxed">
                  {authNotice}
                </div>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                {signingIn
                  ? '...'
                  : mode === 'signin'
                    ? t.signIn
                    : t.authCreateAccount}
              </button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
                  className="text-teal-700 hover:underline font-medium"
                >
                  {mode === 'signin' ? t.authNeedAccount : t.authHaveAccount}
                </button>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => onResetPassword(email.trim())}
                    disabled={signingIn || !email.trim()}
                    className="text-slate-500 hover:text-slate-800 disabled:opacity-40"
                  >
                    {t.authForgotPassword}
                  </button>
                )}
              </div>
            </form>
          </div>

          <div id="features" className="lg:col-span-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="p-5 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 text-teal-700 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      {feat.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
