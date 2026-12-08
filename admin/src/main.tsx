import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { supabase } from './live/api';
import { Gate } from './live/Gate';
import './styles.css';

// With a project configured, staff sign in. Without one, this is the sample-data demo.
createRoot(document.getElementById('root')!).render(<React.StrictMode>{supabase ? <Gate /> : <App />}</React.StrictMode>);
