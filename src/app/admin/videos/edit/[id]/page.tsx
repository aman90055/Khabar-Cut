import { redirect } from 'next/navigation';

export default async function LegacyAdminVideosEditRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/reels/edit/${id}`);
}
