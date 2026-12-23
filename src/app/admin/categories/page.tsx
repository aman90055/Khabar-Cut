import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { CategoriesTable } from './CategoriesTable';
import { AdminPageHeader } from '@/components/admin/ui';
import Link from 'next/link';
import { Plus } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: rawCategories } = await supabase
    .from('categories')
    .select('id, name, slug, color, sort_order, is_active, parent_id')
    .is('deleted_at', null)
    .order('sort_order', { ascending: true });

  const categories = (rawCategories || []).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    slug: String(c.slug),
    color: c.color ? String(c.color) : null,
    sortOrder: Number(c.sort_order || 0),
    isActive: Boolean(c.is_active ?? true),
    parent: null,
    _count: { articles: 0 },
  }));

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        kicker="Taxonomy Desk"
        title="Categories"
        description="न्यूज़ पोर्टल की सभी श्रेणियों, क्रम और दृश्यता को यहाँ से प्रबंधित करें।"
        badge={`${categories.length} Categories`}
        actions={
          <Link
            href="/admin/categories/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </Link>
        }
      />

      <CategoriesTable categories={categories} />
    </div>
  );
}
