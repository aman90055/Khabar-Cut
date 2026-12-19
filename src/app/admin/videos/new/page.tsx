import { redirect } from 'next/navigation';

export default function LegacyAdminVideosNewRedirect() {
  redirect('/admin/reels/new');
}
