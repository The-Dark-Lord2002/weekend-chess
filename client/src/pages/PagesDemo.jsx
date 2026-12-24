import { Crown, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import Landing from './Landing';

export default function PagesDemo() {
  const { dark, toggle } = useTheme();
  return <>
    <header className="mx-auto max-w-6xl flex items-center justify-between p-4">
      <strong className="flex gap-2 text-royal-600 dark:text-royal-300"><Crown /> Weekend Chess League</strong>
      <button onClick={toggle} aria-label="Toggle theme">{dark ? <Sun /> : <Moon />}</button>
    </header>
    <main><Landing local /></main>
  </>;
}
