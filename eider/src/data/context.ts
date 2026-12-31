import { useEffect, useState } from 'preact/hooks';
import { Store, type State } from './store';

export const store = new Store();

export function useJournal(): State {
  const [s, set] = useState(store.state);
  useEffect(() => { set(store.state); return store.subscribe(() => set(store.state)); }, []);
  return s;
}
export const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
