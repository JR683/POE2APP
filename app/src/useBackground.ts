import { useEffect, useState } from 'react';
import { artForPanel, loadBackground, nextArt, saveBackground, upcomingArt } from './backgroundLib';
import type { BackgroundSettings } from './backgroundLib';

export interface BackgroundApi {
  settings: BackgroundSettings;
  shown: number;
  upcoming: number | null;
  update: (patch: Partial<BackgroundSettings>) => void;
  next: () => void;
  pick: (n: number) => void;
}

export function useBackground(panel: string): BackgroundApi {
  const [settings, setSettings] = useState<BackgroundSettings>(() => loadBackground());
  const [shown, setShown] = useState<number>(() => artForPanel(settings, panel, settings.fixed));
  const update = (patch: Partial<BackgroundSettings>) => {
    const n = { ...settings, ...patch };
    saveBackground(n);
    setSettings(n);
  };
  useEffect(() => {
    setShown((cur) => artForPanel(settings, panel, cur));
  }, [panel, settings.mode, settings.fixed]);
  useEffect(() => {
    if (!settings.on || settings.mode !== 'timer') return;
    const t = setInterval(() => setShown((cur) => nextArt(cur, settings.shuffle)), settings.seconds * 1000);
    return () => clearInterval(t);
  }, [settings.on, settings.mode, settings.seconds, settings.shuffle]);
  useEffect(() => {
    document.documentElement.dataset.bg = settings.on ? 'on' : 'off';
    document.documentElement.dataset.art = settings.strength;
  }, [settings.on, settings.strength]);
  const next = () => {
    const n = nextArt(shown, settings.shuffle);
    setShown(n);
    if (settings.mode === 'fixed') update({ fixed: n });
  };
  const pick = (n: number) => {
    setShown(n);
    update({ mode: 'fixed', fixed: n });
  };
  return { settings, shown, upcoming: upcomingArt(settings, panel, shown), update, next, pick };
}
