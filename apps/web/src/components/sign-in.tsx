'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DEV_USERS, devSignIn, devMagicLink, signInWithGoogle } from '@darjeeling/shared';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { devPassword, integrations } from '@/lib/env';
import { useT } from '@/lib/i18n';
import { useToast } from './toast-context';

export function SignIn({ next = '/account' }: { next?: string }) {
  const { t } = useT();
  const supabase = getBrowserSupabase();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const target = params.get('next') ?? next;

  const googleReal = integrations.googleAuth.connected;
  const [showDev, setShowDev] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleGoogle() {
    if (googleReal) {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`;
      try {
        // signInWithGoogle uses skipBrowserRedirect (for the mobile deep-link flow),
        // so on web we navigate to the returned OAuth URL ourselves.
        const data = await signInWithGoogle(supabase, redirectTo);
        if (data?.url) window.location.assign(data.url);
      } catch {
        toast.show(t('signin.googleFailed'), 'error');
      }
    } else {
      setShowDev(true);
    }
  }

  async function handleDevUser(userEmail: string) {
    setBusy(true);
    try {
      await devSignIn(supabase, userEmail, devPassword);
      toast.show(t('greet.kiaora'), 'success');
      router.push(target);
      router.refresh();
    } catch {
      toast.show(t('signin.devFailed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLink() {
    if (!email) return;
    setBusy(true);
    try {
      await devMagicLink(supabase, email, `${window.location.origin}/auth/callback`);
      toast.show(t('signin.magicSent'), 'success');
    } catch {
      toast.show(t('signin.magicFailed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card card-pad stack" style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1>{t('signin.title')}</h1>
      <p className="muted">{t('signin.subtitle')}</p>

      <div className="signin-google">
        <button
          type="button"
          className="gsi-material-button"
          onClick={handleGoogle}
          disabled={busy}
          aria-label={t('signin.google')}
        >
          <div className="gsi-material-button-state" />
          <div className="gsi-material-button-content-wrapper">
            <div className="gsi-material-button-icon">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                xmlnsXlink="http://www.w3.org/1999/xlink"
                style={{ display: 'block' }}
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span className="gsi-material-button-contents">{t('signin.google')}</span>
            <span style={{ display: 'none' }}>{t('signin.google')}</span>
          </div>
        </button>
      </div>

      {!googleReal && showDev ? (
        <div className="stack" style={{ marginTop: 8 }}>
          <div className="banner banner-warn">
            <strong>Dev sign-in - local only.</strong> Google OAuth isn&apos;t configured, so pick a
            seeded account or use a magic link.
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {DEV_USERS.map((u) => (
              <button
                key={u.role}
                className="btn btn-outline btn-block"
                onClick={() => handleDevUser(u.email)}
                disabled={busy}
              >
                {t('signin.signInAs', { label: u.label })}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="magic-email">{t('signin.orMagic')}</label>
            <input
              id="magic-email"
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button className="btn btn-action btn-block" onClick={handleMagicLink} disabled={busy || !email}>
            {t('signin.sendMagic')}
          </button>
          <small className="muted">
            Magic links appear in the local mailbox at http://localhost:54324
          </small>
        </div>
      ) : null}
    </div>
  );
}
