import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '../../lib/i18n.tsx';

export function EmergencyTicker({
  topClass = 'top-[76px]',
  zClass = 'z-20',
}: {
  topClass?: string;
  zClass?: string;
}) {
  const { t } = useLanguage();
  const bannerText = t('ticker.text');

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky ${topClass} ${zClass} w-full bg-[#FCEBEC] border-b border-[#EFCFD2] text-[#7E1B1B]`}
    >
      <div className="max-w-[1240px] mx-auto px-4 lg:px-8 h-8 flex items-center gap-2.5 overflow-hidden">
        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#A62626] text-white text-[10px] font-semibold uppercase tracking-[0.06em]">
          <AlertTriangle className="w-3 h-3" />
          <span>{t('ticker.alert')}</span>
        </span>
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="emergency-ticker-track text-[12px] font-medium">
            <span>{bannerText}</span>
            <span className="md:hidden" aria-hidden="true">
              {bannerText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
