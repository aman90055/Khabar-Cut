'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { Portal } from '@/components/ui/portal';
import {
  DollarSign,
  Plus,
  Search,
  CheckCircle2,
  X,
  TrendingUp,
  Users,
  Briefcase,
  Trash2,
  Phone,
  Mail,
  MessageCircle,
  Download,
  Columns3,
  List,
  ArrowRight,
  Building2,
  MapPin,
  Calendar,
  Clock,
  FileText,
  Sparkles,
  RotateCcw,
} from 'lucide-react';

interface Lead {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  designation?: string;
  source: string;
  status: string;
  pipelineStage: number;
  value?: number;
  currency: string;
  assignedTo?: string;
  city?: string;
  state?: string;
  notes?: string;
  lastContactedAt?: string;
  expectedCloseAt?: string;
  createdAt: string;
}

interface PipelineStat {
  status: string;
  count: number;
  totalValue: number;
}

interface LeadNote {
  id: string;
  leadId?: string;
  authorId?: string;
  type: string;
  content: string;
  createdAt?: string;
  created_at?: string;
}

const STAGES = [
  { status: 'NEW', label: 'New', hi: 'नई लीड', color: '#6366f1', soft: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 ring-indigo-500/20' },
  { status: 'CONTACTED', label: 'Contacted', hi: 'संपर्क हुआ', color: '#f59e0b', soft: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/20' },
  { status: 'QUALIFIED', label: 'Qualified', hi: 'योग्य लीड', color: '#3b82f6', soft: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 ring-blue-500/20' },
  { status: 'PROPOSAL_SENT', label: 'Proposal', hi: 'प्रस्ताव भेजा', color: '#8b5cf6', soft: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 ring-purple-500/20' },
  { status: 'NEGOTIATION', label: 'Negotiation', hi: 'बातचीत', color: '#ec4899', soft: 'bg-pink-500/12 text-pink-700 dark:text-pink-300 ring-pink-500/20' },
  { status: 'WON', label: 'Won', hi: 'डील पक्की', color: '#10b981', soft: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20' },
  { status: 'LOST', label: 'Lost', hi: 'खोया', color: '#ef4444', soft: 'bg-red-500/12 text-red-700 dark:text-red-300 ring-red-500/20' },
] as const;

const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  COLD_CALL: 'Cold Call',
  EMAIL: 'Email',
  SOCIAL_MEDIA: 'Social Media',
  ADVERTISEMENT: 'Advertisement',
  EVENT: 'Event',
  PARTNER: 'Partner',
  OTHER: 'Other',
};

const NOTE_TYPES = [
  { key: 'GENERAL', label: 'नोट', icon: FileText },
  { key: 'CALL', label: 'कॉल', icon: Phone },
  { key: 'EMAIL', label: 'ईमेल', icon: Mail },
  { key: 'WHATSAPP', label: 'व्हाट्सएप', icon: MessageCircle },
  { key: 'MEETING', label: 'मीटिंग', icon: Users },
] as const;

const formatCurrency = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'LD';

const sanitizePhoneForWa = (phone?: string) => {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const csvCell = (val: string | number | undefined) => {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export default function CRMPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [pipelineStats, setPipelineStats] = useState<PipelineStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<Lead | null>(null);
  const [leadNotes, setLeadNotes] = useState<LeadNote[]>([]);
  const [noteContent, setNoteContent] = useState('');
  const [noteType, setNoteType] = useState('GENERAL');
  const [addingNote, setAddingNote] = useState(false);
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [showAddModal, setShowAddModal] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);
  const [newLead, setNewLead] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    designation: '',
    value: '',
    source: 'WEBSITE',
    status: 'NEW',
    city: '',
    notes: '',
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLeads = useCallback(async () => {
    const params = new URLSearchParams({ page: '1', limit: '50' });
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (statusFilter) params.set('status', statusFilter);
    try {
      const res = await fetch(`/api/admin/crm/leads?${params}`);
      const json = await res.json();
      if (json.success) {
        setLeads(json.data);
        setPipelineStats(json.pipelineStats || []);
      }
    } catch (err) {
      console.error('Failed to fetch CRM leads:', err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: '1', limit: '50' });
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (statusFilter) params.set('status', statusFilter);

    fetch(`/api/admin/crm/leads?${params}`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json.success) {
          setLeads(json.data);
          setPipelineStats(json.pipelineStats || []);
        }
      })
      .catch((err) => console.error('Failed to fetch CRM leads:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    const leadId = selected?.id;
    let cancelled = false;
    if (!leadId) return;
    fetch(`/api/admin/crm/leads/${leadId}/notes`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.success) setLeadNotes(d.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.name.trim()) return;
    setCreatingLead(true);
    try {
      const stage = STAGES.findIndex((s) => s.status === newLead.status);
      const res = await fetch('/api/admin/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newLead,
          value: newLead.value ? parseFloat(newLead.value) : undefined,
          pipelineStage: stage >= 0 ? stage : 0,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setNewLead({
          name: '',
          email: '',
          phone: '',
          company: '',
          designation: '',
          value: '',
          source: 'WEBSITE',
          status: 'NEW',
          city: '',
          notes: '',
        });
        toast.success('नई लीड सफलतापूर्वक जोड़ी गई');
        void fetchLeads();
      } else {
        toast.error(json.error || 'Failed to create lead');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error creating lead');
    } finally {
      setCreatingLead(false);
    }
  };

  const updateLeadStatus = async (id: string, status: string) => {
    const stage = STAGES.findIndex((s) => s.status === status);
    setSelected((prev) => (prev && prev.id === id ? { ...prev, status, pipelineStage: stage } : prev));
    try {
      const res = await fetch(`/api/admin/crm/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, pipelineStage: stage >= 0 ? stage : 0 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update lead status');
      }
      toast.success(`स्टेटस "${STAGES.find((s) => s.status === status)?.label || status}" अपडेट हुआ`);
      void fetchLeads();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/crm/leads/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to delete lead');
      }
      toast.success('लीड हटा दी गई');
      if (selected?.id === id) {
        setSelected(null);
        setLeadNotes([]);
      }
      void fetchLeads();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const addNote = async () => {
    if (!selected || !noteContent.trim()) return;
    setAddingNote(true);
    try {
      const res = await fetch(`/api/admin/crm/leads/${selected.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: noteType,
          content: noteContent.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.data) {
        setLeadNotes((prev) => [data.data, ...prev]);
        setNoteContent('');
        toast.success('गतिविधि लॉग सेव हो गया');
      } else {
        throw new Error(data.error || 'Failed to save activity');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Activity save failed');
    } finally {
      setAddingNote(false);
    }
  };

  const handleExportCsv = () => {
    if (leads.length === 0) {
      toast.error('एक्सपोर्ट करने के लिए कोई लीड नहीं है');
      return;
    }
    const headers = ['Name', 'Company', 'Email', 'Phone', 'Source', 'Status', 'Value (INR)', 'City', 'Created'];
    const rows = leads.map((l) => [
      csvCell(l.name),
      csvCell(l.company),
      csvCell(l.email),
      csvCell(l.phone),
      csvCell(l.source),
      csvCell(l.status),
      csvCell(l.value ?? ''),
      csvCell(l.city),
      csvCell(l.createdAt ? new Date(l.createdAt).toLocaleDateString('en-IN') : ''),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khabarcut-crm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${leads.length} लीड्स CSV में डाउनलोड हो गईं`);
  };

  const { totalPipelineValue, totalLeads, wonLeads, activeLeads, conversionRate } = useMemo(() => {
    const totalVal = pipelineStats.reduce((sum, s) => sum + s.totalValue, 0);
    const total = pipelineStats.reduce((sum, s) => sum + s.count, 0);
    const won = pipelineStats.find((s) => s.status === 'WON')?.count || 0;
    const lost = pipelineStats.find((s) => s.status === 'LOST')?.count || 0;
    return {
      totalPipelineValue: totalVal,
      totalLeads: total,
      wonLeads: won,
      activeLeads: Math.max(total - won - lost, 0),
      conversionRate: total > 0 ? (won / total) * 100 : 0,
    };
  }, [pipelineStats]);

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.04] text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0D1320] focus:outline-none focus:ring-2 focus:ring-[#D90429]/30 focus:border-[#D90429] transition-all';

  return (
    <div className="space-y-6 pb-8">
      {/* ── Editorial CRM Header Banner ── */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] p-5 sm:p-7 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(217,4,41,0.12),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(217,4,41,0.22),transparent_70%)]"
        />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-[#D90429]/15 border border-rose-200/70 dark:border-[#D90429]/30 text-[10px] font-black uppercase tracking-widest text-[#D90429] dark:text-rose-300">
              <Sparkles className="w-3 h-3" /> Revenue &amp; Sales Pipeline
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Lead Management CRM
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              विज्ञापन लीड्स, स्पॉन्सरशिप डील, फ़ॉलो-अप नोट्स और सेल पाइपलाइन का लाइव कंट्रोल सेंटर।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D90429] to-rose-600 hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md shadow-red-900/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Lead
            </button>
          </div>
        </div>
      </section>

      {/* ── 4 Modern KPI Cards ── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Leads',
            value: totalLeads.toLocaleString('en-IN'),
            sub: `${activeLeads} सक्रिय पाइपलाइन में`,
            icon: Users,
            iconCls: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
            bar: 'from-blue-500 to-cyan-400',
          },
          {
            label: 'Pipeline Value',
            value: formatCurrency(totalPipelineValue),
            sub: 'कुल अनुमानित डील वैल्यू',
            icon: DollarSign,
            iconCls: 'bg-rose-50 text-[#D90429] dark:bg-[#D90429]/15 dark:text-rose-400',
            bar: 'from-[#D90429] to-orange-500',
          },
          {
            label: 'Conversion Rate',
            value: `${conversionRate.toFixed(1)}%`,
            sub: 'कुल से Won अनुपात',
            icon: TrendingUp,
            iconCls: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
            bar: 'from-violet-500 to-fuchsia-500',
          },
          {
            label: 'Won Deals',
            value: wonLeads.toLocaleString('en-IN'),
            sub: 'सफलतापूर्वक क्लोज़ हुईं',
            icon: CheckCircle2,
            iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
            bar: 'from-emerald-500 to-teal-400',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="group relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] p-5 shadow-sm hover:shadow-md transition-all"
          >
            <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${kpi.bar} opacity-80`} />
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {kpi.label}
              </p>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpi.iconCls}`}>
                <kpi.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums mt-3 leading-none">
              {kpi.value}
            </p>
            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-2">
              {kpi.sub}
            </p>
          </div>
        ))}
      </section>

      {/* ── Visual Sales Pipeline Funnel ── */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Sales Pipeline Funnel
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              किसी भी स्टेज पर क्लिक कर के नीचे की लीड्स फ़िल्टर करें
            </p>
          </div>
          {statusFilter && (
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> सभी दिखाएं
            </button>
          )}
        </div>

        {/* Proportional Colored Funnel Bar */}
        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden flex gap-0.5">
          {STAGES.map((stage) => {
            const count = pipelineStats.find((s) => s.status === stage.status)?.count || 0;
            if (count === 0 || totalLeads === 0) return null;
            const pct = (count / totalLeads) * 100;
            return (
              <button
                key={stage.status}
                type="button"
                title={`${stage.label}: ${count}`}
                onClick={() => setStatusFilter(stage.status === statusFilter ? '' : stage.status)}
                className="h-full transition-all hover:brightness-110 cursor-pointer"
                style={{ width: `${Math.max(pct, 3)}%`, backgroundColor: stage.color }}
              />
            );
          })}
        </div>

        {/* Clickable Stage Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {STAGES.map((stage) => {
            const stat = pipelineStats.find((s) => s.status === stage.status);
            const active = statusFilter === stage.status;
            return (
              <button
                key={stage.status}
                type="button"
                onClick={() => setStatusFilter(active ? '' : stage.status)}
                className={`group rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-50 dark:bg-white/[0.06] shadow-md -translate-y-0.5'
                    : 'border-slate-200/70 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/15 bg-slate-50/40 dark:bg-white/[0.02]'
                }`}
                style={active ? { borderColor: stage.color } : undefined}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stage.color }} />
                  <span className="text-[10px] font-bold text-slate-400">
                    {totalLeads > 0 ? `${Math.round(((stat?.count || 0) / totalLeads) * 100)}%` : '0%'}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                  {stage.label}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">{stage.hi}</p>
                <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums mt-2 leading-none">
                  {stat?.count || 0}
                </p>
                <p className="text-[10px] font-semibold text-slate-400 tabular-nums mt-1 truncate">
                  {(stat?.totalValue || 0) > 0 ? formatCurrency(stat!.totalValue) : '₹0'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Search & View Switcher Toolbar ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="नाम, ईमेल, फ़ोन या कंपनी से लीड खोजें..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1320] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D90429]/25 focus:border-[#D90429] transition-all shadow-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1320] p-1 shadow-sm self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setView('table')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              view === 'table'
                ? 'bg-[#D90429] text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setView('kanban')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              view === 'kanban'
                ? 'bg-[#D90429] text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" /> Kanban
          </button>
        </div>
      </div>

      {/* ── Leads Workspace: Kanban vs Table ── */}
      {view === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage, stageIndex) => {
            const stageLeads = leads.filter((l) => l.status === stage.status);
            const stageSum = stageLeads.reduce((s, l) => s + (l.value || 0), 0);
            const nextStage = STAGES[stageIndex + 1];
            return (
              <div
                key={stage.status}
                className="flex-none w-[290px] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] flex flex-col shadow-sm overflow-hidden"
              >
                <div className="h-[3px] w-full" style={{ backgroundColor: stage.color }} />
                <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {stage.label}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.08] text-[10px] font-black text-slate-600 dark:text-slate-300 tabular-nums">
                        {stageLeads.length}
                      </span>
                    </div>
                    {stageSum > 0 && (
                      <p className="text-[10px] font-semibold text-slate-400 mt-0.5 tabular-nums">
                        {formatCurrency(stageSum)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-3 space-y-2.5 max-h-[500px] overflow-y-auto flex-1 bg-slate-50/50 dark:bg-black/15">
                  {stageLeads.length === 0 ? (
                    <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-white/10">
                      <p className="text-[11px] font-medium text-slate-400">कोई लीड नहीं</p>
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        onClick={() => setSelected(lead)}
                        className="group p-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#11192A] hover:border-[#D90429]/50 hover:shadow-md cursor-pointer space-y-2.5 transition-all"
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                            style={{ backgroundColor: stage.color }}
                          >
                            {getInitials(lead.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate group-hover:text-[#D90429] transition-colors">
                              {lead.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {lead.company || lead.email || lead.phone || 'Direct'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                          <span className="text-xs font-black text-slate-900 dark:text-slate-100 tabular-nums">
                            {lead.value ? formatCurrency(lead.value) : '—'}
                          </span>
                          {nextStage && stage.status !== 'WON' && stage.status !== 'LOST' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void updateLeadStatus(lead.id, nextStage.status);
                              }}
                              title={`Move to ${nextStage.label}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-[#D90429] hover:text-white transition-colors cursor-pointer"
                            >
                              {nextStage.label} <ArrowRight className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.03]">
                  {['Lead', 'Company', 'Source', 'Status', 'Value', 'Quick Reach', 'Actions'].map((h) => (
                    <th
                      key={h}
                      className="text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider py-3.5 px-4"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 7 }).map((__, j) => (
                        <td key={j} className="px-4 py-4">
                          <div className="h-4 bg-slate-100 dark:bg-white/[0.06] rounded-lg animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : leads.length > 0 ? (
                  leads.map((lead) => {
                    const stage = STAGES.find((s) => s.status === lead.status);
                    const waPhone = sanitizePhoneForWa(lead.phone);
                    return (
                      <tr
                        key={lead.id}
                        className="group hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0 shadow-sm"
                              style={{ backgroundColor: stage?.color || '#64748b' }}
                            >
                              {getInitials(lead.name)}
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setSelected(lead)}
                                className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#D90429] transition-colors truncate block cursor-pointer"
                              >
                                {lead.name}
                              </button>
                              <p className="text-[11px] text-slate-400 truncate">
                                {lead.email || lead.phone || '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                            {lead.company || '—'}
                          </p>
                          {lead.designation && (
                            <p className="text-[11px] text-slate-400">{lead.designation}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300">
                            {SOURCE_LABELS[lead.source] || lead.source}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ring-1 ring-inset ${
                              stage?.soft || 'bg-slate-100 text-slate-600 ring-slate-200'
                            }`}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: stage?.color || '#64748b' }}
                            />
                            {stage?.label || lead.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-sm font-black text-slate-900 dark:text-white tabular-nums">
                          {lead.value ? formatCurrency(lead.value) : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            {lead.phone && (
                              <a
                                href={`tel:${lead.phone}`}
                                title="Call"
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="WhatsApp"
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {lead.email && (
                              <a
                                href={`mailto:${lead.email}`}
                                title="Email"
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:bg-violet-100 dark:hover:bg-violet-500/20"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {!lead.phone && !lead.email && (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelected(lead)}
                              className="px-3 py-1.5 text-xs font-bold border border-slate-200 dark:border-white/10 rounded-lg text-slate-700 dark:text-slate-200 hover:border-[#D90429]/50 hover:text-[#D90429] transition-colors cursor-pointer"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLead(lead.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                              title="Delete lead"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-20 text-center">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-3">
                        <Briefcase className="w-7 h-7 text-slate-400" />
                      </div>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        अभी कोई लीड नहीं मिली
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        नई विज्ञापन या स्पॉन्सरशिप लीड जोड़कर शुरुआत करें।
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAddModal(true)}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D90429] text-white text-xs font-bold hover:brightness-110 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add First Lead
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Slide-Over Right Lead Detail Drawer ── */}
      {selected && (
        <Portal lockScroll onEscape={() => setSelected(null)}>
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[9000] flex justify-end"
            onClick={() => setSelected(null)}
          >
          <div
            className="w-full max-w-lg h-full bg-white dark:bg-[#0B101C] border-l border-slate-200 dark:border-white/10 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-white/[0.08] space-y-4 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-base font-black shadow-md shrink-0"
                    style={{
                      backgroundColor:
                        STAGES.find((s) => s.status === selected.status)?.color || '#D90429',
                    }}
                  >
                    {getInitials(selected.name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-lg text-slate-900 dark:text-white truncate">
                      {selected.name}
                    </h3>
                    {selected.company && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate mt-0.5">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        {selected.designation ? `${selected.designation} @ ` : ''}
                        {selected.company}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close drawer"
                  className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 1-Click Quick Reach Buttons */}
              <div className="flex flex-wrap gap-2">
                {selected.phone && (
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-bold hover:brightness-95"
                  >
                    <Phone className="w-3.5 h-3.5" /> कॉल करें
                  </a>
                )}
                {sanitizePhoneForWa(selected.phone) && (
                  <a
                    href={`https://wa.me/${sanitizePhoneForWa(selected.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:brightness-95"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                )}
                {selected.email && (
                  <a
                    href={`mailto:${selected.email}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 text-xs font-bold hover:brightness-95"
                  >
                    <Mail className="w-3.5 h-3.5" /> ईमेल भेजें
                  </a>
                )}
              </div>

              {/* Stage Switcher */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                  स्टेज बदलें (Move Stage)
                </p>
                <div className="flex gap-1.5 flex-wrap">
                  {STAGES.map((stage) => {
                    const current = stage.status === selected.status;
                    return (
                      <button
                        key={stage.status}
                        type="button"
                        onClick={() => !current && void updateLeadStatus(selected.id, stage.status)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                          current
                            ? 'text-white shadow-sm scale-[1.02]'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                        }`}
                        style={current ? { backgroundColor: stage.color } : undefined}
                      >
                        {stage.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Deal Value', value: selected.value ? formatCurrency(selected.value) : '—', icon: DollarSign, highlight: true },
                  { label: 'Source', value: SOURCE_LABELS[selected.source] || selected.source, icon: Sparkles },
                  { label: 'Email', value: selected.email || '—', icon: Mail },
                  { label: 'Phone', value: selected.phone || '—', icon: Phone },
                  { label: 'Location', value: [selected.city, selected.state].filter(Boolean).join(', ') || '—', icon: MapPin },
                  {
                    label: 'Expected Close',
                    value: selected.expectedCloseAt ? new Date(selected.expectedCloseAt).toLocaleDateString('en-IN') : '—',
                    icon: Calendar,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/60 dark:bg-white/[0.03] p-3"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <item.icon className="w-3 h-3" /> {item.label}
                    </p>
                    <p
                      className={`text-xs sm:text-sm font-bold mt-1 truncate ${
                        item.highlight ? 'text-[#D90429] dark:text-rose-400 tabular-nums' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Add Activity Log */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/40 dark:bg-white/[0.02] p-4 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Add Activity Log
                </h4>
                <div className="flex gap-1.5 flex-wrap">
                  {NOTE_TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setNoteType(t.key)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        noteType === t.key
                          ? 'bg-[#D90429] text-white shadow-sm'
                          : 'bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <t.icon className="w-3 h-3" /> {t.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="कॉल डिटेल, मीटिंग नोट्स या फ़ॉलो-अप लिखें..."
                  rows={3}
                  className={`${inputCls} resize-none`}
                />
                <button
                  type="button"
                  onClick={() => void addNote()}
                  disabled={addingNote || !noteContent.trim()}
                  className="w-full py-2.5 bg-gradient-to-r from-[#D90429] to-rose-600 hover:brightness-110 text-white rounded-xl text-xs font-bold disabled:opacity-50 transition-all cursor-pointer shadow-sm"
                >
                  {addingNote ? 'सेव हो रहा है...' : 'गतिविधि सेव करें (Save Activity)'}
                </button>
              </div>

              {/* Vertical Activity Timeline */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#D90429]" />
                  Activity Timeline ({leadNotes.length})
                </h4>
                {leadNotes.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 rounded-xl border border-dashed border-slate-200 dark:border-white/10">
                    अभी कोई गतिविधि लॉग नहीं है।
                  </p>
                ) : (
                  <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-white/10">
                    {leadNotes.map((note) => (
                      <div key={note.id} className="relative">
                        <span className="absolute -left-5 top-3 w-3.5 h-3.5 rounded-full bg-white dark:bg-[#0B101C] border-2 border-[#D90429]" />
                        <div className="p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.03] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 dark:bg-[#D90429]/20 text-[#D90429] dark:text-rose-300">
                              {note.type}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {(note.createdAt || note.created_at)
                                ? new Date(note.createdAt || note.created_at || '').toLocaleString('en-IN', {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                  })
                                : 'Just now'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                            {note.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        </Portal>
      )}

      {/* ── Add Lead Modal ── */}
      {showAddModal && (
        <Portal lockScroll onEscape={() => setShowAddModal(false)}>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9000] flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setShowAddModal(false)}
          >
          <div
            className="bg-white dark:bg-[#0D1320] rounded-3xl max-w-xl w-full border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02]">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  नई सेल्स लीड जोड़ें
                </h3>
                <p className="text-[11px] text-slate-400">Ad / Sponsorship inquiry details</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-xl bg-slate-200/70 dark:bg-white/[0.08] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLead.name}
                    onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                    placeholder="उदा. राहुल शर्मा"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={newLead.company}
                    onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                    placeholder="उदा. Tata Motors"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={newLead.email}
                    onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                    placeholder="client@example.com"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={newLead.phone}
                    onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                    placeholder="+91 9876543210"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Deal Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newLead.value}
                    onChange={(e) => setNewLead({ ...newLead, value: e.target.value })}
                    placeholder="50000"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Source
                  </label>
                  <select
                    value={newLead.source}
                    onChange={(e) => setNewLead({ ...newLead, source: e.target.value })}
                    className={inputCls}
                  >
                    {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    Initial Stage
                  </label>
                  <select
                    value={newLead.status}
                    onChange={(e) => setNewLead({ ...newLead, status: e.target.value })}
                    className={inputCls}
                  >
                    {STAGES.map((s) => (
                      <option key={s.status} value={s.status}>
                        {s.label} ({s.hi})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={newLead.city}
                    onChange={(e) => setNewLead({ ...newLead, city: e.target.value })}
                    placeholder="Ranchi / Delhi"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                  Notes / Campaign Requirement
                </label>
                <textarea
                  value={newLead.notes}
                  onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                  placeholder="प्रस्तावित बैनर स्लॉट, अभियान तिथियाँ आदि..."
                  rows={2}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingLead || !newLead.name.trim()}
                  className="px-5 py-2.5 bg-gradient-to-r from-[#D90429] to-rose-600 hover:brightness-110 text-white rounded-xl text-xs font-bold disabled:opacity-50 shadow-md shadow-red-900/20 cursor-pointer"
                >
                  {creatingLead ? 'बनाया जा रहा है...' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
