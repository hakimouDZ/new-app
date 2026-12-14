import { Download, KeyRound, Smartphone, X } from 'lucide-react';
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
              {isAr ? 'بناء ملفات APK عبر GitHub' : 'Build Parent & Child APKs on GitHub'}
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
              ? 'يحتوي المشروع على تطبيقين منفصلين لنظام أندرويد في مجلد android/ بالإضافة إلى سير عمل GitHub Actions جاهز لبناء ملفات APK تلقائياً.'
              : 'This repository includes two native Android Kotlin apps in android/ and a GitHub Actions workflow (.github/workflows/build-apks.yml) ready to compile both APKs.'}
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
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
            <li>
              {isAr
                ? 'ارفع الكود إلى مستودع GitHub ثم افتح تبويب Actions.'
                : 'Push this codebase to GitHub and open the Actions tab.'}
            </li>
            <li>
              {isAr
                ? 'شغّل سير العمل "Build SafeNest Parent & Child APKs" وحمّل ملفي APK من Artifacts.'
                : 'Run "Build SafeNest Parent & Child APKs" and download SafeNest-Parent-APK & SafeNest-Child-APK from Artifacts.'}
            </li>
            <li>
              {isAr
                ? 'للدخول بحساب Google على الهاتف الحقيقي، أضف حزم التطبيقين وبصمة SHA-1 في إعدادات Firebase.'
                : 'For Google Sign-In on physical devices, register com.safenest.parent & com.safenest.child with your SHA-1 fingerprint in Firebase Project Settings.'}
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
