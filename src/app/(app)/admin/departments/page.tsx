import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES } from '@/lib/rbac';
import { EmptyState } from '@/components/empty-state';
import { NewDepartmentForm } from './new-department-form';
import { DeleteDepartmentButton } from './delete-department-button';

export default async function AdminDepartmentsPage() {
  await requireRole(ADMIN_ROLES);

  const departments = await prisma.department.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { jobs: true } } },
  });

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Departments</h1>
      <p className="text-sm text-slate-500 mb-6">Used to group and filter job requisitions.</p>

      {departments.length === 0 ? (
        <EmptyState title="No departments yet" body="Add one below to start organizing requisitions." />
      ) : (
        <div className="card overflow-hidden mb-6">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Jobs</th>
                <th className="px-4 py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{d.name}</td>
                  <td className="px-4 py-3 text-slate-600">{d._count.jobs}</td>
                  <td className="px-4 py-3 text-right">
                    <DeleteDepartmentButton departmentId={d.id} disabled={d._count.jobs > 0} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card p-5 max-w-md">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Add a department</h2>
        <NewDepartmentForm />
      </div>
    </div>
  );
}
