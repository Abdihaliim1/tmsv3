import React, { useState } from 'react';
import {
  AccessError, grantCompanyAccess, loadCompanyMembers, reactivateCompanyMember, setCompanyMemberRole,
  suspendCompanyMember, type CompanyMember,
} from '../services/userRoleSync';
import type { UserRole } from '../types/tenant';

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'admin', label: 'Admin: full access' },
  { value: 'dispatcher', label: 'Dispatcher: loads and operations' },
  { value: 'accountant', label: 'Accountant: billing and pay' },
  { value: 'driver', label: 'Driver: own loads and fuel' },
  { value: 'viewer', label: 'Viewer: read only' },
];

/** Company admins add people, set roles, suspend and reactivate access for this company only. */
export function CompanyMembers({ tenantId, uid, tenantName }: { tenantId: string; uid: string; tenantName?: string }) {
  const [members, setMembers] = useState<CompanyMember[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('viewer');

  const message = (e: unknown, fallback: string) => (e instanceof AccessError ? e.message : fallback);
  const run = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(message(e, fallback));
    } finally {
      setBusy(false);
    }
  };
  const refresh = () => run(async () => {
    try {
      setMembers(await loadCompanyMembers(tenantId));
    } catch (e) {
      setMembers(null);
      throw e;
    }
  }, 'Could not load company access. Try again.');

  const add = () => run(async () => {
    await grantCompanyAccess({ tenantId, tenantName, email: newEmail, role: newRole, actorUid: uid });
    setNewEmail('');
    setMembers(await loadCompanyMembers(tenantId));
  }, 'Could not add this person. Check the email and try again.');

  const changeRole = (member: CompanyMember, role: UserRole) => run(async () => {
    if (!window.confirm(`Change ${member.email} to ${role}?`)) return;
    await setCompanyMemberRole(tenantId, member.uid, role);
    setMembers(rows => rows?.map(row => row.uid === member.uid ? { ...row, role } : row) ?? null);
  }, 'Could not change the role. Refresh the list and try again.');

  const suspend = (member: CompanyMember) => run(async () => {
    if (!window.confirm(`Suspend access to this company for ${member.email}?`)) return;
    await suspendCompanyMember(tenantId, member.uid);
    setMembers(rows => rows?.map(row => row.uid === member.uid ? { ...row, active: false } : row) ?? null);
  }, 'Could not suspend access. Refresh the list and try again.');

  const reactivate = (member: CompanyMember) => run(async () => {
    if (!window.confirm(`Give ${member.email} access to this company again?`)) return;
    await reactivateCompanyMember(tenantId, member.uid);
    setMembers(rows => rows?.map(row => row.uid === member.uid ? { ...row, active: true } : row) ?? null);
  }, 'Could not reactivate access. Refresh the list and try again.');

  return (
    <details className="rounded-lg border bg-white p-4" onToggle={event => {
      if (event.currentTarget.open && !busy) void refresh();
    }}>
      <summary className="cursor-pointer font-semibold text-slate-800">Company access</summary>
      <p className="mt-2 text-sm text-slate-600">
        People who can sign in to this company. To add someone, they first create an account and verify
        their email; then add them here, or set their email and App Role on their employee record.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-sm">Email
          <input aria-label="New member email" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)}
            className="ml-2 border rounded px-2 py-1" placeholder="name@company.com" />
        </label>
        <label className="text-sm">Role
          <select aria-label="New member role" value={newRole} onChange={e => setNewRole(e.target.value as UserRole)} className="ml-2 border rounded px-2 py-1">
            {ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy || !newEmail.trim()} onClick={() => void add()}
          className="px-3 py-1 rounded bg-blue-600 text-white disabled:opacity-50">Add to company</button>
      </div>
      {busy && <p role="status">Saving...</p>}
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      {members?.length === 0 && <p className="mt-2">No one is listed yet.</p>}
      <ul className="my-2 divide-y">
        {members?.map(member => {
          const self = uid === member.uid;
          return (
            <li key={member.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="break-all">{member.email || member.uid}{self ? ' (you)' : ''}</span>
              {self ? <span className="capitalize">{member.role || 'no role'}</span> : (
                <select aria-label={`Role for ${member.email}`} value={member.role || ''} disabled={busy}
                  onChange={e => void changeRole(member, e.target.value as UserRole)} className="border rounded px-2 py-1">
                  {!member.role && <option value="">Needs a role</option>}
                  {ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.value}</option>)}
                </select>
              )}
              {self ? <span>Active</span> : member.active
                ? <button type="button" disabled={busy} className="text-red-700 underline" onClick={() => void suspend(member)}>Suspend access</button>
                : <button type="button" disabled={busy} className="text-green-700 underline" onClick={() => void reactivate(member)}>Reactivate</button>}
            </li>
          );
        })}
      </ul>
      <button disabled={busy} type="button" onClick={() => void refresh()} className="text-blue-700 underline">Refresh list</button>
    </details>
  );
}
