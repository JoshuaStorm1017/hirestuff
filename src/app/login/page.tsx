import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect('/dashboard');

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 text-white font-bold text-lg mb-3">
            H
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Sign in to HireStuff</h1>
          <p className="text-sm text-slate-500 mt-1">Your self-hosted hiring pipeline.</p>
        </div>
        <div className="card p-6">
          <LoginForm />
        </div>
        <p className="text-center text-xs text-slate-400 mt-4">
          Demo accounts — see README for seeded logins.
        </p>
      </div>
    </div>
  );
}
