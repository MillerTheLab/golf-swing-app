import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { connectMemory } from './coach/memory';
import './ui/app.css';
createRoot(document.getElementById('root')!).render(<App />);
connectMemory();
