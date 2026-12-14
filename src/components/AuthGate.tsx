import { ShieldCheck, Clock, MapPin, AppWindow, Eye, Globe } from 'lucide-react';
import { getCopy } from '../i18n';
import type { LanguageCode } from '../types';

interface AuthGateProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  authError: string | null;
}

export function AuthGate({
  lang,
  onToggleLang,
  onSignIn,
  signingIn,
  authError,
}: AuthGateProps) {
  const t = getCopy(lang);
  const features = [
    { icon: Clock, title: t.featureTimeTitle, desc: t.featureTimeDesc },
    { icon: AppWindow, title: t.featureAppsTitle, desc: t.featureAppsDesc },
    { icon: MapPin, title: t.featureMapTitle, desc: t.featureMapDesc },
    { icon: Eye, title: t.featureLiveTitle, desc: t.featureLiveDesc },
  ];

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
              onClick={onSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-12 px-6">
        <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{t.brand} Family Console</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-medium underline-offset-4 hover:underline"
              >
                <Globe className="w-3.5 h-3.5" />
                {lang === 'en' ? 'العربية' : 'English'}
              </button>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              {t.welcomeTitle}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {t.welcomeSubtitle}
            </p>

            {authError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
                {authError}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                {signingIn ? '...' : t.continueWithGoogle}
              </button>
            </div>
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
