import { BedDouble, ClipboardList, NotebookText, Settings2, Sun } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { store, useJournal } from './data/context';
import { HabitDetail } from './screens/HabitDetail';
import { Habits } from './screens/Habits';
import { Onboarding } from './screens/Onboarding';
import { Preferences } from './screens/Preferences';
import { Review } from './screens/Review';
import { Sleep } from './screens/Sleep';
import { Today } from './screens/Today';
import { Toaster } from './ui/controls';
import { Mark } from './ui/Mark';

const NAV = [
  { id: 'today', label: 'Today', Icon: Sun }, { id: 'sleep', label: 'Sleep', Icon: BedDouble },
  { id: 'habits', label: 'Habits', Icon: ClipboardList }, { id: 'review', label: 'Review', Icon: NotebookText },
] as const;

export function App() {
  const s = useJournal();
  const [slow, setSlow] = useState(false);
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const on = () => { setHash(location.hash.slice(1)); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 10_000); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') store.tick(); };
    const timer = setInterval(store.tick, 30_000);
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); };
  }, []);
  useEffect(() => {
    const r = document.documentElement;
    if (s.settings.theme === 'auto') r.removeAttribute('data-choice'); else r.dataset.choice = s.settings.theme;
  }, [s.settings.theme]);

  if (s.phase === 'loading') return <div class="loading" role="status"><Mark size={52} /><p>{slow ? 'Still trying to reach your records. Check your connection.' : 'Opening your journal'}</p></div>;
  if (!s.settings.onboarded) return <><Onboarding /><Toaster /></>;

  const [page = '', ...rest] = hash.split('-');
  const arg = rest.join('-');
  const section = page === 'habit' ? 'habits' : page;
  const screen = page === 'sleep' ? <Sleep /> : page === 'habits' ? <Habits /> : page === 'habit' ? <HabitDetail key={arg} id={arg} />
    : page === 'review' ? <Review tab={arg === 'month' ? 'month' : arg === 'patterns' ? 'patterns' : 'week'} last={arg === 'last'} />
    : page === 'preferences' ? <Preferences /> : <Today />;
  const here = ['sleep', 'habits', 'review', 'preferences'].includes(section) ? section : 'today';
  return (
    <div class="shell">
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')!.focus(); }}>Skip to content</a>
      <nav class="nav" aria-label="Main">
        <a class="brand" href="#today" aria-label="Eider, Today"><Mark /><span>Eider</span></a>
        {NAV.map(({ id, label, Icon }) => <a key={id} href={`#${id}`} aria-current={here === id ? 'page' : undefined}><Icon size={22} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span></a>)}
        <a class="nav-prefs" href="#preferences" aria-current={here === 'preferences' ? 'page' : undefined}><Settings2 size={22} strokeWidth={1.8} aria-hidden="true" /><span>Preferences</span></a>
      </nav>
      <main id="main" tabIndex={-1}>
        {s.mode === 'example' && <div class="banner"><span>This is an example with invented records. Changes here aren’t kept.</span><button type="button" onClick={() => { store.leaveExample(); location.hash = ''; }}>Close the example</button></div>}
        {s.mode === 'memory' && <div class="banner warn" role="alert"><span>Eider can’t reach its storage, so anything you enter now will be lost when you close the page. Reload to try again, and check that you’re signed in and not browsing privately.</span></div>}
        {s.saveFailed && <div class="banner warn" role="alert"><span>Your latest changes couldn’t be saved. Keep this page open and check your connection.</span><button type="button" onClick={store.retrySave}>Try again</button></div>}
        {screen}
      </main>
      <Toaster />
    </div>
  );
}
