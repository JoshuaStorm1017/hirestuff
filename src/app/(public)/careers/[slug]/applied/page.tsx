import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';

export default async function ApplicationSubmittedPage({ params }: { params: { slug: string } }) {
  const job = await prisma.job.findUnique({ where: { publicSlug: params.slug } });
  if (!job) notFound();

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4">
      <div className="max-w-sm text-center">
        <div className="mx-auto h-14 w-14 rounded-full bg-green-100 flex items-center justify-center text-green-600 text-2xl mb-4">
          ✓
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Application received</h1>
        <p className="text-sm text-slate-500 mt-2">
          Thanks for applying to <strong>{job.title}</strong>. Our team will review your application and
          reach out if there's a match.
        </p>
        <Link href="/careers" className="btn-secondary mt-6 inline-flex">
          View more open positions
        </Link>
      </div>
    </div>
  );
}
