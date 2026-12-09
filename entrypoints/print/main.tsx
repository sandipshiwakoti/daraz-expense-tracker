import { createRoot } from 'react-dom/client';
import '@/assets/theme.css';
import './print.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
