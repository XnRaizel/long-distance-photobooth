import { Link } from 'react-router';
import { Heading } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <Heading>Nothing here</Heading>
      <p className="mt-4 text-ink/70">This page doesn’t exist.</p>
      <Link to="/" className="mt-6 inline-block font-semibold uppercase tracking-wider underline underline-offset-4">
        Start a photo strip
      </Link>
    </div>
  );
}
