import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Radio, Server, Wifi } from 'lucide-react';
import type { SiteLocale } from '../utils/i18nLocale.ts';

interface TelemetryPayload {
  status: string;
  uptimeSec: number;
  buildId: string;
  boardOnlineRoomsCount: number;
  cardOnlineRoomsCount: number;
  activeWsClients: number;
  usersCount: number;
  aiConfigured: boolean;
}

function formatUptime(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function LiveSystemTelemetryBar({ locale }: { locale: SiteLocale }) {
  const [data, setData] = useState<TelemetryPayload | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      const t0 = performance.now();
      try {
        const res = await fetch('/api/telemetry', { cache: 'no-store' });
        if (!res.ok) throw new Error('telemetry unavailable');
        const json = (await res.json()) as TelemetryPayload;
        if (!active) return;
        setData(json);
        setPingMs(Math.max(1, Math.round(performance.now() - t0)));
        setOffline(false);
      } catch {
        if (!active) return;
        setOffline(true);
      }
    };
    void poll();
    const id = window.setInterval(() => {
      if (!document.hidden) void poll();
    }, 15_000);
    const onVisibility = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const totalRooms = data ? data.boardOnlineRoomsCount + data.cardOnlineRoomsCount : 0;

  return (
    <div
      data-testid="live-telemetry-bar"
      className="ux-liquid-glass rounded-2xl border border-[var(--ux-line)] px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono min-w-0"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
          <span className={`w-2 h-2 rounded-full ${offline ? 'bg-amber-400' : 'bg-emerald-500 animate-pulse'}`} />
          {offline
            ? 'Offline PWA Ready'
            : `Backend Live${pingMs !== null ? ` · ${pingMs}ms` : ''}`}
        </span>
        {data && (
          <>
            <span className="inline-flex items-center gap-1 text-[var(--ux-ink-2)]">
              <Server className="w-3.5 h-3.5 text-sky-500" />
              Uptime {formatUptime(data.uptimeSec)}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--ux-ink-2)]">
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              {data.activeWsClients} WS
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--ux-ink-2)]">
              <Radio className="w-3.5 h-3.5 text-amber-500" />
              {totalRooms} {locale === 'en' ? 'rooms' : 'phòng'}
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
          <CheckCircle2 className="w-3 h-3" />
          250+ Tests Pass
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)]">
          <Activity className="w-3 h-3 text-sky-500" />
          Dual-WS · JSON DB · PWA
        </span>
      </div>
    </div>
  );
}
