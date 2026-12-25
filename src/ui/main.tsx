import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { finishSignIn } from '../ynab/signIn';
import { App } from './App';
import './index.css';
import { PlanProvider } from './state/PlanProvider';

finishSignIn();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlanProvider>
      <App />
    </PlanProvider>
  </StrictMode>,
);
