import '@fontsource-variable/wix-madefor-display/wght.css';
import '@fontsource-variable/wix-madefor-text/wght.css';
import { render } from 'preact';
import { App } from './App';
import { AccountRepo, type Host } from './data/account';
import { store } from './data/context';
import './styles.css';

const host = (window as { claude?: Host }).claude;
void store.start(host ? () => AccountRepo.open(host) : undefined);
render(<App />, document.getElementById('app')!);
