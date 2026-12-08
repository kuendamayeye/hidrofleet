import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Button, Field, Input, Modal } from '../components/ui';

interface LoginForm {
  email: string;
  password: string;
}

interface ForgotResponse {
  message: string;
  demoResetToken?: string;
  notice?: string;
}

export function LoginPage() {
  const { login, status } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      await login(values.email.trim(), values.password);
      success('Welcome back', 'Signed in successfully.');
      navigate(redirectTo, { replace: true });
    } catch (error) {
      toastError(
        'Sign-in failed',
        error instanceof ApiError ? error.message : 'Check your credentials and try again.',
      );
    }
  };

  if (status === 'authenticated') {
    navigate(redirectTo, { replace: true });
    return null;
  }

  return (
    <div className="flex min-h-screen bg-app-bg items-center justify-center px-4 py-8">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-teal to-brand-emerald shadow-lg shadow-brand-teal/30 mx-auto">
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M3 16c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2" />
              <path d="M3 20c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2" opacity="0.55" />
              <path d="M12 3v7m0-7L8.5 7M12 3l3.5 4" />
            </svg>
          </span>
          <p className="mt-4 font-display text-xl font-extrabold tracking-[0.08em] text-app-text">HYDROFLEET</p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-teal-600 dark:text-brand-teal">
            Sign in
          </p>
          <h2 className="mt-1 font-display text-[28px] font-bold tracking-tight text-app-text">
            Welcome back
          </h2>
          <p className="mt-1.5 text-sm text-app-muted">
            Sign in to continue to your workspace.
          </p>
        </div>

        <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Work email" error={errors.email?.message} required>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@company.ao"
              {...register('email', {
                required: 'Enter your email address.',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address.' },
              })}
            />
          </Field>

          <Field label="Password" error={errors.password?.message} required>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••••"
                className="pr-10"
                {...register('password', {
                  required: 'Enter your password.',
                  minLength: { value: 6, message: 'Password must be at least 6 characters.' },
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-app-subtle hover:text-app-text"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-medium text-app-muted hover:text-app-text"
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-6 rounded-lg border border-app-border bg-app-panel p-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle mb-2">Demo accounts</p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setValue('email', 'demo@hydrofleet.ao', { shouldValidate: true, shouldDirty: true });
                setValue('password', 'Hydrofleet2026!', { shouldValidate: true, shouldDirty: true });
              }}
              className="w-full text-left text-[11px] text-app-muted hover:text-app-text rounded px-2 py-1.5 transition-colors cursor-pointer"
            >
              <span className="font-mono font-medium text-brand-teal">demo@hydrofleet.ao</span>
              <span className="ml-2 text-app-subtle">/</span>
              <span className="ml-2 font-mono">Hydrofleet2026!</span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-[10px] text-app-subtle">
          © {new Date().getFullYear()} HYDROFLEET
        </p>
      </div>

      {forgotOpen ? <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} /> : null}
    </div>
  );
}

function ForgotPasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { success, error: toastError } = useToast();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [issued, setIssued] = useState<ForgotResponse | null>(null);

  const requestMutation = useMutation({
    mutationFn: () => api.post<ForgotResponse>('/auth/forgot-password', { email: email.trim() }),
    onSuccess: (data) => {
      setIssued(data);
      if (data.demoResetToken) setToken(data.demoResetToken);
      success('Reset requested', data.message);
    },
    onError: (error) => toastError('Could not request reset', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const resetMutation = useMutation({
    mutationFn: () => api.post<{ message: string }>('/auth/reset-password', { token: token.trim(), password }),
    onSuccess: (data) => {
      success('Password updated', data.message);
      onClose();
    },
    onError: (error) => toastError('Could not reset password', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reset password"
      description="Request a reset token, then set a new password."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          {issued ? (
            <Button
              onClick={() => resetMutation.mutate()}
              loading={resetMutation.isPending}
              disabled={token.trim().length < 8 || password.length < 8}
            >
              Set new password
            </Button>
          ) : (
            <Button onClick={() => requestMutation.mutate()} loading={requestMutation.isPending} disabled={!email.trim()}>
              Request reset
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Work email" required>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.ao" />
        </Field>

        {issued ? (
          <>
            {issued.notice ? <p className="rounded-lg bg-app-panel-2 px-3 py-2 text-[11px] text-app-muted">{issued.notice}</p> : null}
            <Field label="Reset token" required>
              <Input value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste reset token" />
            </Field>
            <Field label="New password" required hint="At least 8 characters.">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" />
            </Field>
          </>
        ) : (
          <p className="text-[11px] leading-relaxed text-app-muted">
            Enter your email to request a password reset.
          </p>
        )}
      </div>
    </Modal>
  );
}