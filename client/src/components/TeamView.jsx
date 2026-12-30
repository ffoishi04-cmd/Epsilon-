import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { addBoardAdmin, fetchTeam } from '../services/auth';

function formatDhakaDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function TeamView({
  slug,
  user,
  workspace,
  onBack,
  onRequireAuth,
  theme,
  onToggleTheme,
}) {
  const [members, setMembers] = useState([]);
  const [teamWorkspace, setTeamWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isMember = Boolean(user && workspace && workspace.slug === slug);
  const isOwner = isMember && user.role === 'Owner';

  useEffect(() => {
    setMembers([]);
    setTeamWorkspace(null);
    setError('');
    setSuccess('');
    setName('');
    setEmail('');
    setPassword('');

    if (!isOwner) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetchTeam(slug)
      .then((data) => {
        if (cancelled) return;
        setTeamWorkspace(data.workspace);
        setMembers(data.members || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, user?.id, isOwner]);

  async function handleAddAdmin(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const member = await addBoardAdmin(slug, { name, email, password });
      setMembers((prev) => [...prev, member]);
      setName('');
      setEmail('');
      setPassword('');
      setSuccess(`${member.name} has been added as an Admin.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="py-2 sm:py-4">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-contrast-pill)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-contrast-pill)',
            boxShadow: 'var(--shadow-nav)',
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to board
        </button>
        {onToggleTheme && <ThemeToggle theme={theme} onToggle={onToggleTheme} />}
      </div>

      <div className="mb-6">
        <p
          className="font-mono-tech text-[11px] uppercase tracking-wider"
          style={{ color: 'var(--heat-500)' }}
        >
          /b/{slug}/team
        </p>
        <h1
          className="text-xl font-semibold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          {teamWorkspace?.name || workspace?.name || 'Workspace'} Team
        </h1>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          The Owner can add Admins who manage post statuses, public notes, and hidden posts.
        </p>
      </div>

      {!isMember ? (
        <div
          className="rounded-xl border p-6 text-center"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-input)',
          }}
        >
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Log in as the workspace Owner to manage Admins.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-4 inline-flex h-9 items-center rounded-full bg-[#2563eb] px-5 text-xs font-medium text-white cursor-pointer"
          >
            Log in
          </button>
        </div>
      ) : !isOwner ? (
        <div
          className="flex items-start gap-2.5 rounded-xl border p-4 text-xs"
          style={{
            backgroundColor: 'var(--heat-soft)',
            borderColor: 'var(--heat-border)',
            color: 'var(--heat-500)',
          }}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Owner access required</p>
            <p className="mt-0.5 opacity-90">
              Only the workspace Owner can add or view Admins. The server blocks this action for {user.role} accounts with 403.
            </p>
          </div>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div
              className="flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--heat-soft)',
                borderColor: 'var(--heat-border)',
                color: 'var(--heat-500)',
              }}
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              className="flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderColor: 'rgba(16, 185, 129, 0.3)',
                color: '#10b981',
              }}
              role="status"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Add Admin Form */}
          <form
            onSubmit={handleAddAdmin}
            className="space-y-3 rounded-xl border p-4 sm:p-5"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-input)',
            }}
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#2563eb]" />
              <h2
                className="text-sm font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Add Admin
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-name"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Oishi"
                  className="h-9 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#2563eb]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="h-9 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#2563eb]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-9 w-full rounded-lg border pr-10 pl-3 text-sm outline-none focus:border-[#2563eb]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-9 items-center justify-center cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.97 }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#2563eb] px-4 text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                {submitting ? 'Adding...' : 'Add Admin'}
              </motion.button>
            </div>
          </form>

          {/* Team Members List */}
          <div>
            <h2
              className="font-mono-tech mb-3 text-xs uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Team Members ({members.length})
            </h2>

            <div className="space-y-2.5">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-input)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="truncate text-sm font-medium"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {member.name}
                      </span>
                      <span
                        className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase"
                        style={
                          member.role === 'Owner'
                            ? {
                                backgroundColor: 'var(--heat-soft)',
                                borderColor: 'var(--heat-border)',
                                color: 'var(--heat-500)',
                              }
                            : {
                                borderColor: 'var(--border-input)',
                                color: 'var(--text-secondary)',
                              }
                        }
                      >
                        <ShieldCheck className="h-2.5 w-2.5" />
                        {member.role}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 truncate text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {member.email}
                    </p>
                  </div>

                  {member.created_at && (
                    <span
                      className="font-mono-tech text-[10px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatDhakaDate(member.created_at)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
