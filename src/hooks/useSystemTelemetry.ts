import { useEffect, useState } from 'react';
import { formatJarvisClock } from '../utils/codeSanitizer';

export interface SystemTelemetry {
  day: string;
  dateStr: string;
  timeStr: string;
  isOnline: boolean;
  batteryPct: number;
  batteryEstimated: boolean;
  batteryCharging: boolean;
  cpuPct: number;
  cpuCores: number;
  ramLabel: string;
  ramEstimated: boolean;
  netLabel: string;
  netEstimated: boolean;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
  downlink?: number;
}

export function useSystemTelemetry(): SystemTelemetry {
  const [now, setNow] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [batteryPct, setBatteryPct] = useState(92);
  const [batteryEstimated, setBatteryEstimated] = useState(true);
  const [batteryCharging, setBatteryCharging] = useState(true);
  const [cpuPct, setCpuPct] = useState(18);
  const [netInfo, setNetInfo] = useState<{ label: string; estimated: boolean }>({
    label: '24 Mbps est.',
    estimated: true,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
      setCpuPct((prev) => {
        const delta = Math.round((Math.random() - 0.48) * 6);
        return Math.min(68, Math.max(8, prev + delta));
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
      connection?: NetworkInformationLike;
    };

    let batteryRef: BatteryManagerLike | null = null;
    const syncBattery = () => {
      if (!batteryRef) return;
      setBatteryPct(Math.round(batteryRef.level * 100));
      setBatteryCharging(batteryRef.charging);
      setBatteryEstimated(false);
    };

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((batt) => {
          batteryRef = batt;
          syncBattery();
          batt.addEventListener('levelchange', syncBattery);
          batt.addEventListener('chargingchange', syncBattery);
        })
        .catch(() => {
          setBatteryEstimated(true);
        });
    }

    const syncNet = () => {
      if (nav.connection) {
        const dl = nav.connection.downlink;
        const type = nav.connection.effectiveType?.toUpperCase() || 'NET';
        if (typeof dl === 'number' && dl > 0) {
          setNetInfo({ label: `${dl.toFixed(1)} Mbps (${type})`, estimated: false });
          return;
        }
      }
      setNetInfo({ label: isOnline ? '24 Mbps est.' : '0 Mbps', estimated: true });
    };
    syncNet();
    nav.connection?.addEventListener('change', syncNet);

    return () => {
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', syncBattery);
        batteryRef.removeEventListener('chargingchange', syncBattery);
      }
      nav.connection?.removeEventListener('change', syncNet);
    };
  }, [isOnline]);

  const navWithMem = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number })
    : undefined;
  const deviceMemory = navWithMem?.deviceMemory;
  const cpuCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const { day, dateStr, timeStr } = formatJarvisClock(now);

  return {
    day,
    dateStr,
    timeStr,
    isOnline,
    batteryPct,
    batteryEstimated,
    batteryCharging,
    cpuPct,
    cpuCores,
    ramLabel: deviceMemory ? `${deviceMemory} GB` : '8 GB est.',
    ramEstimated: !deviceMemory,
    netLabel: isOnline ? netInfo.label : 'OFFLINE',
    netEstimated: netInfo.estimated,
  };
}
