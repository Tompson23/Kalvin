import { FormEvent, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User } from './icons';
import { authApi, authErrorMessage, cloudEnabled } from '../firebase';
import { KalvinOrb } from '../kalvin/KalvinOrb';
import { clearSessionError, setSessionUserName, useSession } from '../sync';

type Mode = 'signin' | 'signup' | 'reset';

export function AppleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M16.37 12.66c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.9c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.27z" />
    </svg>
  );
}

export function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function AuthScreen({ onIntro }: { onIntro?: () => void }) {
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<null | 'apple' | 'google' | 'email'>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const sessionError = useSession((s) => s.error);
  const shownError = error || (sessionError ? authErrorMessage({ code: sessionError }) : null);

  const run = async (kind: 'apple' | 'google' | 'email', fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    setInfo(null);
    clearSessionError();
    try {
      await fn();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'reset') {
      run('email', async () => {
        await authApi.resetPassword(email);
        setInfo('Ți-am trimis un email pentru resetarea parolei.');
        setMode('signin');
      });
    } else if (mode === 'signup') {
      run('email', async () => {
        await authApi.emailSignUp(name, email, password);
        if (name.trim()) setSessionUserName(name.trim());
      });
    } else {
      run('email', () => authApi.emailSignIn(email, password));
    }
  };

  return (
    <div className="auth">
      <div className="auth-art">
        <KalvinOrb state="normal" size={96} style={{ marginBottom: 22 }} />
        <h1 className="brand-word big">KALVIN</h1>
        <p>Taskuri, proiecte, obiective și obiceiuri — work și personal, sincronizate pe toate dispozitivele tale.</p>
        <ul className="auth-points">
          <li>Planifică ziua pe listă sau timeline</li>
          <li>Urmărește obiectivele în procente</li>
          <li>Statistici clare, pe mobil și desktop</li>
        </ul>
      </div>

      <div className="auth-card">
        <h2>{mode === 'signup' ? 'Creează cont' : mode === 'reset' ? 'Resetează parola' : 'Bine ai revenit'}</h2>
        <p className="muted small" style={{ margin: '4px 0 22px' }}>
          {mode === 'signup' ? 'Durează 10 secunde.' : mode === 'reset' ? 'Primești un link pe email.' : 'Intră în cont ca să-ți vezi planul.'}
        </p>

        {!cloudEnabled && (
          <div className="auth-msg error" style={{ marginBottom: 14 }}>
            Serverul de conturi nu e conectat încă — autentificarea va funcționa după configurarea Firebase.
          </div>
        )}
        {mode !== 'reset' && (
          <>
            <button className="btn block social apple" disabled={!!busy} onClick={() => run('apple', authApi.apple)}>
              {busy === 'apple' ? <Loader2 className="spin" size={18} /> : <AppleLogo />} Continuă cu Apple
            </button>
            <button className="btn block social google" disabled={!!busy} onClick={() => run('google', authApi.google)}>
              {busy === 'google' ? <Loader2 className="spin" size={18} /> : <GoogleLogo />} Continuă cu Google
            </button>
            <div className="divider"><span>sau cu email</span></div>
          </>
        )}

        <form onSubmit={submit} className="col" style={{ gap: 10 }}>
          {mode === 'signup' && (
            <label className="auth-field">
              <User size={17} />
              <input placeholder="Nume" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="auth-field">
            <Mail size={17} />
            <input type="email" placeholder="Email" autoComplete="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {mode !== 'reset' && (
            <label className="auth-field">
              <Lock size={17} />
              <input
                type={show ? 'text' : 'password'}
                placeholder="Parolă"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <button type="button" className="faint" onClick={() => setShow(!show)} aria-label="Arată parola">
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </label>
          )}

          {shownError && <div className="auth-msg error">{shownError}</div>}
          {info && <div className="auth-msg ok">{info}</div>}

          <button className="btn primary block" type="submit" disabled={!!busy} style={{ marginTop: 6 }}>
            {busy === 'email' ? <Loader2 className="spin" size={18} /> : null}
            {mode === 'signup' ? 'Creează cont' : mode === 'reset' ? 'Trimite link' : 'Intră în cont'}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="auth-links">
          {mode === 'signin' && (
            <>
              <button onClick={() => setMode('reset')}>Ai uitat parola?</button>
              <button onClick={() => setMode('signup')}>Nu ai cont? <b>Creează unul</b></button>
            </>
          )}
          {mode !== 'signin' && <button onClick={() => setMode('signin')}>← Înapoi la autentificare</button>}
          {onIntro && <button className="faint tiny" onClick={onIntro}>Vezi prezentarea aplicației</button>}
        </div>
      </div>
    </div>
  );
}

export function Splash() {
  return (
    <div className="splash">
      <KalvinOrb state="processing" size={110} />
    </div>
  );
}
