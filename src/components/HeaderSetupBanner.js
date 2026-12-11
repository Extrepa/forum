'use client';

import { useRouter } from 'next/navigation';

export default function HeaderSetupBanner({ needsSetup = false }) {
  const router = useRouter();

  if (!needsSetup) return null;

  return (
    <div className="notice header-setup-banner">
      <span>Finish account setup: set your email + password so you can sign in from any device.</span>
      <button type="button" onClick={() => router.push('/account')}>
        Complete setup
      </button>
    </div>
  );
}

