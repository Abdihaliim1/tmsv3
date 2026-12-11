import React, { useState } from 'react';
import { loadCompanyMembers, suspendCompanyMember, type CompanyMember } from '../services/userRoleSync';

export function CompanyMembers({ tenantId, uid }: { tenantId: string; uid: string }) {
  const [members, setMembers] = useState<CompanyMember[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      setMembers(await loadCompanyMembers(tenantId));
    } catch {
      setMembers(null);
      setError('Could not load company access. Try again or contact your account administrator.');
    } finally {
      setBusy(false);
    }
  };
  const suspend = async (member: CompanyMember) => {
    if (!window.confirm(`Suspend access to this company for ${member.email} (UID ${member.uid})?`)) return;
    setBusy(true);
    setError('');
    try {
      await suspendCompanyMember(tenantId, member.uid);
      setMembers(rows => rows?.map(row => row.uid === member.uid ? { ...row, active: false } : row) ?? null);
    } catch {
      setError('Could not suspend access. Refresh the list and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded-lg border bg-white p-4" onToggle={event => {
      if (event.currentTarget.open && !busy) void refresh();
    }}>
      <summary className="cursor-pointer font-semibold text-slate-800">Company access</summary>
      <p className="mt-2 text-sm text-slate-600">Ask the account administrator to add accounts, change roles or restore access.</p>
      {busy && <p role="status">Checking company access…</p>}
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      {members?.length === 0 && <p>No directory entries. Ask the account administrator to check provisioning.</p>}
      <ul className="my-2 divide-y">
        {members?.map(member => (
          <li key={member.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="break-all">{member.email}<small className="block text-slate-500">UID {member.uid}</small></span>
            <span className="capitalize">{member.role}</span>
            {!member.active ? <span>Suspended</span> : member.role === 'admin' || uid === member.uid
              ? <span>Active</span>
              : <button type="button" disabled={busy} className="text-red-700 underline"
                  onClick={() => void suspend(member)}>Suspend access</button>}
          </li>
        ))}
      </ul>
      <button disabled={busy} type="button" onClick={() => void refresh()} className="text-blue-700 underline">Refresh access</button>
    </details>
  );
}
