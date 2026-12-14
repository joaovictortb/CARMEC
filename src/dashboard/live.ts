import { useMemo } from 'react';
import { computeAlerts, healthScore, mechanicSummary, type VehicleAlert } from '../obd/insights';
import { useObd, type ObdState } from '../obd/store';
import { useDashboard } from './store';

export interface Live {
  s: ObdState;
  alerts: VehicleAlert[];
  health: number;
  summary: string;
}

/** Estado OBD ao vivo + avisos derivados, respeitando as preferências de alerta. */
export function useLive(): Live {
  const s = useObd((x) => x);
  const tempAlerts = useDashboard((x) => x.toggles.tempAlerts);
  const faultNotifications = useDashboard((x) => x.toggles.faultNotifications);
  const maintenanceAlerts = useDashboard((x) => x.toggles.maintenanceAlerts);
  return useMemo(() => {
    const alerts = computeAlerts(s, { tempAlerts, faultNotifications, maintenanceAlerts });
    return { s, alerts, health: healthScore(alerts), summary: mechanicSummary(s, alerts) };
  }, [s, tempAlerts, faultNotifications, maintenanceAlerts]);
}
