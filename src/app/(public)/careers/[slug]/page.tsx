import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { ApplyForm } from './apply-form';

const EMPLOYMENT_LABELS: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  intern: 'Intern',
};

export default async function JobPublicPage({ params }: { params: { slug: string } }) {
  const job = await prisma.job.findUnique({
    where: { publicSlug: params.slug },
    include: { department: true, screeningQuestions: { orderBy: { orderIndex: 'asc' } } },
  });

  if (!job || !job.isPublic || job.status !== 'open') notFound();

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <Link href="/careers" className="text-sm text-brand-600 hover:underline">
          ← All open positions
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 mt-3">{job.title}</h1>
        <p className="text-slate-500 mt-1">
          {job.department?.name ?? 'General'} · {job.location} · {EMPLOYMENT_LABELS[job.employmentType]}
          {job.salaryMin && job.salaryMax && (
            <> · ${job.salaryMin.toLocaleString()}–${job.salaryMax.toLocaleString()}</>
          )}
        </p>

        {job.description && (
          <div className="prose prose-sm max-w-none mt-6 whitespace-pre-wrap text-slate-700">{job.description}</div>
        )}

        <div className="card p-6 mt-8">
          <h2 className="font-semibold text-slate-900 mb-4">Apply for this role</h2>
          <ApplyForm jobSlug={job.publicSlug} questions={job.screeningQuestions} />
        </div>
      </div>
    </div>
  );
}
