import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileImage,
  Radio,
  RotateCw,
  ShieldAlert,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReferralStatus, ReferralUrgency } from '../../types/nhfr.ts';

export function StatusBadge({ status }: { status: ReferralStatus }) {
  const styles: Record<ReferralStatus, { label: string; cls: string }> = {
    BROADCASTING: {
      label: 'Broadcasting',
      cls: 'bg-[#FDF3E3] text-[#9A5508]',
    },
    ACCEPTED: {
      label: 'Accepted',
      cls: 'bg-[#E6F4ED] text-[#0E6B47]',
    },
    PATIENT_CHOICE_OPEN: {
      label: 'Patient choice open',
      cls: 'bg-[#EAEDFB] text-[#34429E]',
    },
    PATIENT_SELECTED: {
      label: 'Patient selected',
      cls: 'bg-[#EAEDFB] text-[#34429E]',
    },
    ATTENDED: {
      label: 'Attended',
      cls: 'bg-[#E6F4ED] text-[#0E6B47]',
    },
    CLOSED: {
      label: 'Closed',
      cls: 'bg-[#E6F4ED] text-[#0E6B47]',
    },
    EMERGENCY_BYPASS: {
      label: 'Emergency bypass',
      cls: 'bg-[#FCEBEC] text-[#A62626]',
    },
    CANCELLED: {
      label: 'Cancelled',
      cls: 'bg-[#EBF1EE] text-[#43524E]',
    },
  };

  const item = styles[status] ?? styles.BROADCASTING;
  const Icon =
    status === 'BROADCASTING'
      ? Radio
      : status === 'EMERGENCY_BYPASS'
        ? ShieldAlert
        : status === 'PATIENT_CHOICE_OPEN' || status === 'PATIENT_SELECTED'
          ? UserCheck
          : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {item.label}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: ReferralUrgency }) {
  if (urgency === 'EMERGENCY') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#FCEBEC] text-[#A62626] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        Emergency
      </span>
    );
  }
  if (urgency === 'URGENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#FDF3E3] text-[#9A5508] whitespace-nowrap shrink-0">
        <Clock className="w-3 h-3 shrink-0" />
        Urgent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#EBF1EE] text-[#43524E] whitespace-nowrap shrink-0">
      Routine
    </span>
  );
}

export function CountdownTimer({
  deadlineIso,
  onExpire,
  compact = false,
}: {
  deadlineIso: string;
  onExpire?: () => void;
  compact?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, new Date(deadlineIso).getTime() - Date.now()),
  );

  useEffect(() => {
    const target = new Date(deadlineIso).getTime();
    const update = () => {
      const diff = Math.max(0, target - Date.now());
      setRemainingMs(diff);
      if (diff === 0 && onExpire) {
        onExpire();
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [deadlineIso, onExpire]);

  const totalSec = Math.floor(remainingMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const formatted =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <span
      className={`font-mono tabular-nums font-medium ${
        totalSec === 0
          ? 'text-[#A62626]'
          : totalSec < 120
            ? 'text-[#9A5508]'
            : 'text-[#111816]'
      } ${compact ? 'text-[12px]' : 'text-[14px]'}`}
    >
      {formatted}
    </span>
  );
}

export function PrescriptionLightbox({
  imageUrl,
  referralCode,
  onClose,
}: {
  imageUrl: string;
  referralCode: string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1312]/92 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Prescription image for ${referralCode}`}
    >
      <div className="flex items-center justify-between px-6 py-4 bg-[#111816] border-b border-white/10 text-white">
        <div className="flex items-center gap-3">
          <FileImage className="w-5 h-5 text-[#64B5AC]" />
          <span className="font-display font-medium text-sm">
            Prescription document · <span className="font-mono tabular-nums">{referralCode}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
            Zoom out
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            Zoom in
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Rotate
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white ml-2 transition-colors"
            aria-label="Close prescription viewer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-6">
        <img
          src={imageUrl}
          alt={`Clinical prescription for ${referralCode}`}
          referrerPolicy="no-referrer"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
          className="max-h-[82vh] max-w-full rounded-xl bg-white transition-transform duration-150"
        />
      </div>
    </div>
  );
}
