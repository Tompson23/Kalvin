import { Cloud, CloudOff, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import { useSession } from '../sync';

export function Avatar({ size = 36 }: { size?: number }) {
  const user = useSession((s) => s.user);
  const name = useStore((s) => s.settings.name) || user?.name || user?.email || 'K';
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  if (user?.photo)
    return <img className="avatar" src={user.photo} alt="" referrerPolicy="no-referrer" style={{ width: size, height: size }} />;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials || 'K'}
    </span>
  );
}

export function SyncBadge({ sync }: { sync: string }) {
  if (sync === 'offline') return <><CloudOff size={12} /> Offline — se sincronizează la reconectare</>;
  if (sync === 'pending' || sync === 'loading') return <><Loader2 size={12} className="spin" /> Se sincronizează…</>;
  if (sync === 'error') return <span style={{ color: 'var(--bad)' }}><CloudOff size={12} /> Eroare de sincronizare</span>;
  return <><Cloud size={12} /> Sincronizat</>;
}

