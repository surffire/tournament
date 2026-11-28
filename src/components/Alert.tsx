import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';

export type AlertVariant =
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'light'
  | 'dark';

interface AlertProps {
  variant: AlertVariant;
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
  compact?: boolean;
}

const VARIANT_STYLES: Record<
  AlertVariant,
  {
    container: string;
    closeBtn: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  success: {
    container: 'bg-[#198754] border-[#146C43] text-white',
    closeBtn: 'text-white/85 hover:text-white hover:bg-black/15',
    icon: CheckCircle2,
  },
  danger: {
    container: 'bg-[#DC3545] border-[#B02A37] text-white',
    closeBtn: 'text-white/85 hover:text-white hover:bg-black/15',
    icon: XCircle,
  },
  warning: {
    container: 'bg-[#FFC107] border-[#E0A800] text-[#212529]',
    closeBtn: 'text-[#212529]/80 hover:text-[#212529] hover:bg-black/10',
    icon: AlertTriangle,
  },
  info: {
    container: 'bg-[#0DCAF0] border-[#0AA2C0] text-[#212529]',
    closeBtn: 'text-[#212529]/80 hover:text-[#212529] hover:bg-black/10',
    icon: Info,
  },
  light: {
    container: 'bg-[#F8F9FA] border-[#DEE2E6] text-[#212529]',
    closeBtn: 'text-[#212529]/70 hover:text-[#212529] hover:bg-black/5',
    icon: Info,
  },
  dark: {
    container: 'bg-[#212529] border-[#373B3E] text-white',
    closeBtn: 'text-white/80 hover:text-white hover:bg-white/10',
    icon: Info,
  },
};

export const Alert: React.FC<AlertProps> = ({
  variant,
  title,
  children,
  onClose,
  className = '',
  compact = false,
}) => {
  const styles = VARIANT_STYLES[variant];
  const Icon = styles.icon;
  const role = variant === 'danger' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`rounded-xl border ${styles.container} ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-sm'
      } flex items-start justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`${compact ? 'w-4 h-4 mt-0.5' : 'w-4.5 h-4.5 mt-0.5'} shrink-0`} />
        <div className="min-w-0 leading-snug">
          {title && <span className="font-bold mr-1.5">{title}</span>}
          <span className="font-medium">{children}</span>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 cursor-pointer transition-colors ${styles.closeBtn}`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
