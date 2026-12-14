import { Download, KeyRound, Laptop, Smartphone, X } from 'lucide-react';
import type { ChildDevice, LanguageCode } from '../types';

interface AndroidApkGuideModalProps {
  lang: LanguageCode;
  open: boolean;
  onClose: () => void;
  activeChild: ChildDevice | null;
}

export function AndroidApkGuideModal({
  lang,
  open,
  onClose,
  activeChild,
}: AndroidApkGuideModalProps) {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Download className="w-5 h-5 text-teal-700" />
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {isAr ? 'بناء تطبيقات أندرويد وويندوز عبر GitHub' : 'Build Android APKs & Windows App on GitHub'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-slate-600">
          <p>
            {isAr
              ? 'يحتوي المشروع على تطبيقي أندرويد في android/ وتطبيق سطح مكتب لنظام Windows في windows/ مع ملفات GitHub Actions جاهزة للبناء تلقائياً.'
              : 'This repository includes two native Android Kotlin apps in android/, a Windows desktop app in windows/, and GitHub Actions workflows ready to compile them.'}
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg divide-y divide-slate-200">
            <div className="p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium text-slate-900">
                  {isAr ? 'تطبيق الأب (SafeNest Parent)' : 'Father Phone APK (SafeNest Parent)'}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-500">com.safenest.parent</span>
            </div>
            <div className="p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-700 shrink-0" />
                <span className="font-medium text-slate-900">
                  {isAr ? 'تطبيق الطفل (SafeNest Kids)' : 'Child Phone APK (SafeNest Kids)'}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-500">com.safenest.child</span>
            </div>
            <div className="p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-slate-700 shrink-0" />
                <span className="font-medium text-slate-900">
                  {isAr ? 'تطبيق ويندوز (SafeNest Parent.exe)' : 'Windows Desktop App (Setup & Portable .exe)'}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-500">windows-x64</span>
            </div>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
            <li>
              {isAr
                ? 'في Firebase Console لمشروع serious-tiger-9f6vf، افتح Authentication -> Sign-in method وقم بتفعيل خيار Email/Password.'
                : 'In Firebase Console (serious-tiger-9f6vf), open Authentication -> Sign-in method and enable Email/Password.'}
            </li>
            <li>
              {isAr
                ? 'ارفع التحديثات إلى GitHub ثم افتح تبويب Actions.'
                : 'Push updates to GitHub and open the Actions tab.'}
            </li>
            <li>
              {isAr
                ? 'شغّل "Build SafeNest Parent & Child APKs" للأندرويد أو "Build SafeNest Windows App" لتحميل ملف Windows (.exe).'
                : 'Run "Build SafeNest Parent & Child APKs" for Android, or "Build SafeNest Windows App" for Windows Setup & Portable .exe.'}
            </li>
          </ol>

          {activeChild && (
            <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-teal-900">
                <KeyRound className="w-4 h-4 text-teal-700 shrink-0" />
                <span>
                  {isAr
                    ? `رمز الاقتران لجهاز ${activeChild.name}:`
                    : `Pairing code for ${activeChild.name}:`}
                </span>
              </div>
              <span className="font-mono text-base font-bold tracking-widest text-teal-900 tabular-nums">
                {activeChild.pairingCode}
              </span>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            {isAr ? 'حسناً' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
