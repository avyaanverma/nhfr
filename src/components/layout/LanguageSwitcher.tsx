import { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, useLanguage } from '../../lib/i18n.tsx';

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const current = LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? LANGUAGE_OPTIONS[0];

  return (
    <div className={`relative shrink-0 ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t('shell.language')}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full border border-[#D7C7E1] bg-white text-[#62317B] hover:text-[#3A1C4A] hover:bg-[#F3ECF7] transition-colors inline-flex items-center gap-1.5 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-[#62317B]"
      >
        <Globe className="w-4 h-4 shrink-0" />
        <span>{current.shortLabel}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('shell.language')}
          className="absolute right-0 mt-2 w-[160px] bg-white border border-[#D7C7E1] rounded-2xl shadow-xl shadow-[#3A1C4A]/10 overflow-hidden z-50"
        >
          <div className="p-1.5 space-y-0.5">
            {LANGUAGE_OPTIONS.map((option) => {
              const active = option.code === lang;
              return (
                <button
                  key={option.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setLang(option.code);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-[13.5px] transition-colors ${
                    active
                      ? 'bg-[#F2E7F9] text-[#62317B] font-semibold'
                      : 'text-[#3A1C4A] hover:bg-[#F3ECF7]'
                  }`}
                >
                  <span>{option.nativeLabel}</span>
                  {active && <Check className="w-4 h-4 text-[#62317B] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
