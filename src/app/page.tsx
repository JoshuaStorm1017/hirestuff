import Link from 'next/link';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';

export default async function HomePage() {
  const session = await getSession();
  if (session) redirect('/dashboard');

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-brand-50 to-white px-4 text-center">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white font-bold text-2xl mb-5">
        H
      </div>
      <h1 className="text-3xl font-bold text-slate-900">HireStuff</h1>
      <p className="mt-2 max-w-md text-slate-600">
        Self-hosted applicant tracking system and hiring pipeline. Unlimited jobs, unlimited
        candidates, your data in one SQLite file you own forever.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/careers" className="btn-primary">
          View open positions
        </Link>
        <Link href="/login" className="btn-secondary">
          Staff sign in
        </Link>
      </div>
    </div>
  );
}
