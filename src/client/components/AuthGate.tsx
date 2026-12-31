import { useEffect, useState } from "react";
import { Lock, MailCheck, ShieldCheck } from "lucide-react";
import type { AuthUser, UserRole } from "../types.ts";

interface AuthGateProps {
  needsSetup: boolean;
  initialAdminEmail: string;
  inviteToken?: string | null;
  onClearInvite?: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

interface InviteDetails {
  email: string;
  fullName: string;
  role: UserRole;
}

export function AuthGate({
  needsSetup,
  initialAdminEmail,
  inviteToken,
  onClearInvite,
  onAuthenticated,
}: AuthGateProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(needsSetup ? initialAdminEmail : "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [checkingInvite, setCheckingInvite] = useState(Boolean(inviteToken));
  const [inviteDetails, setInviteDetails] = useState<InviteDetails | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  useEffect(() => {
    if (!inviteToken) {
      setCheckingInvite(false);
      setInviteDetails(null);
      setInviteError(null);
      return;
    }

    let cancelled = false;
    setCheckingInvite(true);
    setInviteError(null);

    fetch(`/api/auth/invite?token=${encodeURIComponent(inviteToken)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          valid?: boolean;
          email?: string;
          fullName?: string;
          role?: UserRole;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.valid || !data.email || !data.fullName || !data.role) {
          setInviteError(data.error ?? "This invite link is invalid or has expired.");
          setInviteDetails(null);
        } else {
          setInviteDetails({
            email: data.email,
            fullName: data.fullName,
            role: data.role,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInviteError("Could not verify this invite link. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingInvite(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const isInviteMode = Boolean(inviteToken);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isInviteMode && inviteDetails) {
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/accept-invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: inviteToken, password }),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          throw new Error(data.error ?? "Could not activate your account.");
        }
        onAuthenticated(data.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not activate your account.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (needsSetup) {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 10) {
        setError("Admin password must be at least 10 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsSetup
        ? { email: email.trim(), fullName: fullName.trim(), password }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error ?? "Authentication failed.");
      }

      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <img
            src="/icon.svg"
            alt="Forbes Academy Montessori"
            className="h-14 w-14 rounded-2xl shadow-xs mb-3"
          />
          <h1 className="text-2xl font-semibold text-sage-900 tracking-tight">
            Forbes Academy Montessori
          </h1>
          <p className="mt-1 text-xs italic text-sage-700/85">
            &ldquo;Put heart, soul, and passion into everything you do&rdquo;
          </p>
          <p className="mt-2 text-xs font-medium text-sage-800 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            Private Staff &amp; Family Portal
          </p>
        </div>

        {checkingInvite ? (
          <div className="rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-6 text-center text-sm text-sage-700">
            Verifying your invitation link...
          </div>
        ) : isInviteMode && inviteError ? (
          <div className="rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-6 space-y-4 text-center">
            <p className="text-base font-semibold text-sage-900">Invitation Link Unavailable</p>
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {inviteError}
            </p>
            <button
              type="button"
              onClick={onClearInvite}
              className="w-full rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-semibold text-stone-50 hover:bg-sage-700 cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-6 sm:p-7 shadow-xs space-y-4"
          >
            {isInviteMode && inviteDetails ? (
              <>
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-semibold">
                    <MailCheck className="h-3.5 w-3.5" />
                    Invitation · {inviteDetails.role}
                  </span>
                  <h2 className="text-base font-semibold text-sage-900">
                    Welcome, {inviteDetails.fullName}!
                  </h2>
                  <p className="text-xs text-sage-700/80 leading-relaxed">
                    Set a personal password for <strong>{inviteDetails.email}</strong> to activate your account.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="invite-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                  >
                    Create Password (min 8 characters)
                  </label>
                  <input
                    id="invite-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="invite-confirm"
                    className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="invite-confirm"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                  />
                </div>

                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-semibold text-stone-50 hover:bg-sage-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? "Activating Account..." : "Set Password & Sign In"}
                </button>
              </>
            ) : (
              <>
                <div>
                  <h2 className="text-base font-semibold text-sage-900">
                    {needsSetup ? "First-Time Admin Setup" : "Sign In"}
                  </h2>
                  <p className="mt-1 text-xs text-sage-700/80 leading-relaxed">
                    {needsSetup
                      ? `Create your primary administrator password for ${initialAdminEmail}. Once created, this setup screen locks permanently.`
                      : "Enter your Forbes Academy email and password to continue."}
                  </p>
                </div>

                {needsSetup && (
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Erik Morales"
                      className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    readOnly={needsSetup}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@forbes.academy"
                    className={`w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30 ${
                      needsSetup ? "bg-stone-100 text-sage-700" : "bg-stone-50"
                    }`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                  >
                    {needsSetup ? "Create Password (min 10 characters)" : "Password"}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete={needsSetup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                  />
                </div>

                {needsSetup && (
                  <div>
                    <label
                      htmlFor="auth-confirm"
                      className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm"
                      type="password"
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                    />
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-semibold text-stone-50 hover:bg-sage-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting
                    ? needsSetup
                      ? "Creating Admin Account..."
                      : "Signing In..."
                    : needsSetup
                    ? "Create Admin Account & Enter Portal"
                    : "Sign In"}
                </button>
              </>
            )}
          </form>
        )}

        <p className="text-center text-xs text-sage-700/75 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-sage-800" />
          Protected portal · Access is invite-only and not indexed by search engines.
        </p>
      </div>
    </div>
  );
}
