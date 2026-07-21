'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertRole, ADMIN_ROLES } from '@/lib/rbac';
import { hashPassword } from '@/lib/password';
import { logAudit } from '@/lib/audit';

export interface AdminFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
}

// --- Users ---

const userSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('A valid email is required'),
  role: z.enum(['admin', 'recruiter', 'hiring_manager', 'interviewer']),
  password: z.string().min(8, 'Password must be at least 8 characters').optional().or(z.literal('')),
});

export async function createUserAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const raw = Object.fromEntries(formData.entries());
  const parsed = userSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }
  if (!parsed.data.password) {
    return { error: 'Please fix the errors below.', fieldErrors: { password: 'Password is required for a new user.' } };
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (existing) {
    return { error: 'Please fix the errors below.', fieldErrors: { email: 'A user with this email already exists.' } };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      passwordHash,
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'User',
    entityId: user.id,
    action: 'create',
    metadata: { email: user.email, role: user.role },
  });

  revalidatePath('/admin/users');
  return { success: `Created ${user.name}.` };
}

const updateUserSchema = z.object({
  name: z.string().min(1),
  role: z.enum(['admin', 'recruiter', 'hiring_manager', 'interviewer']),
  active: z.coerce.boolean().default(false),
});

export async function updateUserAction(userId: string, formData: FormData) {
  const session = await assertRole(ADMIN_ROLES);
  const parsed = updateUserSchema.parse(Object.fromEntries(formData.entries()));

  if (userId === session.userId && (parsed.role !== 'admin' || !parsed.active)) {
    throw new Error('You cannot remove your own admin access or deactivate yourself.');
  }

  await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.name, role: parsed.role, active: parsed.active },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'User',
    entityId: userId,
    action: 'update',
    metadata: { role: parsed.role, active: parsed.active },
  });

  revalidatePath('/admin/users');
}

export async function resetUserPasswordAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const userId = String(formData.get('userId') ?? '');
  const password = String(formData.get('password') ?? '');
  if (password.length < 8) {
    return { error: 'Please fix the errors below.', fieldErrors: { password: 'Password must be at least 8 characters.' } };
  }

  const passwordHash = await hashPassword(password);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'User',
    entityId: userId,
    action: 'reset_password',
  });

  revalidatePath('/admin/users');
  return { success: 'Password reset.' };
}

// --- Departments ---

export async function createDepartmentAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { error: 'Please fix the errors below.', fieldErrors: { name: 'Name is required.' } };

  const existing = await prisma.department.findUnique({ where: { name } });
  if (existing) return { error: 'Please fix the errors below.', fieldErrors: { name: 'A department with this name already exists.' } };

  const dept = await prisma.department.create({ data: { name } });
  await logAudit({ actorUserId: session.userId, entityType: 'Department', entityId: dept.id, action: 'create', metadata: { name } });

  revalidatePath('/admin/departments');
  return { success: `Created ${name}.` };
}

export async function deleteDepartmentAction(departmentId: string) {
  const session = await assertRole(ADMIN_ROLES);
  const inUse = await prisma.job.count({ where: { departmentId } });
  if (inUse > 0) {
    throw new Error('Cannot delete a department that has jobs assigned to it.');
  }
  await prisma.department.delete({ where: { id: departmentId } });
  await logAudit({ actorUserId: session.userId, entityType: 'Department', entityId: departmentId, action: 'delete' });
  revalidatePath('/admin/departments');
}

// --- Workspace settings ---

const workspaceSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  careersSlug: z.string().min(1, 'Careers URL slug is required'),
  brandColor: z.string().min(1),
  logoUrl: z.string().optional(),
});

export async function updateWorkspaceAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const raw = Object.fromEntries(formData.entries());
  const parsed = workspaceSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }

  const workspace = await prisma.workspace.findFirst();
  if (!workspace) return { error: 'No workspace record found.' };

  await prisma.workspace.update({
    where: { id: workspace.id },
    data: {
      name: parsed.data.name,
      careersSlug: parsed.data.careersSlug,
      brandColor: parsed.data.brandColor,
      logoUrl: parsed.data.logoUrl || null,
    },
  });

  await logAudit({ actorUserId: session.userId, entityType: 'Workspace', entityId: workspace.id, action: 'update' });

  revalidatePath('/admin');
  return { success: 'Workspace settings saved.' };
}

// --- Scorecard templates ---

const scorecardTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  competencies: z.string().min(1, 'At least one competency is required'),
  isDefault: z.coerce.boolean().default(false),
  jobId: z.string().optional(),
});

export async function createScorecardTemplateAction(
  _prev: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const raw = Object.fromEntries(formData.entries());
  const parsed = scorecardTemplateSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }

  const competencies = parsed.data.competencies
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split(':');
      return { name: name.trim(), description: rest.join(':').trim() };
    });

  if (competencies.length === 0) {
    return { error: 'Please fix the errors below.', fieldErrors: { competencies: 'At least one competency is required.' } };
  }

  const template = await prisma.scorecardTemplate.create({
    data: {
      name: parsed.data.name,
      competencies: JSON.stringify(competencies),
      isDefault: parsed.data.isDefault,
      jobId: parsed.data.jobId || null,
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'ScorecardTemplate',
    entityId: template.id,
    action: 'create',
    metadata: { name: template.name },
  });

  revalidatePath('/admin/templates/scorecards');
  return { success: `Created template "${template.name}".` };
}

export async function deleteScorecardTemplateAction(templateId: string) {
  const session = await assertRole(ADMIN_ROLES);
  const inUse = await prisma.scorecard.count({ where: { templateId } });
  if (inUse > 0) {
    throw new Error('Cannot delete a scorecard template that has submitted scorecards using it.');
  }
  await prisma.scorecardTemplate.delete({ where: { id: templateId } });
  await logAudit({ actorUserId: session.userId, entityType: 'ScorecardTemplate', entityId: templateId, action: 'delete' });
  revalidatePath('/admin/templates/scorecards');
}

// --- Offer / rejection letter templates ---

const letterTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  bodyTemplate: z.string().min(1, 'Template body is required'),
});

export async function createOfferTemplateAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const parsed = letterTemplateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }
  const template = await prisma.offerTemplate.create({ data: parsed.data });
  await logAudit({ actorUserId: session.userId, entityType: 'OfferTemplate', entityId: template.id, action: 'create' });
  revalidatePath('/admin/templates/offers');
  return { success: `Created template "${template.name}".` };
}

export async function deleteOfferTemplateAction(templateId: string) {
  const session = await assertRole(ADMIN_ROLES);
  await prisma.offerTemplate.delete({ where: { id: templateId } });
  await logAudit({ actorUserId: session.userId, entityType: 'OfferTemplate', entityId: templateId, action: 'delete' });
  revalidatePath('/admin/templates/offers');
}

export async function createRejectionTemplateAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await assertRole(ADMIN_ROLES);
  const parsed = letterTemplateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }
  const template = await prisma.rejectionTemplate.create({ data: parsed.data });
  await logAudit({ actorUserId: session.userId, entityType: 'RejectionTemplate', entityId: template.id, action: 'create' });
  revalidatePath('/admin/templates/rejections');
  return { success: `Created template "${template.name}".` };
}

export async function deleteRejectionTemplateAction(templateId: string) {
  const session = await assertRole(ADMIN_ROLES);
  await prisma.rejectionTemplate.delete({ where: { id: templateId } });
  await logAudit({ actorUserId: session.userId, entityType: 'RejectionTemplate', entityId: templateId, action: 'delete' });
  revalidatePath('/admin/templates/rejections');
}
