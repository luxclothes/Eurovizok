import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { RV } from './components/Rv.jsx';

// Без цього класу блоки не ховаються до появи, тож без JS сайт теж читається
if (RV) document.documentElement.classList.add('js-rv');
createRoot(document.getElementById('root')).render(<App />);
