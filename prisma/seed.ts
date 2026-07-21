/**
 * Realistic demo data for HireStuff. Run with `npm run db:seed`.
 * Wipes existing rows first so the seed is safely re-runnable.
 *
 * Demo login (all roles share the same password for convenience):
 *   admin@hirestuff.example        — Admin
 *   recruiter@hirestuff.example    — Recruiter
 *   manager@hirestuff.example      — Hiring Manager
 *   manager2@hirestuff.example     — Hiring Manager
 *   interviewer@hirestuff.example  — Interviewer
 *   interviewer2@hirestuff.example — Interviewer
 *   Password: Password123!
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { slugify } from '../src/lib/slug';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Password123!';

const STAGE_TEMPLATE = [
  { name: 'Applied', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Screen', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Phone Interview', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Onsite', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Offer', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Hired', isTerminalHired: true, isTerminalRejected: false },
];

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

const FIRST_NAMES = [
  'Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Jamie', 'Avery', 'Quinn', 'Reese',
  'Skyler', 'Rowan', 'Emerson', 'Dakota', 'Hayden', 'Peyton', 'Kendall', 'Sawyer', 'Blake', 'Charlie',
  'Drew', 'Elliot', 'Frankie', 'Harper', 'Indigo', 'Jules', 'Kai', 'Lane', 'Micah', 'Noel',
  'Ollie', 'Parker', 'River', 'Sage', 'Tatum', 'Val', 'Wren', 'Zion', 'Bailey', 'Corey',
];
const LAST_NAMES = [
  'Nguyen', 'Patel', 'Garcia', 'Kim', 'Johnson', 'Smith', 'Chen', 'Martinez', 'Brown', 'Davis',
  'Lopez', 'Wilson', 'Anderson', 'Taylor', 'Moore', 'Thomas', 'Jackson', 'White', 'Harris', 'Clark',
  'Lewis', 'Young', 'Walker', 'Hall', 'Allen', 'King', 'Wright', 'Scott', 'Green', 'Baker',
];

function candidateName(seed: number): string {
  return `${pick(FIRST_NAMES, seed)} ${pick(LAST_NAMES, seed * 7 + 3)}`;
}

async function clearAll() {
  await prisma.auditLog.deleteMany();
  await prisma.note.deleteMany();
  await prisma.scorecard.deleteMany();
  await prisma.interviewPanelist.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.stageHistory.deleteMany();
  await prisma.screeningAnswer.deleteMany();
  await prisma.application.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.screeningQuestion.deleteMany();
  await prisma.scorecardTemplate.deleteMany();
  await prisma.pipelineStage.deleteMany();
  await prisma.job.deleteMany();
  await prisma.offerTemplate.deleteMany();
  await prisma.rejectionTemplate.deleteMany();
  await prisma.department.deleteMany();
  await prisma.user.deleteMany();
  await prisma.workspace.deleteMany();
}

async function main() {
  console.log('Seeding HireStuff demo data...');
  await clearAll();

  const workspace = await prisma.workspace.create({
    data: { name: 'HireStuff Demo Co.', careersSlug: 'hirestuff-demo', brandColor: '#3a6fff' },
  });

  const [eng, design, sales, people] = await Promise.all([
    prisma.department.create({ data: { name: 'Engineering' } }),
    prisma.department.create({ data: { name: 'Design' } }),
    prisma.department.create({ data: { name: 'Sales' } }),
    prisma.department.create({ data: { name: 'People Ops' } }),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const [admin, recruiter, recruiter2, manager, manager2, interviewer, interviewer2] = await Promise.all([
    prisma.user.create({ data: { name: 'Ava Admin', email: 'admin@hirestuff.example', role: 'admin', passwordHash } }),
    prisma.user.create({ data: { name: 'Riley Recruiter', email: 'recruiter@hirestuff.example', role: 'recruiter', passwordHash } }),
    prisma.user.create({ data: { name: 'Jordan Sourcer', email: 'recruiter2@hirestuff.example', role: 'recruiter', passwordHash } }),
    prisma.user.create({ data: { name: 'Morgan Manager', email: 'manager@hirestuff.example', role: 'hiring_manager', passwordHash } }),
    prisma.user.create({ data: { name: 'Taylor Lead', email: 'manager2@hirestuff.example', role: 'hiring_manager', passwordHash } }),
    prisma.user.create({ data: { name: 'Ivy Interviewer', email: 'interviewer@hirestuff.example', role: 'interviewer', passwordHash } }),
    prisma.user.create({ data: { name: 'Sam Reviewer', email: 'interviewer2@hirestuff.example', role: 'interviewer', passwordHash } }),
  ]);

  const defaultScorecardTemplate = await prisma.scorecardTemplate.create({
    data: {
      name: 'General interview',
      isDefault: true,
      competencies: JSON.stringify([
        { name: 'Communication', description: 'Explains ideas clearly and listens well.' },
        { name: 'Problem solving', description: 'Breaks down ambiguous problems methodically.' },
        { name: 'Role expertise', description: 'Depth of skill relevant to the role.' },
        { name: 'Culture add', description: 'Brings a valuable, complementary perspective.' },
      ]),
    },
  });

  const offerTemplate = await prisma.offerTemplate.create({
    data: {
      name: 'Standard full-time offer',
      bodyTemplate:
        'Dear {{candidate_name}},\n\nWe\'re excited to offer you the {{job_title}} position at {{workspace_name}}.\n\nBase salary: {{base_salary}}\nBonus: {{bonus}}\nEquity: {{equity}}\nStart date: {{start_date}}\n\nWelcome to the team!\n\n{{hiring_manager_name}}',
    },
  });

  const rejectionTemplate = await prisma.rejectionTemplate.create({
    data: {
      name: 'Standard rejection',
      bodyTemplate:
        'Dear {{candidate_name}},\n\nThank you for taking the time to apply for the {{job_title}} role at {{workspace_name}}. After careful consideration, we\'ve decided to move forward with other candidates at this time.\n\nWe appreciate your interest and wish you the best in your search.\n\nThe {{workspace_name}} Team',
    },
  });

  interface JobSpec {
    title: string;
    departmentId: string;
    location: string;
    employmentType: 'full_time' | 'part_time' | 'contract' | 'intern';
    seniority: string;
    salaryMin: number;
    salaryMax: number;
    hiringManagerId: string;
    status: 'draft' | 'open' | 'on_hold' | 'closed' | 'filled';
    isPublic: boolean;
    description: string;
    createdDaysAgo: number;
    closedDaysAgo?: number;
  }

  async function createJob(spec: JobSpec) {
    const publicSlug = slugify(spec.title) + '-' + Math.random().toString(36).slice(2, 6);
    const job = await prisma.job.create({
      data: {
        title: spec.title,
        departmentId: spec.departmentId,
        location: spec.location,
        employmentType: spec.employmentType,
        seniority: spec.seniority,
        salaryMin: spec.salaryMin,
        salaryMax: spec.salaryMax,
        headcountOpen: 1,
        hiringManagerId: spec.hiringManagerId,
        status: spec.status,
        isPublic: spec.isPublic,
        description: spec.description,
        publicSlug,
        createdAt: daysAgo(spec.createdDaysAgo),
        closedAt: spec.closedDaysAgo !== undefined ? daysAgo(spec.closedDaysAgo) : null,
        stages: { create: STAGE_TEMPLATE.map((s, i) => ({ ...s, orderIndex: i })) },
        screeningQuestions: {
          create: [
            { questionText: 'Are you authorized to work in this country without sponsorship?', questionType: 'yesno', required: true, orderIndex: 0 },
            { questionText: 'How many years of relevant experience do you have?', questionType: 'text', required: true, orderIndex: 1 },
            {
              questionText: 'How did you hear about us?',
              questionType: 'multiple_choice',
              options: JSON.stringify(['Job board', 'Referral', 'Company website', 'Social media', 'Other']),
              required: false,
              orderIndex: 2,
            },
          ],
        },
      },
      include: { stages: { orderBy: { orderIndex: 'asc' } }, screeningQuestions: true },
    });
    return job;
  }

  const backendJob = await createJob({
    title: 'Senior Backend Engineer',
    departmentId: eng.id,
    location: 'Remote (US)',
    employmentType: 'full_time',
    seniority: 'Senior',
    salaryMin: 150000,
    salaryMax: 190000,
    hiringManagerId: manager.id,
    status: 'open',
    isPublic: true,
    description:
      'We are looking for a Senior Backend Engineer to own core services powering our platform. You will design APIs, scale data stores, and mentor engineers.',
    createdDaysAgo: 52,
  });

  const designerJob = await createJob({
    title: 'Product Designer',
    departmentId: design.id,
    location: 'New York, NY',
    employmentType: 'full_time',
    seniority: 'Mid',
    salaryMin: 120000,
    salaryMax: 150000,
    hiringManagerId: manager2.id,
    status: 'open',
    isPublic: true,
    description:
      'Partner with product and engineering to design end-to-end experiences, from discovery through polished, shipped UI.',
    createdDaysAgo: 40,
  });

  const sdrJob = await createJob({
    title: 'Sales Development Representative',
    departmentId: sales.id,
    location: 'Austin, TX',
    employmentType: 'full_time',
    seniority: 'Junior',
    salaryMin: 55000,
    salaryMax: 70000,
    hiringManagerId: manager.id,
    status: 'draft',
    isPublic: false,
    description: 'Generate and qualify pipeline for the sales team through outbound prospecting.',
    createdDaysAgo: 10,
  });

  const coordinatorJob = await createJob({
    title: 'Recruiting Coordinator',
    departmentId: people.id,
    location: 'Remote (US)',
    employmentType: 'full_time',
    seniority: 'Junior',
    salaryMin: 60000,
    salaryMax: 75000,
    hiringManagerId: manager2.id,
    status: 'on_hold',
    isPublic: false,
    description: 'Coordinate interview logistics and candidate experience across all open requisitions.',
    createdDaysAgo: 25,
  });

  const frontendJob = await createJob({
    title: 'Staff Frontend Engineer',
    departmentId: eng.id,
    location: 'Remote (US)',
    employmentType: 'full_time',
    seniority: 'Staff',
    salaryMin: 175000,
    salaryMax: 210000,
    hiringManagerId: manager.id,
    status: 'filled',
    isPublic: false,
    description: 'Lead frontend architecture decisions across our design system and core product surfaces.',
    createdDaysAgo: 95,
    closedDaysAgo: 12,
  });

  const aeJob = await createJob({
    title: 'Account Executive',
    departmentId: sales.id,
    location: 'Chicago, IL',
    employmentType: 'full_time',
    seniority: 'Senior',
    salaryMin: 110000,
    salaryMax: 140000,
    hiringManagerId: manager2.id,
    status: 'closed',
    isPublic: false,
    description: 'Own the full sales cycle for mid-market accounts.',
    createdDaysAgo: 70,
    closedDaysAgo: 20,
  });

  const SOURCES = ['careers_page', 'careers_page', 'careers_page', 'referral', 'sourced', 'import', 'manual'] as const;
  const TAG_POOL = ['strong-writer', 'x-faang', 'remote-ok', 'visa-sponsor-needed', 'internal-referral', 'fast-follow-up'];

  let seedCounter = 0;
  function nextSeed() {
    seedCounter += 1;
    return seedCounter;
  }

  async function addCandidate(params: {
    job: typeof backendJob;
    stageIndex: number;
    status: 'active' | 'rejected' | 'withdrawn' | 'hired';
    appliedDaysAgo: number;
    rating?: number;
    rejectionReason?: string;
    referredByUserId?: string;
  }) {
    const seed = nextSeed();
    const name = candidateName(seed);
    const email = `${name.toLowerCase().replace(/\s+/g, '.')}${seed}@example.com`;
    const source = params.referredByUserId ? 'referral' : pick([...SOURCES], seed);
    const stage = params.job.stages[params.stageIndex];

    const candidate = await prisma.candidate.create({
      data: {
        name,
        email,
        phone: `555-01${String(seed).padStart(2, '0')}`,
        linkedinUrl: `https://linkedin.com/in/${name.toLowerCase().replace(/\s+/g, '-')}`,
        source,
        referredByUserId: params.referredByUserId,
        createdAt: daysAgo(params.appliedDaysAgo),
      },
    });

    const tags = [pick(TAG_POOL, seed), pick(TAG_POOL, seed * 3)].filter((v, i, arr) => arr.indexOf(v) === i);

    const application = await prisma.application.create({
      data: {
        candidateId: candidate.id,
        jobId: params.job.id,
        currentStageId: stage.id,
        status: params.status,
        rating: params.rating,
        tags: JSON.stringify(tags),
        rejectionReason: params.rejectionReason,
        appliedAt: daysAgo(params.appliedDaysAgo),
      },
    });

    // Stage history: walk from Applied up through the target stage.
    let prevStageId: string | null = null;
    const moveSpacingDays = Math.max(1, Math.floor(params.appliedDaysAgo / (params.stageIndex + 2)));
    for (let i = 0; i <= params.stageIndex; i++) {
      await prisma.stageHistory.create({
        data: {
          applicationId: application.id,
          fromStageId: prevStageId,
          toStageId: params.job.stages[i].id,
          movedByUserId: pick([recruiter.id, recruiter2.id, manager.id, manager2.id], seed + i),
          movedAt: daysAgo(params.appliedDaysAgo - i * moveSpacingDays),
        },
      });
      prevStageId = params.job.stages[i].id;
    }

    // Screening answers
    for (const q of params.job.screeningQuestions) {
      let answerText = 'Yes';
      if (q.questionType === 'text') answerText = `${1 + (seed % 8)} years`;
      if (q.questionType === 'multiple_choice') {
        const opts: string[] = JSON.parse(q.options ?? '[]');
        answerText = pick(opts, seed);
      }
      await prisma.screeningAnswer.create({
        data: { applicationId: application.id, questionId: q.id, answerText },
      });
    }

    return { candidate, application };
  }

  // --- Senior Backend Engineer: 12 candidates ---
  const backendCandidates = [] as Awaited<ReturnType<typeof addCandidate>>[];
  for (let i = 0; i < 3; i++) backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 0, status: 'active', appliedDaysAgo: 4 + i * 2 }));
  for (let i = 0; i < 2; i++) backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 1, status: 'active', appliedDaysAgo: 10 + i * 3, rating: 3 }));
  for (let i = 0; i < 2; i++) backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 2, status: 'active', appliedDaysAgo: 16 + i * 2, rating: 4 }));
  for (let i = 0; i < 2; i++) backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 3, status: 'active', appliedDaysAgo: 22 + i * 3, rating: 4 }));
  backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 4, status: 'active', appliedDaysAgo: 30, rating: 5 }));
  backendCandidates.push(await addCandidate({ job: backendJob, stageIndex: 5, status: 'hired', appliedDaysAgo: 45, rating: 5 }));
  backendCandidates.push(
    await addCandidate({
      job: backendJob,
      stageIndex: 1,
      status: 'rejected',
      appliedDaysAgo: 18,
      rejectionReason: 'Not enough distributed-systems depth for the senior bar at this time.',
    })
  );

  // --- Product Designer: 10 candidates ---
  const designerCandidates = [] as Awaited<ReturnType<typeof addCandidate>>[];
  for (let i = 0; i < 3; i++) designerCandidates.push(await addCandidate({ job: designerJob, stageIndex: 0, status: 'active', appliedDaysAgo: 3 + i * 2 }));
  for (let i = 0; i < 2; i++) designerCandidates.push(await addCandidate({ job: designerJob, stageIndex: 1, status: 'active', appliedDaysAgo: 9 + i * 2, rating: 3 }));
  for (let i = 0; i < 2; i++) designerCandidates.push(await addCandidate({ job: designerJob, stageIndex: 2, status: 'active', appliedDaysAgo: 14 + i * 3, rating: 4 }));
  designerCandidates.push(await addCandidate({ job: designerJob, stageIndex: 3, status: 'active', appliedDaysAgo: 20, rating: 4 }));
  designerCandidates.push(await addCandidate({ job: designerJob, stageIndex: 4, status: 'active', appliedDaysAgo: 26, rating: 5, referredByUserId: manager2.id }));
  designerCandidates.push(
    await addCandidate({
      job: designerJob,
      stageIndex: 2,
      status: 'rejected',
      appliedDaysAgo: 17,
      rejectionReason: 'Portfolio strong but limited experience with 0-to-1 product design.',
    })
  );

  // --- Sales Development Rep (draft, not public): 4 candidates ---
  await addCandidate({ job: sdrJob, stageIndex: 0, status: 'active', appliedDaysAgo: 2 });
  await addCandidate({ job: sdrJob, stageIndex: 0, status: 'active', appliedDaysAgo: 5 });
  await addCandidate({ job: sdrJob, stageIndex: 1, status: 'active', appliedDaysAgo: 8, rating: 3 });
  await addCandidate({ job: sdrJob, stageIndex: 0, status: 'rejected', appliedDaysAgo: 6, rejectionReason: 'Went with a candidate with closer industry experience.' });

  // --- Recruiting Coordinator (on_hold): 3 candidates ---
  await addCandidate({ job: coordinatorJob, stageIndex: 0, status: 'active', appliedDaysAgo: 12 });
  await addCandidate({ job: coordinatorJob, stageIndex: 0, status: 'active', appliedDaysAgo: 15 });
  await addCandidate({ job: coordinatorJob, stageIndex: 1, status: 'rejected', appliedDaysAgo: 20, rejectionReason: 'Role placed on hold before decision was made.' });

  // --- Staff Frontend Engineer (filled): 5 candidates including the hire ---
  const frontendHire = await addCandidate({ job: frontendJob, stageIndex: 5, status: 'hired', appliedDaysAgo: 90, rating: 5 });
  await addCandidate({ job: frontendJob, stageIndex: 3, status: 'rejected', appliedDaysAgo: 80, rejectionReason: 'Strong candidate — position filled by another finalist.' });
  await addCandidate({ job: frontendJob, stageIndex: 3, status: 'rejected', appliedDaysAgo: 78, rejectionReason: 'Strong candidate — position filled by another finalist.' });
  await addCandidate({ job: frontendJob, stageIndex: 2, status: 'rejected', appliedDaysAgo: 85, rejectionReason: 'Position filled by another finalist.' });
  await addCandidate({ job: frontendJob, stageIndex: 1, status: 'withdrawn', appliedDaysAgo: 88 });

  // --- Account Executive (closed without a fill): 4 candidates ---
  await addCandidate({ job: aeJob, stageIndex: 2, status: 'rejected', appliedDaysAgo: 55, rejectionReason: 'Requisition closed — budget reallocated.' });
  await addCandidate({ job: aeJob, stageIndex: 1, status: 'rejected', appliedDaysAgo: 50, rejectionReason: 'Requisition closed — budget reallocated.' });
  await addCandidate({ job: aeJob, stageIndex: 0, status: 'withdrawn', appliedDaysAgo: 45 });
  await addCandidate({ job: aeJob, stageIndex: 0, status: 'rejected', appliedDaysAgo: 48, rejectionReason: 'Requisition closed — budget reallocated.' });

  // --- Interviews + scorecards for candidates currently in interview stages ---
  const phonePanel = [interviewer.id, interviewer2.id];

  async function scheduleAndScoreInterview(params: {
    application: { id: string };
    stageId: string;
    type: 'phone' | 'video' | 'onsite';
    scheduledDaysAgo: number;
    status: 'scheduled' | 'completed';
    panelistIds: string[];
    createdByUserId: string;
  }) {
    const interview = await prisma.interview.create({
      data: {
        applicationId: params.application.id,
        stageId: params.stageId,
        type: params.type,
        scheduledAt: params.scheduledDaysAgo >= 0 ? daysAgo(params.scheduledDaysAgo) : new Date(Date.now() + Math.abs(params.scheduledDaysAgo) * 86400000),
        durationMinutes: params.type === 'onsite' ? 240 : 45,
        locationOrLink: params.type === 'onsite' ? 'Office — 4th floor' : 'https://meet.example.com/interview',
        status: params.status,
        createdByUserId: params.createdByUserId,
        panelists: { create: params.panelistIds.map((userId) => ({ userId })) },
      },
    });

    if (params.status === 'completed') {
      for (const [i, userId] of params.panelistIds.entries()) {
        const ratings: Record<string, number> = {
          Communication: 3 + (i % 2),
          'Problem solving': 3 + ((i + 1) % 2),
          'Role expertise': 3 + (i % 2),
          'Culture add': 4,
        };
        await prisma.scorecard.create({
          data: {
            interviewId: interview.id,
            panelistUserId: userId,
            templateId: defaultScorecardTemplate.id,
            recommendation: i === 0 ? 'yes' : 'strong_yes',
            competencyRatings: JSON.stringify(ratings),
            notes: 'Solid signal across the board; would move forward.',
          },
        });
      }
    }
    return interview;
  }

  // Backend: phone-interview stage candidates get a completed phone screen
  const backendPhoneCandidates = backendCandidates.filter((c) => true).slice(5, 7);
  for (const c of backendPhoneCandidates) {
    await scheduleAndScoreInterview({
      application: c.application,
      stageId: backendJob.stages[2].id,
      type: 'phone',
      scheduledDaysAgo: 12,
      status: 'completed',
      panelistIds: [interviewer.id],
      createdByUserId: recruiter.id,
    });
  }
  // Backend: onsite-stage candidates get an upcoming onsite panel
  const backendOnsiteCandidates = backendCandidates.slice(7, 9);
  for (const c of backendOnsiteCandidates) {
    await scheduleAndScoreInterview({
      application: c.application,
      stageId: backendJob.stages[3].id,
      type: 'onsite',
      scheduledDaysAgo: -3,
      status: 'scheduled',
      panelistIds: phonePanel,
      createdByUserId: recruiter.id,
    });
  }
  // Backend hire: full completed onsite loop in their history
  await scheduleAndScoreInterview({
    application: backendCandidates[10].application, // stageIndex 5 (hired)
    stageId: backendJob.stages[3].id,
    type: 'onsite',
    scheduledDaysAgo: 20,
    status: 'completed',
    panelistIds: [interviewer.id, interviewer2.id],
    createdByUserId: recruiter.id,
  });

  // Designer: phone + onsite interviews
  await scheduleAndScoreInterview({
    application: designerCandidates[5].application, // Phone Interview stage
    stageId: designerJob.stages[2].id,
    type: 'video',
    scheduledDaysAgo: 6,
    status: 'completed',
    panelistIds: [interviewer2.id],
    createdByUserId: recruiter2.id,
  });
  await scheduleAndScoreInterview({
    application: designerCandidates[7].application, // Onsite stage
    stageId: designerJob.stages[3].id,
    type: 'onsite',
    scheduledDaysAgo: -5,
    status: 'scheduled',
    panelistIds: phonePanel,
    createdByUserId: recruiter2.id,
  });

  // Frontend hire: historical completed onsite loop
  await scheduleAndScoreInterview({
    application: frontendHire.application,
    stageId: frontendJob.stages[3].id,
    type: 'onsite',
    scheduledDaysAgo: 30,
    status: 'completed',
    panelistIds: [interviewer.id, interviewer2.id, manager.id],
    createdByUserId: recruiter.id,
  });

  // --- Offer for the hired backend + frontend candidates ---
  await prisma.offer.create({
    data: {
      applicationId: backendCandidates[10].application.id,
      baseSalary: 178000,
      bonus: 15000,
      equity: '0.05%',
      startDate: daysAgo(-14),
      letterBody:
        'Dear candidate,\n\nWe are excited to offer you the Senior Backend Engineer position at HireStuff Demo Co. ...',
      status: 'accepted',
      createdByUserId: recruiter.id,
      decidedAt: daysAgo(10),
    },
  });
  await prisma.offer.create({
    data: {
      applicationId: frontendHire.application.id,
      baseSalary: 195000,
      bonus: 20000,
      equity: '0.15%',
      startDate: daysAgo(5),
      letterBody:
        'Dear candidate,\n\nWe are excited to offer you the Staff Frontend Engineer position at HireStuff Demo Co. ...',
      status: 'accepted',
      createdByUserId: recruiter.id,
      decidedAt: daysAgo(14),
    },
  });

  // --- Notes on a couple of applications ---
  await prisma.note.create({
    data: {
      applicationId: backendCandidates[0].application.id,
      authorUserId: recruiter.id,
      body: 'Reached out on LinkedIn before they applied — warm lead, very responsive.',
    },
  });
  await prisma.note.create({
    data: {
      applicationId: designerCandidates[0].application.id,
      authorUserId: manager2.id,
      body: 'Portfolio has a great case study on our exact onboarding problem — fast-track the screen.',
    },
  });

  // --- A little audit history for the admin dashboard ---
  await prisma.auditLog.create({
    data: { actorUserId: admin.id, entityType: 'Workspace', entityId: workspace.id, action: 'seed', metadata: JSON.stringify({ note: 'Initial demo data seeded' }) },
  });

  console.log('Seed complete.');
  console.log('');
  console.log('Demo accounts (password: Password123!):');
  console.log('  admin@hirestuff.example        (Admin)');
  console.log('  recruiter@hirestuff.example    (Recruiter)');
  console.log('  recruiter2@hirestuff.example   (Recruiter)');
  console.log('  manager@hirestuff.example      (Hiring Manager)');
  console.log('  manager2@hirestuff.example     (Hiring Manager)');
  console.log('  interviewer@hirestuff.example  (Interviewer)');
  console.log('  interviewer2@hirestuff.example (Interviewer)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
