import '@presentation/styles/global.css';
import { createRoot } from 'react-dom/client';
import { Messenger } from '@presentation/components/messenger/Messenger';

createRoot(document.querySelector('#app') as HTMLElement).render(<Messenger />);
