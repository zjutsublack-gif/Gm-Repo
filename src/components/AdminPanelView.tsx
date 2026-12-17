import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Ban,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
  Clock,
} from 'lucide-react';
import {
  adminUpdateUserAccess,
  isSuperAdminEmail,
  listAllUsers,
  type UserAccessStatus,
  type UserProfile,
  type UserRole,
} from '../lib/firebase';

interface AdminPanelViewProps {
  currentUser: User;
  currentProfile: UserProfile;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

type StatusFilter = 'all' | UserAccessStatus;

function formatTimestamp(ts: UserProfile['lastLoginAt'] | UserProfile['createdAt']): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUser,
  currentProfile,
  onToast,
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isCurrentSuperAdmin = isSuperAdminEmail(currentProfile.email);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listAllUsers();
      setUsers(rows);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Unable to load users directory.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const counts = useMemo(() => {
    const total = users.length;
    const pending = users.filter((u) => u.status === 'pending').length;
    const active = users.filter((u) => u.status === 'active').length;
    const blocked = users.filter((u) => u.status === 'blocked').length;
    return { total, pending, active, blocked };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, statusFilter, searchQuery]);

  const handleUpdateUser = async (
    target: UserProfile,
    nextStatus: UserAccessStatus,
    nextRole: UserRole
  ) => {
    if (isSuperAdminEmail(target.email)) {
      onToast('Primary Super Admin account is protected and cannot be modified.', 'error');
      return;
    }

    setBusyUid(target.uid);
    const roleChanged = nextRole !== target.role;
    try {
      await adminUpdateUserAccess({
        targetUid: target.uid,
        targetEmail: target.email,
        status: nextStatus,
        role: nextRole,
        currentAdminUid: currentUser.uid,
        roleChanged,
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, status: nextStatus, role: nextRole } : u
        )
      );

      if (nextStatus !== target.status) {
        onToast(
          `${target.email} is now ${nextStatus === 'active' ? 'Allowed (Active)' : 'Blocked'}.`,
          nextStatus === 'active' ? 'success' : 'info'
        );
      } else if (roleChanged) {
        onToast(
          `${target.email} ${nextRole === 'admin' ? 'granted Admin role' : 'reverted to User role'}.`,
          'success'
        );
      }
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Failed to update user access.',
        'error'
      );
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero Summary Card */}
      <section className="rounded-2xl p-6 text-white border border-white/10 bg-[radial-gradient(110%_110%_at_90%_15%,rgba(91,61,245,0.55)_0%,rgba(28,24,56,0.92)_45%,#111116_100%)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/75 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Multi-User Access Control
            </div>
            <h2 className="text-lg font-bold tracking-tight">User Directory &amp; Approvals</h2>
            <p className="text-xs text-white/65 mt-0.5">
              Allow pending signups, block workspace access in real time, and monitor per-user
              scraping activity.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchUsers()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Directory
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
            <div className="text-[11px] text-white/60">Total Users</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular">{counts.total}</div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
            <div className="text-[11px] text-amber-300">Pending Approval</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-amber-300">
              {counts.pending}
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-300">Allowed / Active</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-emerald-300">
              {counts.active}
            </div>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
            <div className="text-[11px] text-[#F97352]">Blocked</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#F97352]">
              {counts.blocked}
            </div>
          </div>
        </div>
      </section>

      {/* Users Table Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'pending', label: `Pending (${counts.pending})` },
                { id: 'active', label: `Active (${counts.active})` },
                { id: 'blocked', label: `Blocked (${counts.blocked})` },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#111116] dark:bg-[#5B3DF5] text-white'
                    : 'bg-[#F4F5F7] dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search user by name or email..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-[#F4F5F7] dark:bg-slate-950 border border-transparent focus:border-[#5B3DF5] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Table Body */}
        {loading && users.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading user directory...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No users match the selected filter.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F7F8FA] dark:bg-slate-950/60">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Provider</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Access Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredUsers.map((u) => {
                  const isTargetSuperAdmin = isSuperAdminEmail(u.email);
                  const isRowBusy = busyUid === u.uid;
                  const initials = (u.displayName || u.email || 'U').slice(0, 2).toUpperCase();

                  return (
                    <tr
                      key={u.uid}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName || u.email}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#5B3DF5]/10 text-[#5B3DF5] font-bold text-[11px] flex items-center justify-center">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 truncate">
                              <span>{u.displayName || u.email.split('@')[0]}</span>
                              {u.role === 'admin' && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#5B3DF5]/10 text-[#5B3DF5] dark:text-indigo-300 text-[10px] font-semibold">
                                  {isTargetSuperAdmin ? 'Super Admin' : 'Admin'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {u.provider === 'google.com'
                          ? 'Google'
                          : u.provider === 'github.com'
                          ? 'GitHub'
                          : 'Email / Pass'}
                      </td>

                      <td className="py-3.5 px-4">
                        {u.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Allowed
                          </span>
                        )}
                        {u.status === 'pending' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                        {u.status === 'blocked' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F97352]/10 text-[#C24124] dark:text-orange-300 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F97352]" />
                            Blocked
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono-tabular text-slate-700 dark:text-slate-300">
                        {u.totalScrapes} runs · {u.totalLeadsScraped.toLocaleString()} leads
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {formatTimestamp(u.lastLoginAt || u.createdAt)}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2">
                          {isTargetSuperAdmin ? (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                              Protected Owner
                            </span>
                          ) : (
                            <>
                              {u.status !== 'active' && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleUpdateUser(u, 'active', u.role)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Allow
                                </button>
                              )}

                              {u.status !== 'blocked' && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleUpdateUser(u, 'blocked', u.role)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-xl bg-[#F97352] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  Block
                                </button>
                              )}

                              {isCurrentSuperAdmin && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    void handleUpdateUser(
                                      u,
                                      u.status,
                                      u.role === 'admin' ? 'user' : 'admin'
                                    )
                                  }
                                  title={
                                    u.role === 'admin'
                                      ? 'Revoke Admin privileges'
                                      : 'Promote user to Admin'
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                                >
                                  {u.role === 'admin' ? (
                                    <>
                                      <ShieldOff className="w-3.5 h-3.5 text-slate-500" />
                                      Revoke Admin
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="w-3.5 h-3.5 text-[#5B3DF5]" />
                                      Make Admin
                                    </>
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
