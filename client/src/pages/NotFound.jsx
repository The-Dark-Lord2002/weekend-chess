import { Link } from 'react-router-dom';
import { Ghost } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center animate-fade-in">
      <Ghost size={56} className="mx-auto text-royal-400" />
      <h1 className="font-display text-4xl font-extrabold mt-6">404</h1>
      <p className="text-navy-500 dark:text-navy-400 mt-2">This square is empty. The page you're looking for doesn't exist.</p>
      <Link to="/" className="btn-primary mt-8 px-6 py-3 inline-flex">Back to home</Link>
    </div>
  );
}
