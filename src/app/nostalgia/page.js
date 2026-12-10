import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function NostalgiaRedirectPage() {
  redirect('/art-nostalgia');
}
