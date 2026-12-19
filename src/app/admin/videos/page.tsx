import { redirect } from 'next/navigation';

export default function LegacyAdminVideosRedirect() {
  redirect('/admin/reels');
}
