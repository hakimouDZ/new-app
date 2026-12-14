import { useState } from 'react';
import { Check, Copy, Download, KeyRound, Smartphone, X } from 'lucide-react';
import type { ChildDevice, LanguageCode } from '../types';

const FIXED_DEBUG_SHA1 = 'C1:BD:BC:B0:F8:AE:23:66:43:DB:D4:47:8F:1F:B7:A6:7B:CC:B3:B9';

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
  const [copiedSha, setCopiedSha] = useState(false);
  if (!open) return null;
  const isAr = lang === 'ar';

  const handleCopySha = async () => {
    try {
      await navigator.clipboard.writeText(FIXED_DEBUG_SHA1);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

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

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-950">
                {isAr
                  ? 'بصمة التوقيع الثابتة (SHA-1) لإصلاح خطأ الدخول 10:'
                  : 'Fixed Signing SHA-1 (Required for Google Sign-In / fixes Error 10):'}
              </span>
              <button
                type="button"
                onClick={handleCopySha}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-900 bg-white border border-amber-300 rounded hover:bg-amber-100"
              >
                {copiedSha ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedSha ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
              </button>
            </div>
            <p className="font-mono text-[11px] text-amber-900 break-all select-all" dir="ltr">
              {FIXED_DEBUG_SHA1}
            </p>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
            <li>
              {isAr
                ? 'ارفع التحديثات إلى GitHub ثم أعد بناء وتحميل ملفي APK من تبويب Actions -> Artifacts.'
                : 'Push updates to GitHub, then run "Build SafeNest Parent & Child APKs" and download both APKs from Artifacts.'}
            </li>
            <li>
              {isAr
                ? 'في Firebase Console لمشروع serious-tiger-9f6vf، افتح إعدادات المشروع وأضف تطبيقي أندرويد: com.safenest.parent و com.safenest.child.'
                : 'In Firebase Console (serious-tiger-9f6vf) -> Project Settings, add two Android apps: com.safenest.parent and com.safenest.child.'}
            </li>
            <li>
              {isAr
                ? 'ألصق بصمة SHA-1 الثابتة أعلاه لكلا التطبيقين، ثم ثبّت ملفات APK الجديدة وجرب الدخول بحساب Google.'
                : 'Paste the fixed SHA-1 above into both Android apps in Firebase, then install the rebuilt APKs and sign in with Google.'}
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
