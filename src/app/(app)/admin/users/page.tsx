import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES, ROLE_LABELS } from '@/lib/rbac';
import { NewUserForm } from './new-user-form';
import { UserRow } from './user-row';

export default async function AdminUsersPage() {
  const session = await requireRole(ADMIN_ROLES);

  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Users & roles</h1>
      <p className="text-sm text-slate-500 mb-6">
        {users.length} user{users.length === 1 ? '' : 's'} across all roles: {Object.values(ROLE_LABELS).join(', ')}.
      </p>

      <div className="card overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Role</th>
              <th className="px-4 py-2 font-medium">Active</th>
              <th className="px-4 py-2 font-medium">Reset password</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <UserRow key={u.id} user={u} isSelf={u.id === session.userId} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5 max-w-lg">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Add a new user</h2>
        <NewUserForm />
      </div>
    </div>
  );
}
