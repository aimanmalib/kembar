// The one entry file of the starter. It draws nothing: every component, stylesheet and state module comes after kickoff.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(<StrictMode />);
