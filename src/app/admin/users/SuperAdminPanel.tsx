'use client';

import * as React from 'react';
import { Portal } from '@/components/ui/portal';
import {
  Shield,
  Search,
  UserCheck,
  UserX,
  Loader2,
  CreditCard,
  UserPlus,
  Pencil,
  Trash2,
  RotateCcw,
  Crown,
  Users,
  Mail,
  KeyRound,
  CheckCircle2,
  X,
  AlertTriangle,
  Plus,
  BadgeCheck,
  Eye,
  EyeOff,
  Copy,
  Check,
  PenTool,
} from 'lucide-react';
import { toast } from 'sonner';
import { PressIdCardModal } from '@/components/admin/press-id-card';

interface RoleRow {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  level: number;
  is_system?: boolean;
  memberCount?: number;
}

interface AuthorRow {
  id: string;
  user_id: string;
  display_name: string;
  slug: string;
  bio: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  social_links?: Record<string, string | null> | null;
  articleCount?: number;
  user?: {
    id: string;
    full_name: string;
    email: string;
    avatar_url: string | null;
    role?: { id: string; name: string; slug: string; level: number } | null;
  } | null;
}

interface UserRow {
  id: string;
  auth_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  auth_provider: string;
  is_active: boolean;
  is_verified: boolean;
  last_login_at: string | null;
  created_at: string;
  deleted_at: string | null;
  role: RoleRow | null;
  authorProfile?: AuthorRow | null;
}

interface SubscriberRow {
  id: string;
  email: string;
  name: string | null;
  status: string;
  source: string | null;
  created_at: string;
}

interface MetaStats {
  total: number;
  staffCount: number;
  readerCount: number;
  suspendedCount: number;
  authorsCount: number;
  subscriberCount: number;
}

type ActiveTab = 'team' | 'audience' | 'roles' | 'authors';

function getErrMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function SuperAdminPanel({ currentUserId }: { currentUserId: string }) {
  const [activeTab, setActiveTab] = React.useState<ActiveTab>('team');
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [roles, setRoles] = React.useState<RoleRow[]>([]);
  const [authors, setAuthors] = React.useState<AuthorRow[]>([]);
  const [subscribers, setSubscribers] = React.useState<SubscriberRow[]>([]);
  const [meta, setMeta] = React.useState<MetaStats>({
    total: 0,
    staffCount: 0,
    readerCount: 0,
    suspendedCount: 0,
    authorsCount: 0,
    subscriberCount: 0,
  });

  const [loading, setLoading] = React.useState(true);
  const [loadedAtMs, setLoadedAtMs] = React.useState<number>(0);
  const [includeDeleted, setIncludeDeleted] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<string>('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'suspended'>('all');
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);

  // Modals
  const [selectedUserForCard, setSelectedUserForCard] = React.useState<UserRow | null>(null);
  const [memberModalMode, setMemberModalMode] = React.useState<'add' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = React.useState<UserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<UserRow | null>(null);
  const [permanentDelete, setPermanentDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  // Add/Edit Member Form
  const [formFullName, setFormFullName] = React.useState('');
  const [formEmail, setFormEmail] = React.useState('');
  const [formPassword, setFormPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [formPhone, setFormPhone] = React.useState('');
  const [formBio, setFormBio] = React.useState('');
  const [formAvatarUrl, setFormAvatarUrl] = React.useState('');
  const [formRoleId, setFormRoleId] = React.useState('');
  const [formIsActive, setFormIsActive] = React.useState(true);
  const [formIsVerified, setFormIsVerified] = React.useState(true);
  const [formCreateAuthor, setFormCreateAuthor] = React.useState(true);
  const [formSendWelcomeEmail, setFormSendWelcomeEmail] = React.useState(true);
  const [savingMember, setSavingMember] = React.useState(false);
  const [sendingEmailUserId, setSendingEmailUserId] = React.useState<string | null>(null);
  const [lastEmailNotice, setLastEmailNotice] = React.useState<{
    sent: boolean;
    message: string;
    email: string;
  } | null>(null);
  const [createdTempPassInfo, setCreatedTempPassInfo] = React.useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copiedPass, setCopiedPass] = React.useState(false);

  // Role Modal
  const [roleModalOpen, setRoleModalOpen] = React.useState(false);
  const [editingRole, setEditingRole] = React.useState<RoleRow | null>(null);
  const [roleName, setRoleName] = React.useState('');
  const [roleLevel, setRoleLevel] = React.useState<number>(6);
  const [roleDesc, setRoleDesc] = React.useState('');
  const [savingRole, setSavingRole] = React.useState(false);

  // Subscriber Modal
  const [subModalOpen, setSubModalOpen] = React.useState(false);
  const [subEmail, setSubEmail] = React.useState('');
  const [subName, setSubName] = React.useState('');
  const [savingSub, setSavingSub] = React.useState(false);

  // Author Modal
  const [authorModalOpen, setAuthorModalOpen] = React.useState(false);
  const [editingAuthor, setEditingAuthor] = React.useState<AuthorRow | null>(null);
  const [authorUserId, setAuthorUserId] = React.useState('');
  const [authorDisplayName, setAuthorDisplayName] = React.useState('');
  const [authorBio, setAuthorBio] = React.useState('');
  const [authorAvatarUrl, setAuthorAvatarUrl] = React.useState('');
  const [authorVerified, setAuthorVerified] = React.useState(true);
  const [savingAuthor, setSavingAuthor] = React.useState(false);

  const applyLoadedPayload = React.useCallback(
    (usersJson: Record<string, unknown> | null, rolesJson: Record<string, unknown> | null) => {
      if (usersJson) {
        setUsers((usersJson.data as UserRow[]) || []);
        setAuthors((usersJson.authors as AuthorRow[]) || []);
        setSubscribers((usersJson.subscribers as SubscriberRow[]) || []);
        if (usersJson.meta) setMeta(usersJson.meta as MetaStats);
      }
      if (rolesJson) {
        setRoles((rolesJson.data as RoleRow[]) || []);
      }
      setLoadedAtMs(Date.now());
    },
    []
  );

  const loadAll = React.useCallback(
    async (withDeleted = includeDeleted) => {
      try {
        const [usersRes, rolesRes] = await Promise.all([
          fetch(`/api/admin/users?includeDeleted=${withDeleted ? 'true' : 'false'}`),
          fetch('/api/admin/roles'),
        ]);
        const usersJson = usersRes.ok ? await usersRes.json() : null;
        if (!usersRes.ok) {
          const err = await usersRes.json().catch(() => ({}));
          toast.error((err as { error?: string }).error || 'Failed to load team data');
        }
        const rolesJson = rolesRes.ok ? await rolesRes.json() : null;
        applyLoadedPayload(usersJson, rolesJson);
      } catch {
        toast.error('Failed to connect to SuperAdmin API');
      } finally {
        setLoading(false);
      }
    },
    [applyLoadedPayload, includeDeleted]
  );

  React.useEffect(() => {
    let cancelled = false;
    async function runFetch() {
      try {
        const [usersRes, rolesRes] = await Promise.all([
          fetch(`/api/admin/users?includeDeleted=${includeDeleted ? 'true' : 'false'}`),
          fetch('/api/admin/roles'),
        ]);
        if (cancelled) return;
        const usersJson = usersRes.ok ? await usersRes.json() : null;
        if (!usersRes.ok) {
          const err = await usersRes.json().catch(() => ({}));
          toast.error((err as { error?: string }).error || 'Failed to load team data');
        }
        const rolesJson = rolesRes.ok ? await rolesRes.json() : null;
        if (!cancelled) {
          applyLoadedPayload(usersJson, rolesJson);
        }
      } catch {
        if (!cancelled) toast.error('Failed to connect to SuperAdmin API');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void runFetch();
    return () => {
      cancelled = true;
    };
  }, [applyLoadedPayload, includeDeleted]);

  const openAddMemberModal = () => {
    const defaultReporter = roles.find((r) => r.slug === 'reporter') || roles[0];
    setEditingUser(null);
    setFormFullName('');
    setFormEmail('');
    setFormPassword('');
    setShowPassword(false);
    setFormPhone('');
    setFormBio('');
    setFormAvatarUrl('');
    setFormRoleId(defaultReporter?.id || '');
    setFormIsActive(true);
    setFormIsVerified(true);
    setFormCreateAuthor(true);
    setFormSendWelcomeEmail(true);
    setMemberModalMode('add');
  };

  const openEditMemberModal = (u: UserRow) => {
    setEditingUser(u);
    setFormFullName(u.full_name || '');
    setFormEmail(u.email || '');
    setFormPassword('');
    setShowPassword(false);
    setFormPhone(u.phone || '');
    setFormBio(u.bio || '');
    setFormAvatarUrl(u.avatar_url || '');
    setFormRoleId(u.role?.id || '');
    setFormIsActive(Boolean(u.is_active));
    setFormIsVerified(Boolean(u.is_verified));
    setFormCreateAuthor(Boolean(u.authorProfile));
    setMemberModalMode('edit');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFullName.trim() || !formEmail.trim() || !formRoleId) {
      toast.error('नाम, ईमेल और पद चुनना आवश्यक है।');
      return;
    }

    setSavingMember(true);
    try {
      if (memberModalMode === 'add') {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: formFullName.trim(),
            email: formEmail.trim(),
            password: formPassword.trim() || undefined,
            phone: formPhone.trim() || null,
            bio: formBio.trim() || null,
            avatarUrl: formAvatarUrl.trim() || null,
            roleId: formRoleId,
            isActive: formIsActive,
            isVerified: formIsVerified,
            createAuthorProfile: formCreateAuthor,
            sendWelcomeEmail: formSendWelcomeEmail,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to add member');

        toast.success('नया टीम सदस्य सफलतापूर्वक जोड़ा गया!');
        if (data.emailStatus?.message) {
          setLastEmailNotice({
            sent: Boolean(data.emailStatus.sent),
            message: String(data.emailStatus.message),
            email: formEmail.trim(),
          });
          if (data.emailStatus.sent) {
            toast.success(data.emailStatus.message, { duration: 6000 });
          } else if (formSendWelcomeEmail) {
            toast.warning(data.emailStatus.message, { duration: 8000 });
          }
        }
        if (data.generatedTempPassword) {
          setCreatedTempPassInfo({
            email: formEmail.trim(),
            password: data.generatedTempPassword,
          });
        } else {
          setCreatedTempPassInfo(null);
        }
        setMemberModalMode(null);
        await loadAll();
      } else if (memberModalMode === 'edit' && editingUser) {
        const res = await fetch(`/api/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: formFullName.trim(),
            email: formEmail.trim(),
            password: formPassword.trim() || undefined,
            phone: formPhone.trim() || null,
            bio: formBio.trim() || null,
            avatarUrl: formAvatarUrl.trim() || null,
            roleId: formRoleId,
            isActive: formIsActive,
            isVerified: formIsVerified,
            createAuthorProfile: formCreateAuthor,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update member');

        toast.success('सदस्य प्रोफ़ाइल अपडेट हो गई!');
        setMemberModalMode(null);
        await loadAll();
      }
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Error saving member'));
    } finally {
      setSavingMember(false);
    }
  };

  const handleRoleChange = async (userId: string, newRoleId: string) => {
    setBusyUserId(userId);
    try {
      const res = await fetch('/api/admin/users/role', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, roleId: newRoleId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to update role');
      }
      toast.success('पद (Role) सफलतापूर्वक बदल दिया गया!');
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Could not update role'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSendWelcomeEmail = async (u: UserRow) => {
    setSendingEmailUserId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/welcome-email`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok && !data.emailStatus) {
        throw new Error(data.error || 'Failed to send email');
      }
      const statusMsg = String(
        data.emailStatus?.message || (data.success ? 'ईमेल भेजा गया!' : 'ईमेल नहीं जा सका।')
      );
      setLastEmailNotice({
        sent: Boolean(data.success),
        message: statusMsg,
        email: u.email,
      });
      if (data.success) {
        toast.success(statusMsg, { duration: 6000 });
      } else {
        toast.warning(statusMsg, { duration: 8000 });
      }
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Could not send login email'));
    } finally {
      setSendingEmailUserId(null);
    }
  };

  const handleToggleActive = async (u: UserRow) => {
    setBusyUserId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !u.is_active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      toast.success(!u.is_active ? 'खाता सक्रिय (Activated) किया गया!' : 'खाता निलंबित (Suspended) किया गया!');
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Failed to toggle status'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRestoreUser = async (u: UserRow) => {
    setBusyUserId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restore: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to restore');
      toast.success('खाता पुनः बहाल (Restored) किया गया!');
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Restore failed'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/users/${deleteTarget.id}?permanent=${permanentDelete ? 'true' : 'false'}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success(
        permanentDelete ? 'उपयोगकर्ता स्थायी रूप से हटा दिया गया।' : 'उपयोगकर्ता को टीम से हटाया व लॉगिन ब्लॉक किया गया।'
      );
      setDeleteTarget(null);
      setPermanentDelete(false);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Could not remove user'));
    } finally {
      setDeleting(false);
    }
  };

  // Roles CRUD
  const openAddRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleLevel(6);
    setRoleDesc('');
    setRoleModalOpen(true);
  };

  const openEditRole = (r: RoleRow) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleLevel(r.level);
    setRoleDesc(r.description || '');
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRole(true);
    try {
      const method = editingRole ? 'PATCH' : 'POST';
      const payload = editingRole
        ? { id: editingRole.id, name: roleName.trim(), level: roleLevel, description: roleDesc.trim() || null }
        : { name: roleName.trim(), level: roleLevel, description: roleDesc.trim() || null };
      const res = await fetch('/api/admin/roles', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save role');
      toast.success(editingRole ? 'Role updated!' : 'Custom role created!');
      setRoleModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Role save failed'));
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    if (!confirm('क्या आप इस कस्टम पद (Role) को हटाना चाहते हैं?')) return;
    try {
      const res = await fetch(`/api/admin/roles?id=${encodeURIComponent(roleId)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete role');
      toast.success('Role deleted');
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Cannot delete role'));
    }
  };

  // Subscribers CRUD
  const handleAddSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSub(true);
    try {
      const res = await fetch('/api/admin/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: subEmail.trim(), name: subName.trim() || null, status: 'active' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('सब्सक्राइबर जोड़ा गया!');
      setSubEmail('');
      setSubName('');
      setSubModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Failed to add subscriber'));
    } finally {
      setSavingSub(false);
    }
  };

  const handleToggleSubStatus = async (s: SubscriberRow) => {
    const nextStatus = s.status === 'active' ? 'unsubscribed' : 'active';
    const res = await fetch('/api/admin/subscribers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success('Subscriber status updated');
      await loadAll();
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    if (!confirm('इस सब्सक्राइबर को सूची से हटाएँ?')) return;
    const res = await fetch(`/api/admin/subscribers?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Subscriber removed');
      await loadAll();
    }
  };

  // Authors CRUD
  const openAddAuthorModal = () => {
    const usersWithoutAuthor = users.filter((u) => !u.deleted_at && !u.authorProfile);
    const first = usersWithoutAuthor[0] || users[0];
    setEditingAuthor(null);
    setAuthorUserId(first?.id || '');
    setAuthorDisplayName(first?.full_name || '');
    setAuthorBio(first?.bio || '');
    setAuthorAvatarUrl(first?.avatar_url || '');
    setAuthorVerified(true);
    setAuthorModalOpen(true);
  };

  const openEditAuthorModal = (a: AuthorRow) => {
    setEditingAuthor(a);
    setAuthorUserId(a.user_id);
    setAuthorDisplayName(a.display_name);
    setAuthorBio(a.bio || '');
    setAuthorAvatarUrl(a.avatar_url || '');
    setAuthorVerified(Boolean(a.is_verified));
    setAuthorModalOpen(true);
  };

  const handleSaveAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAuthor(true);
    try {
      const method = editingAuthor ? 'PATCH' : 'POST';
      const payload = editingAuthor
        ? {
            id: editingAuthor.id,
            displayName: authorDisplayName.trim(),
            bio: authorBio.trim() || null,
            avatarUrl: authorAvatarUrl.trim() || null,
            isVerified: authorVerified,
          }
        : {
            userId: authorUserId,
            displayName: authorDisplayName.trim(),
            bio: authorBio.trim() || null,
            avatarUrl: authorAvatarUrl.trim() || null,
            isVerified: authorVerified,
          };
      const res = await fetch('/api/admin/authors', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save author');
      toast.success('Author profile saved!');
      setAuthorModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      toast.error(getErrMsg(err, 'Error saving author'));
    } finally {
      setSavingAuthor(false);
    }
  };

  const handleDeleteAuthor = async (id: string) => {
    if (!confirm('क्या आप इस Press Author प्रोफ़ाइल को हटाना चाहते हैं?')) return;
    const res = await fetch(`/api/admin/authors?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Author profile removed');
      await loadAll();
    } else {
      toast.error('Failed to remove author');
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      (u.phone && u.phone.toLowerCase().includes(q)) ||
      u.role?.name?.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || u.role?.slug === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && u.is_active && !u.deleted_at) ||
      (statusFilter === 'suspended' && (!u.is_active || Boolean(u.deleted_at)));
    return matchesSearch && matchesRole && matchesStatus;
  });

  const isReaderUser = (u: UserRow) =>
    (u.role?.slug || '').toLowerCase() === 'reader' || (u.role?.level ?? 100) > 49;

  const isRecentSignup = (iso?: string | null) => {
    if (!iso || !loadedAtMs) return false;
    const ts = new Date(iso).getTime();
    return Number.isFinite(ts) && loadedAtMs - ts < 7 * 24 * 60 * 60 * 1000;
  };

  // Staff Team tab: ONLY editorial/admin staff (exclude common Readers/new users)
  const staffOnlyUsers = filteredUsers.filter((u) => !isReaderUser(u));
  const totalStaffCount = users.filter((u) => !isReaderUser(u) && (includeDeleted || !u.deleted_at)).length;

  // Separate New Users / Readers list (sorted newest first)
  const readersList = filteredUsers
    .filter((u) => isReaderUser(u))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const totalReadersCount = users.filter((u) => isReaderUser(u) && (includeDeleted || !u.deleted_at)).length;
  const newReadersCount = users.filter((u) => !u.deleted_at && isReaderUser(u) && isRecentSignup(u.created_at)).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-14">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-zinc-900 via-zinc-900 to-red-950/60 text-white rounded-2xl p-6 border border-zinc-800 shadow-lg">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-widest">
            <Crown className="w-3 h-3" /> SuperAdmin Exclusive Control Center
          </div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-[#D90429]" />
            टीम, रोल, ऑथर्स व यूज़र प्रबंधन (SuperAdmin Panel)
          </h1>
          <p className="text-xs sm:text-sm text-zinc-300">
            केवल Super Admin यहाँ से नए सदस्य जोड़ सकता है, किसी का भी पद/प्रोफ़ाइल/पासवर्ड बदल सकता है, सस्पेंड या रिमूव कर सकता है और आधिकारिक Press ID बना सकता है।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openAddMemberModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> + नया सदस्य जोड़ें (Add Member)
          </button>
          <button
            type="button"
            onClick={openAddRole}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/15 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" /> नया पद (Role)
          </button>
        </div>
      </div>

      {/* Temporary Password Copy Banner */}
      {createdTempPassInfo && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 space-y-0.5">
            <p className="font-bold flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" /> नया लॉगिन तैयार है ({createdTempPassInfo.email})
            </p>
            <p className="font-mono text-xs">
              अस्थायी पासवर्ड (Temporary Password): <strong>{createdTempPassInfo.password}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdTempPassInfo.password);
                setCopiedPass(true);
                setTimeout(() => setCopiedPass(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
            >
              {copiedPass ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPass ? 'Copied' : 'Copy Password'}
            </button>
            <button
              type="button"
              onClick={() => setCreatedTempPassInfo(null)}
              className="p-1.5 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200/40 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Email Delivery Notice Banner */}
      {lastEmailNotice && (
        <div
          className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
            lastEmailNotice.sent
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <Mail className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">
                {lastEmailNotice.sent
                  ? `वेलकम ईमेल भेजा गया (${lastEmailNotice.email})`
                  : `ईमेल डिलीवरी सूचना (${lastEmailNotice.email})`}
              </p>
              <p className="text-xs opacity-90 mt-0.5">{lastEmailNotice.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastEmailNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'कुल खाते (Users)', val: meta.total, tone: 'text-zinc-900 dark:text-white' },
          { label: 'संपादकीय टीम (Staff)', val: meta.staffCount, tone: 'text-red-600 dark:text-red-400' },
          { label: 'प्रेस ऑथर्स (Authors)', val: meta.authorsCount, tone: 'text-blue-600 dark:text-blue-400' },
          { label: 'पाठक (Readers)', val: meta.readerCount, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'सब्सक्राइबर (Newsletter)', val: meta.subscriberCount, tone: 'text-purple-600 dark:text-purple-400' },
          { label: 'निलंबित (Suspended)', val: meta.suspendedCount, tone: 'text-amber-600 dark:text-amber-400' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5"
          >
            <p className="text-[11px] font-semibold text-zinc-500 truncate">{card.label}</p>
            <p className={`text-xl font-black mt-1 ${card.tone}`}>{card.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'team', label: `संपादकीय टीम / Staff (${totalStaffCount})`, icon: Users },
            {
              id: 'audience',
              label: `नए यूज़र्स / Readers (${totalReadersCount})${newReadersCount > 0 ? ` · ${newReadersCount} New` : ''}`,
              icon: UserPlus,
            },
            { id: 'roles', label: `पद व अधिकार (${roles.length})`, icon: Shield },
            { id: 'authors', label: `प्रेस ऑथर्स (${authors.length})`, icon: PenTool },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as ActiveTab)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#D90429] text-white shadow-sm'
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="नाम, ईमेल, फ़ोन या पद खोजें..."
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#D90429]"
          />
        </div>
      </div>

      {/* TAB 1: TEAM & ALL USERS */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200"
              >
                <option value="all">सभी पद (All Roles)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.slug}>
                    {r.name} (Lvl {r.level})
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
                className="text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200"
              >
                <option value="all">सभी स्टेटस</option>
                <option value="active">सक्रिय (Active)</option>
                <option value="suspended">निलंबित / हटाए गए</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDeleted}
                onChange={(e) => setIncludeDeleted(e.target.checked)}
                className="rounded border-zinc-300 text-[#D90429] focus:ring-[#D90429]"
              />
              हटाए गए (Archived) खाते भी दिखाएँ
            </label>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
            {loading ? (
              <div className="p-12 text-center text-zinc-400 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#D90429]" /> टीम डेटा लोड हो रहा है...
              </div>
            ) : staffOnlyUsers.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">कोई स्टाफ़ सदस्य नहीं मिला। नए यूज़र / Readers देखने के लिए &ldquo;नए यूज़र्स / Readers&rdquo; टैब खोलें।</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-zinc-600 dark:text-zinc-400">
                  <thead className="bg-zinc-50 dark:bg-zinc-900/50 text-zinc-900 dark:text-zinc-100 font-bold uppercase tracking-wider text-[11px] border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-3.5">सदस्य (Member)</th>
                      <th className="px-4 py-3.5">पद / रोल (Position)</th>
                      <th className="px-4 py-3.5">स्टेटस व ऑथर</th>
                      <th className="px-4 py-3.5 text-right">प्रबंधन एक्शन (Actions)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                    {staffOnlyUsers.map((user) => {
                      const isSelf = user.id === currentUserId;
                      const isBusy = busyUserId === user.id;
                      const isDeleted = Boolean(user.deleted_at);

                      return (
                        <tr
                          key={user.id}
                          className={`transition-colors ${
                            isDeleted
                              ? 'bg-red-50/40 dark:bg-red-950/10 opacity-75'
                              : 'hover:bg-zinc-50/60 dark:hover:bg-zinc-900/30'
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-[#D90429]/10 text-[#D90429] font-bold flex items-center justify-center text-xs overflow-hidden shrink-0 border border-[#D90429]/20">
                                {user.avatar_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={user.avatar_url}
                                    alt={user.full_name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  (user.full_name || 'U').charAt(0).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                                    {user.full_name || 'Anonymous'}
                                  </p>
                                  {user.is_verified && (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  )}
                                  {isSelf && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[9px] font-black uppercase">
                                      YOU
                                    </span>
                                  )}
                                </div>
                                <p className="text-zinc-400 text-[11px] truncate">{user.email}</p>
                                {user.phone && (
                                  <p className="text-zinc-500 text-[10px]">{user.phone}</p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="relative inline-block w-48">
                              <select
                                value={user.role?.id || ''}
                                disabled={isBusy || isSelf || isDeleted}
                                onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                className="w-full text-xs font-semibold bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#D90429] disabled:opacity-60"
                              >
                                <option value="" disabled>
                                  Select Position...
                                </option>
                                {roles.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {isDeleted ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                  Archived / Removed
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy || isSelf}
                                  onClick={() => handleToggleActive(user)}
                                  title={isSelf ? 'Cannot suspend yourself' : 'Click to toggle Active/Suspend'}
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer disabled:cursor-not-allowed ${
                                    user.is_active
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                      : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                                  }`}
                                >
                                  {user.is_active ? (
                                    <UserCheck className="w-3 h-3" />
                                  ) : (
                                    <UserX className="w-3 h-3" />
                                  )}
                                  {user.is_active ? 'Active' : 'Suspended'}
                                </button>
                              )}
                              {user.authorProfile && (
                                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                                  Author: {user.authorProfile.display_name}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {isDeleted ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRestoreUser(user)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditMemberModal(user)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold"
                                    title="Edit Member"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSendWelcomeEmail(user)}
                                    disabled={!user.is_active || sendingEmailUserId === user.id}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900/50 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[11px] font-semibold disabled:opacity-50"
                                    title="वेलकम / लॉगिन ईमेल भेजें"
                                  >
                                    {sendingEmailUserId === user.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Mail className="w-3.5 h-3.5" />
                                    )}
                                    Email
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedUserForCard(user)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 hover:bg-[#D90429] dark:hover:bg-[#D90429] text-white dark:text-zinc-900 dark:hover:text-white text-[11px] font-bold transition-colors"
                                    title="Press ID Card"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" /> ID Card
                                  </button>
                                </>
                              )}
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteTarget(user);
                                    setPermanentDelete(isDeleted);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-semibold"
                                  title="Remove / Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: READERS & SUBSCRIBERS */}
      {activeTab === 'audience' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Readers */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  पंजीकृत पाठक ({readersList.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  किसी भी Reader को एक क्लिक में Reporter या Editor प्रमोट करें या रिमूव करें।
                </p>
              </div>
            </div>

            {readersList.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">कोई नया यूज़र / Reader खाता नहीं मिला।</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {readersList.map((u) => {
                  const isNew = isRecentSignup(u.created_at);
                  const isDeleted = Boolean(u.deleted_at);
                  return (
                    <div key={u.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-red-50 text-[#D71920] font-black flex items-center justify-center text-xs overflow-hidden shrink-0 border border-red-200">
                          {u.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={u.avatar_url} alt={u.full_name} className="w-full h-full object-cover" />
                          ) : (
                            (u.full_name || 'U').charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-[#171A21] truncate">
                              {u.full_name || 'Anonymous'}
                            </p>
                            {u.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                            {isNew && !isDeleted && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black uppercase tracking-wider">
                                NEW
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                          {u.phone && <p className="text-[10px] text-slate-400">{u.phone}</p>}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {isDeleted ? (
                          <button
                            type="button"
                            onClick={() => handleRestoreUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                        ) : (
                          <>
                            <select
                              value={u.role?.id || ''}
                              onChange={(e) => handleRoleChange(u.id, e.target.value)}
                              className="text-[11px] font-semibold bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[#171A21]"
                            >
                              {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => openEditMemberModal(u)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:border-[#D71920] hover:text-[#D71920] text-[11px] font-semibold cursor-pointer"
                              title="Edit User"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSendWelcomeEmail(u)}
                              disabled={!u.is_active || sendingEmailUserId === u.id}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                              title="Email भेजें"
                            >
                              {sendingEmailUserId === u.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Mail className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget(u);
                                setPermanentDelete(false);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Remove User"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Newsletter Subscribers */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  न्यूज़लेटर सब्सक्राइबर ({subscribers.length})
                </h2>
                <p className="text-xs text-zinc-500">ईमेल सब्सक्रिप्शन जोड़ें, स्टेटस बदलें या हटाएँ।</p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            {subscribers.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">कोई सब्सक्राइबर नहीं मिला।</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {subscribers.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {s.name || 'Subscriber'}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">{s.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSubStatus(s)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          s.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {s.status}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubscriber(s.id)}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ROLES & ACCESS MATRIX */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-500">
              नोट: केवल Level 0 (<strong>Super Admin</strong>) के पास टीम, रोल, ऑथर्स व सिस्टम सेटिंग्स जोड़ने/बदलने/हटाने का अधिकार है।
            </p>
            <button
              type="button"
              onClick={openAddRole}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Role
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                      Level {r.level}
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-500">
                      {r.memberCount ?? 0} Members
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white mt-2">
                    {r.name}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-400">{r.slug}</p>
                  {r.description && (
                    <p className="text-xs text-zinc-500 mt-1.5">{r.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    {r.is_system ? 'System Role' : 'Custom Role'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {r.slug !== 'super-admin' && (
                      <button
                        type="button"
                        onClick={() => openEditRole(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    )}
                    {!r.is_system && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(r.id)}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PRESS AUTHORS */}
      {activeTab === 'authors' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-500">
              वे पत्रकार व लेखक जिनकी बाइलाइन खबरें वेबसाइट पर दिखती हैं — इन्हें जोड़ें, वेरिफ़ाई करें या हटाएँ।
            </p>
            <button
              type="button"
              onClick={openAddAuthorModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> + Add Author Profile
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {authors.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-black text-base text-[#D90429] shrink-0">
                    {a.avatar_url || a.user?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.avatar_url || a.user?.avatar_url || ''}
                        alt={a.display_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      a.display_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                        {a.display_name}
                      </h3>
                      {a.is_verified && <BadgeCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">{a.user?.email}</p>
                    <p className="text-[11px] font-semibold text-zinc-500 mt-0.5">
                      {a.articleCount ?? 0} Articles Published
                    </p>
                  </div>
                </div>

                {a.bio && <p className="text-xs text-zinc-500 line-clamp-2">{a.bio}</p>}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => openEditAuthorModal(a)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAuthor(a.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ADD / EDIT MEMBER MODAL */}
      {memberModalMode && (
        <Portal lockScroll onEscape={() => setMemberModalMode(null)}>
          <div className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                {memberModalMode === 'add' ? <UserPlus className="w-5 h-5 text-[#D90429]" /> : <Pencil className="w-5 h-5 text-[#D90429]" />}
                {memberModalMode === 'add' ? 'नया टीम सदस्य जोड़ें (Add Member)' : 'सदस्य एडिट करें (Edit Member)'}
              </h2>
              <button
                type="button"
                onClick={() => setMemberModalMode(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    पूरा नाम *
                  </label>
                  <input
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    ईमेल पता *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="reporter@khabarcut.in"
                    className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    {memberModalMode === 'add' ? 'पासवर्ड (खाली छोड़ने पर ऑटो बनेगा)' : 'नया पासवर्ड (वैकल्पिक)'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="कम से कम 8 अक्षर"
                      className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent pl-3 pr-9 py-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-2 text-zinc-400"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    फ़ोन नंबर
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  पद / रोल (Position) *
                </label>
                <select
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(e.target.value)}
                  disabled={editingUser?.id === currentUserId}
                  className="w-full text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2.5"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Level {r.level})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  प्रोफ़ाइल बायो (Bio)
                </label>
                <textarea
                  rows={2}
                  value={formBio}
                  onChange={(e) => setFormBio(e.target.value)}
                  placeholder="संपादक / संवाददाता का परिचय..."
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  फ़ोटो URL (वैकल्पिक)
                </label>
                <input
                  type="url"
                  value={formAvatarUrl}
                  onChange={(e) => setFormAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    disabled={editingUser?.id === currentUserId}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="rounded border-zinc-300 text-[#D90429]"
                  />
                  सक्रिय खाता (Active)
                </label>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsVerified}
                    onChange={(e) => setFormIsVerified(e.target.checked)}
                    className="rounded border-zinc-300 text-[#D90429]"
                  />
                  वेरिफ़ाइड बैज (Verified)
                </label>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formCreateAuthor}
                    onChange={(e) => setFormCreateAuthor(e.target.checked)}
                    className="rounded border-zinc-300 text-[#D90429]"
                  />
                  Press Author प्रोफ़ाइल लिंक/सिंक करें
                </label>
                {memberModalMode === 'add' && (
                  <label className="w-full inline-flex items-center gap-2 font-semibold cursor-pointer rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20 px-3 py-2 text-emerald-800 dark:text-emerald-300">
                    <input
                      type="checkbox"
                      checked={formSendWelcomeEmail}
                      onChange={(e) => setFormSendWelcomeEmail(e.target.checked)}
                      className="rounded border-emerald-400 text-emerald-600"
                    />
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    सेव करते ही वेलकम व लॉगिन ईमेल तुरंत भेजें
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setMemberModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {savingMember && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {memberModalMode === 'add' ? 'सदस्य जोड़ें' : 'बदलाव सहेजें'}
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}

      {/* DELETE / REMOVE MEMBER MODAL */}
      {deleteTarget && (
        <Portal lockScroll onEscape={() => setDeleteTarget(null)}>
          <div className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  सदस्य को हटाएँ: {deleteTarget.full_name}
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  ({deleteTarget.email}) — हटाने पर इस सदस्य का लॉगिन एक्सेस तुरंत बंद हो जाएगा।
                </p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={permanentDelete}
                onChange={(e) => setPermanentDelete(e.target.checked)}
                className="mt-0.5 rounded border-red-300 text-red-600"
              />
              <span>
                <strong className="text-red-700 dark:text-red-400">स्थायी रूप से डिलीट करें (Permanent Delete)</strong>
                <span className="block text-[11px] text-zinc-500">
                  Supabase Auth और डेटाबेस से पूरा खाता हटाने के लिए चुनें (प्रकाशित खबरों का इतिहास सुरक्षित रहेगा)।
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                हाँ, हटाएँ
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}

      {/* ADD / EDIT ROLE MODAL */}
      {roleModalOpen && (
        <Portal lockScroll onEscape={() => setRoleModalOpen(false)}>
          <div className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {editingRole ? 'रोल एडिट करें' : 'नया कस्टम पद (Role) बनाएँ'}
              </h3>
              <button type="button" onClick={() => setRoleModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRole} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Role Name *
                </label>
                <input
                  type="text"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. Bureau Chief"
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Access Level (1 = highest staff, 50+ = audience) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={roleLevel}
                  onChange={(e) => setRoleLevel(Number(e.target.value))}
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  विवरण (Description)
                </label>
                <input
                  type="text"
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  placeholder="Optional role summary"
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold"
                >
                  {savingRole && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}

      {/* ADD SUBSCRIBER MODAL */}
      {subModalOpen && (
        <Portal lockScroll onEscape={() => setSubModalOpen(false)}>
          <div className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">नया सब्सक्राइबर जोड़ें</h3>
              <button type="button" onClick={() => setSubModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubscriber} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  नाम (Name)
                </label>
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Optional Name"
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  ईमेल पता (Email) *
                </label>
                <input
                  type="email"
                  required
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold"
                >
                  {savingSub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Add Subscriber
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}

      {/* ADD / EDIT AUTHOR MODAL */}
      {authorModalOpen && (
        <Portal lockScroll onEscape={() => setAuthorModalOpen(false)}>
          <div className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {editingAuthor ? 'Author प्रोफ़ाइल एडिट करें' : 'नया Press Author जोड़ें'}
              </h3>
              <button type="button" onClick={() => setAuthorModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAuthor} className="space-y-4">
              {!editingAuthor && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Linked User *
                  </label>
                  <select
                    value={authorUserId}
                    onChange={(e) => {
                      const uid = e.target.value;
                      setAuthorUserId(uid);
                      const picked = users.find((u) => u.id === uid);
                      if (picked) {
                        setAuthorDisplayName(picked.full_name || '');
                        setAuthorBio(picked.bio || '');
                        setAuthorAvatarUrl(picked.avatar_url || '');
                      }
                    }}
                    className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2.5"
                  >
                    {users
                      .filter((u) => !u.deleted_at)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.email})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={authorDisplayName}
                  onChange={(e) => setAuthorDisplayName(e.target.value)}
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2.5"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Bio
                </label>
                <textarea
                  rows={2}
                  value={authorBio}
                  onChange={(e) => setAuthorBio(e.target.value)}
                  className="w-full text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={authorVerified}
                  onChange={(e) => setAuthorVerified(e.target.checked)}
                  className="rounded border-zinc-300 text-[#D90429]"
                />
                Verified Journalist Badge
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAuthorModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAuthor}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold"
                >
                  {savingAuthor && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Author
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}

      {/* Press ID Card Modal */}
      {selectedUserForCard && (
        <PressIdCardModal
          user={selectedUserForCard}
          onClose={() => setSelectedUserForCard(null)}
        />
      )}
    </div>
  );
}
