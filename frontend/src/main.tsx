import '@fontsource-variable/hanken-grotesk/index.css';
import '@fontsource-variable/jost/index.css';
import './styles/base.css';
import './styles/museum.css';
import './styles/panels.css';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('Missing root element');
createRoot(root).render(<App />);
