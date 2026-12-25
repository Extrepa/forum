import { Suspense } from 'react';
import { getSessionUser } from '../../lib/auth';
import { isAdminUser } from '../../lib/admin';
import MessagesClient from '../../components/MessagesClient';

export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const user = await getSessionUser();
  const isAdmin = isAdminUser(user);

  return (
    <div className="messages-page">
      <Suspense fallback={<div className="card" style={{ padding: '24px' }}><p className="muted" style={{ margin: 0 }}>Loading messages...</p></div>}>
        <MessagesClient user={user} isAdmin={isAdmin} />
      </Suspense>
    </div>
  );
}
