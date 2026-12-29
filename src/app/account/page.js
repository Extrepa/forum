import { getDb } from '../../lib/db';
import { getSessionUser } from '../../lib/auth';
import { getStatsForUser } from '../../lib/stats';
import AccountTabsClient from './AccountTabsClient';

export const metadata = {
  title: 'Settings · Errl Forum',
};

export const dynamic = 'force-dynamic';

export default async function AccountPage({ searchParams }) {
  const params = await searchParams;
  const user = await getSessionUser();
  const db = await getDb();

  let stats = null;
  if (user) {
    stats = await getStatsForUser(db, user.id);
    stats.joinDate = stats.joinDate ?? user.created_at;
  }

  const rawTab = String(params?.tab || 'profile').trim().toLowerCase();
  const activeTab =
    rawTab === 'account' || rawTab === 'profile' || rawTab === 'settings'
      ? rawTab
      : rawTab === 'ui' || rawTab === 'themes'
        ? 'ui'
        : 'profile';
  const profileSubTab = params?.subtab || null;
  const autoEdit = params?.edit === '1' || params?.edit === 'true';

  return (
    <div className="stack">
      <AccountTabsClient 
        activeTab={activeTab}
        user={user}
        stats={stats}
        profileSubTab={profileSubTab}
        autoEdit={autoEdit}
      />
    </div>
  );
}
