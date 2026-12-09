import { useEffect, useState } from 'react';
import { fetchLatestVersion, isNewerVersion } from './updateCheck';
import { APP_VERSION } from './version';

const CHECK_EVERY_MS = 10 * 60 * 1000;

export default function UpdateNotice() {
  const [latest, setLatest] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const found = await fetchLatestVersion();
      if (alive && found && isNewerVersion(found, APP_VERSION)) setLatest(found);
    };
    void check();
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!latest) return null;
  return (
    <div className="update-notice" role="status">
      <span>
        New version {latest} is available (you have {APP_VERSION}).
      </span>
      <button onClick={() => window.location.reload()}>Reload</button>
    </div>
  );
}
