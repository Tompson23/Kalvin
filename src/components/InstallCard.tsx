import { useMemo, useState } from 'react';
import { currentDevice, guides, hintFor, PLATFORM_LABEL, promptInstall, useInstall } from '../install';
import { nav } from '../ui';
import { CaretDown, Check, CheckCircle2, Download, Laptop, RefreshCw, Smartphone } from './icons';

/** „Descarcă aplicația” — în Setări / profil */
export function InstallCard() {
  const { canPrompt, standalone, installed } = useInstall();
  const dev = useMemo(() => currentDevice(), []);
  const all = useMemo(() => guides(), []);
  const mine = all.find((g) => g.id === (dev.platform === 'chromeos' ? 'linux' : dev.platform));
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const install = async () => {
    setBusy(true);
    const ok = await promptInstall();
    setBusy(false);
    if (ok) nav.toast('Kalvin a fost instalat 🎉');
  };

  return (
    <div className="field">
      <label>Aplicația Kalvin</label>
      <div className="inst">
        {standalone || installed ? (
          <div className="inst-top">
            <span className="inst-ico ok"><CheckCircle2 size={22} /></span>
            <div className="grow">
              <b>{standalone ? 'Folosești aplicația instalată' : 'Aplicația e instalată'}</b>
              <small>{standalone ? `Kalvin rulează ca aplicație pe ${PLATFORM_LABEL[dev.platform]}.` : 'O găsești printre aplicațiile tale. Poți închide tabul ăsta.'}</small>
            </div>
          </div>
        ) : (
          <>
            <div className="inst-top">
              <span className="inst-ico">{dev.platform === 'ios' || dev.platform === 'android' ? <Smartphone size={22} /> : <Laptop size={22} />}</span>
              <div className="grow">
                <b>Descarcă aplicația</b>
                <small>Pe ecranul principal sau în Dock / meniul Start, cu fereastra ei, fără bara browserului.</small>
              </div>
            </div>
            {canPrompt ? (
              <button className="btn primary block inst-cta" disabled={busy} onClick={install}>
                <Download size={18} /> Instalează pe {PLATFORM_LABEL[dev.platform]}
              </button>
            ) : (
              <div className="inst-hint">
                <b>Pe {PLATFORM_LABEL[dev.platform]}:</b> {hintFor(dev.platform, dev.browser)}
                {mine && dev.browser !== 'firefox' && (
                  <ol>{mine.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                )}
              </div>
            )}
          </>
        )}

        <div className="inst-sync">
          <RefreshCw size={15} />
          <span>Același cont peste tot: ce schimbi în aplicație apare instant în browser și pe celelalte dispozitive, și invers. Merge și offline, apoi se sincronizează singur.</span>
        </div>

        <div className="inst-sub">Pe alte dispozitive</div>
        {all.map((g) => (
          <div key={g.id} className={`inst-plat ${open === g.id ? 'open' : ''}`}>
            <button type="button" className="inst-plat-head" onClick={() => setOpen(open === g.id ? null : g.id)}>
              <span className="grow"><b>{g.title}</b><small>{g.sub}</small></span>
              {mine?.id === g.id && <span className="inst-here">acest dispozitiv</span>}
              <CaretDown size={16} className="inst-caret" />
            </button>
            {open === g.id && (
              <ol className="inst-steps">
                {g.steps.map((s) => <li key={s}><Check size={13} strokeWidth={3} /> <span>{s}</span></li>)}
              </ol>
            )}
          </div>
        ))}
        {dev.platform === 'ios' && !standalone && (
          <p className="inst-note">Pe iPhone, aplicația de pe ecranul principal e separată de Safari: te conectezi o dată în ea, cu același cont, și datele apar imediat.</p>
        )}
      </div>
    </div>
  );
}
