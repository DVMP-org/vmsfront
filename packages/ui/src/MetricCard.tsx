import type { ReactNode } from "react";
import { InfoHint } from "./Form";
import { cn, renderIcon, type IconComponent } from "./utils";

export interface MetricCardProps {
  icon?: IconComponent;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  className,
}: MetricCardProps) {
  return (
    <div className={cn("vms-ui-metric-card", className)}>
      {Icon ? (
        <span className="vms-ui-metric-card__icon" aria-hidden="true">
          {renderIcon(Icon, "vms-ui-icon")}
        </span>
      ) : null}
      <div className="vms-ui-metric-card__content">
        <div className="vms-ui-metric-card__label-row">
          <span className="vms-ui-metric-card__label">{label}</span>
          {hint ? (
            <InfoHint content={hint} label={`About ${label}`} />
          ) : null}
        </div>
        <strong className="vms-ui-metric-card__value">{value}</strong>
      </div>
    </div>
  );
}
