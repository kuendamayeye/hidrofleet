import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, Truck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Button, Field, Input, Modal } from '../components/ui';
import { BrandLogo } from '../components/Logo';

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
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-teal-600 to-brand-navy px-10 py-14 lg:flex lg:w-1/2 lg:flex-col lg:justify-between xl:px-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ background: 'radial-gradient(700px 340px at 82% 12%, rgba(39,174,131,.45), transparent 68%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-40 -left-32 h-[520px] w-[520px] rounded-full border-[44px] border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-10 h-[360px] w-[360px] rounded-full border-[36px] border-white/5"
          aria-hidden="true"
        />

        <div className="relative">
          <BrandLogo variant="full" tone="light" size={44} wordmarkClassName="text-2xl" />
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-white xl:text-[42px]">
            Cleaner fleets,
            <br />
            powered by hydrogen.
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/70">
            Move your heavy-duty fleet from diesel to hydrogen fuel to reduce CO₂
            emissions and delivering cleaner operations.
          </p>
        </div>

        <div className="relative flex items-center gap-3 text-[11px] text-white/55">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 ring-1 ring-inset ring-white/15">
            <Truck className="h-4 w-4 text-white/80" />
          </span>
          Routes, stations and consumption in a single operations panel.
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center bg-app-bg px-5 py-12 sm:px-10">
        <div className="w-full max-w-[390px]">
          <div className="mb-8 lg:hidden">
            <BrandLogo variant="full" tone="color" size={40} wordmarkClassName="text-xl" />
          </div>

          <h2 className="font-display text-[28px] font-bold tracking-tight text-app-text">
            Sign in
          </h2>
          <p className="mt-1.5 text-sm text-app-muted">
            Access your account to continue.
          </p>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label="Email" error={errors.email?.message} required>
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
                  placeholder="Enter your password"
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

            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-app-muted">
                <input
                  type="checkbox"
                  defaultChecked
                  className="h-3.5 w-3.5 rounded border-app-border text-brand-teal focus:ring-brand-teal/30"
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-xs font-semibold text-brand-teal-600 hover:text-brand-teal dark:text-brand-teal"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              {isSubmitting ? 'Signing in…' : (
                <span className="inline-flex items-center gap-2">
                  Sign in <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-app-border bg-app-panel p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle">
              Demo account
            </p>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'demo@hydrofleet.ao', { shouldValidate: true, shouldDirty: true });
                setValue('password', 'Hydrofleet2026!', { shouldValidate: true, shouldDirty: true });
              }}
              className="w-full cursor-pointer rounded px-2 py-1.5 text-left text-[11px] text-app-muted transition-colors hover:text-app-text"
            >
              <span className="font-mono font-medium text-brand-teal">demo@hydrofleet.ao</span>
              <span className="ml-2 text-app-subtle">/</span>
              <span className="ml-2 font-mono">Hydrofleet2026!</span>
            </button>
          </div>

          <p className="mt-6 text-center text-[10px] text-app-subtle">
            © {new Date().getFullYear()} HYDROFLEET
          </p>
        </div>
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