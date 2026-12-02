import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  MessageSquare,
  ArrowUpRight,
  ArrowDownLeft,
  Send,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Field, Input, Select, Textarea, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import {
  CONTACT_DEPTS,
  COMM_CHANNELS,
  FOLLOW_UP_STATUSES,
  STAFF_TEAMS,
} from '@/services/adminService';
import { formatDateTime, whatsappUrl } from '@/utils/format';

const DIRECTIONS = ['Outgoing', 'Incoming'];
const TAG_COLORS = [
  'bg-sky-500/15 text-sky-300 border-sky-500/40',
  'bg-violet-500/15 text-violet-300 border-violet-500/40',
  'bg-amber-500/15 text-amber-300 border-amber-500/40',
  'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  'bg-rose-500/15 text-rose-300 border-rose-500/40',
];

function tagColor(tag) {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
}

function tagClassName(tag) {
  return `rounded-full px-2 py-0.5 text-[10px] font-medium border ${tagColor(tag)}`;
}

// Render "@FRT @Ahmed text" with highlighted badges.
function TaggedText({ text }) {
  if (!text) return null;
  const parts = text.split(/(@[\w&/.\- ]+?)(?=\s|$)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('@') ? (
          <span key={i} className={`inline-flex items-center mx-0.5 ${tagClassName(part.slice(1))}`}>
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

function TagInput({ suggestions, value, onChange }) {
  const [draft, setDraft] = useState('');
  const options = suggestions.filter((s) => !value.includes(s));
  const add = (tag) => {
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft('');
  };

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft.replace(/^@/, '').trim());
            }
          }}
          placeholder="Type @ to tag a person or team, then press Enter…"
          className="text-sm"
        />
        {draft.trim() && (
          <div className="absolute z-10 left-0 right-0 mt-1 rounded-lg border border-slate-700 bg-slate-900 shadow-xl max-h-40 overflow-y-auto">
            {options
              .filter((s) => s.toLowerCase().includes(draft.replace(/^@/, '').toLowerCase()))
              .slice(0, 8)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => add(s)}
                  className="block w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-sky-500/10 hover:text-sky-200"
                >
                  @{s}
                </button>
              ))}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((tag) => (
            <span key={tag} className={`inline-flex items-center gap-1 ${tagClassName(tag)}`}>
              @{tag}
              <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))}>
                <X size={9} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function CommModal({ open, initial, onClose, onSubmit }) {
  const { lists, currentUser } = useApp();
  const [form, setForm] = useState(
    initial
      ? { ...initial, tags: [...initial.tags] }
      : {
          direction: 'Outgoing',
          ourStaffName: currentUser?.fullName || '',
          ourTeam: currentUser?.team || 'Operations',
          contactedName: '',
          contactedDept: 'Events Delivery',
          channel: 'Phone Call',
          building: '',
          linkedTicketId: '',
          tags: [],
          summary: '',
          latestResult: '',
          followUpStatus: 'Pending Reply',
        }
  );
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.ourStaffName.trim() && form.contactedName.trim() && form.summary.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Log Entry' : 'New Communication Log Entry'}
      subtitle="Track who contacted whom and the latest agreed action"
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Direction" required>
            <Select value={form.direction} onChange={(e) => set('direction', e.target.value)}>
              <option value="Outgoing">Outgoing — We contacted them</option>
              <option value="Incoming">Incoming — They contacted us</option>
            </Select>
          </Field>
          <Field label="Channel" required>
            <Select value={form.channel} onChange={(e) => set('channel', e.target.value)}>
              {COMM_CHANNELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Our Staff Name" required>
            <Input value={form.ourStaffName} onChange={(e) => set('ourStaffName', e.target.value)} />
          </Field>
          <Field label="Our Team" required>
            <Select value={form.ourTeam} onChange={(e) => set('ourTeam', e.target.value)}>
              {Array.from(new Set([...STAFF_TEAMS, ...lists.owners])).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Contacted Person Name" required>
            <Input value={form.contactedName} onChange={(e) => set('contactedName', e.target.value)} />
          </Field>
          <Field label="Contacted Department / Team" required>
            <Select
              value={form.contactedDept}
              onChange={(e) => set('contactedDept', e.target.value)}
            >
              {CONTACT_DEPTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="Building / Area">
            <Select value={form.building} onChange={(e) => set('building', e.target.value)}>
              <option value="">None</option>
              {lists.buildings.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="Linked Ticket ID" hint="e.g. LIC-1001">
            <Input
              value={form.linkedTicketId}
              onChange={(e) => set('linkedTicketId', e.target.value)}
              placeholder="#LIC-…"
            />
          </Field>
        </div>

        <Field label="Tag People / Teams (@)">
          <TagInput
            value={form.tags}
            onChange={(tags) => set('tags', tags)}
            suggestions={[...STAFF_TEAMS, ...CONTACT_DEPTS, ...lists.owners]}
          />
        </Field>

        <Field label="Discussion Summary" required>
          <Textarea
            rows={3}
            value={form.summary}
            onChange={(e) => set('summary', e.target.value)}
            placeholder="What was discussed…"
          />
        </Field>
        <Field label="Latest Result / Action Agreed">
          <Textarea
            rows={2}
            value={form.latestResult}
            onChange={(e) => set('latestResult', e.target.value)}
            placeholder="Outcome or next action agreed…"
          />
        </Field>
        <Field label="Follow-Up Status" required>
          <Select
            value={form.followUpStatus}
            onChange={(e) => set('followUpStatus', e.target.value)}
          >
            {FOLLOW_UP_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>

        <div className="flex gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSubmit(form);
              onClose();
            }}
            disabled={!valid}
            className="flex-1"
          >
            <Plus size={15} /> {initial ? 'Save' : 'Log Communication'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const followUpClasses = {
  'Resolved / Closed': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  'Pending Reply': 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  'Action Required': 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

export function CommunicationLog() {
  const { isStaff, commLog, createCommEntry, updateCommEntry, deleteCommEntry, refreshCommLog } =
    useApp();
  const [modal, setModal] = useState(null); // null | 'new' | entry
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const allTags = useMemo(
    () => Array.from(new Set(commLog.flatMap((c) => c.tags))).sort(),
    [commLog]
  );

  const filtered = commLog.filter((c) => {
    if (tagFilter && !c.tags.includes(tagFilter)) return false;
    if (statusFilter && c.followUpStatus !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = [c.ourStaffName, c.contactedName, c.summary, c.latestResult, c.linkedTicketId]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <MessageSquare size={14} /> Permanent shift &amp; inter-team communication log
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={refreshCommLog}>
            <RefreshCw size={13} /> Refresh
          </Button>
          {isStaff && (
            <Button variant="primary" size="sm" onClick={() => setModal('new')}>
              <Plus size={14} /> Log Communication
            </Button>
          )}
        </div>
      </div>

      {/* filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search person, summary, ticket…"
            className="pl-8 text-xs py-1.5"
          />
        </div>
        <Select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="text-xs py-1.5"
        >
          <option value="">All Tagged People / Teams</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              @{t}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs py-1.5"
        >
          <option value="">All Follow-Up Statuses</option>
          {FOLLOW_UP_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>

      {/* feed */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No communication entries"
          subtitle="Log the first call, WhatsApp or meeting of the shift."
          action={
            isStaff ? (
              <Button variant="primary" size="sm" onClick={() => setModal('new')}>
                <Plus size={14} /> Log Communication
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-2"
            >
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <Badge
                  className={
                    c.direction === 'Outgoing'
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                      : 'bg-violet-500/15 text-violet-300 border-violet-500/40'
                  }
                >
                  {c.direction === 'Outgoing' ? (
                    <ArrowUpRight size={11} className="mr-0.5" />
                  ) : (
                    <ArrowDownLeft size={11} className="mr-0.5" />
                  )}
                  {c.direction}
                </Badge>
                <Badge className="bg-slate-700/50 text-slate-300 border-slate-600/60">
                  {c.channel}
                </Badge>
                <span className="text-slate-200">
                  {c.direction === 'Outgoing' ? 'We → ' : '← They: '}
                  <strong>{c.contactedName}</strong>
                  <span className="text-slate-500"> ({c.contactedDept})</span>
                </span>
                <Badge className={followUpClasses[c.followUpStatus]}>{c.followUpStatus}</Badge>
                <span className="text-[10px] text-slate-500 ml-auto">
                  {formatDateTime(c.createdAt)} · {c.ourStaffName} ({c.ourTeam})
                </span>
              </div>

              {(c.building || c.linkedTicketId) && (
                <div className="text-[11px] text-slate-400 flex gap-3 flex-wrap">
                  {c.building && <span>Building: {c.building}</span>}
                  {c.linkedTicketId && (
                    <span className="font-mono text-sky-300">{c.linkedTicketId}</span>
                  )}
                </div>
              )}

              {c.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {c.tags.map((t) => (
                    <button
                      key={t}
                      onClick={() => setTagFilter(t === tagFilter ? '' : t)}
                      className={tagClassName(t)}
                    >
                      @{t}
                    </button>
                  ))}
                </div>
              )}

              <p className="text-xs text-slate-300 leading-relaxed">
                <TaggedText text={c.summary} />
              </p>

              {c.latestResult && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200/90">
                  <strong className="font-semibold">Latest result:</strong>{' '}
                  <TaggedText text={c.latestResult} />
                </div>
              )}

              {isStaff && (
                <div className="flex items-center gap-1 pt-1">
                  <button
                    onClick={() => setModal(c)}
                    className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      updateCommEntry(c.id, {
                        latestResult: c.latestResult,
                        followUpStatus:
                          c.followUpStatus === 'Pending Reply' ? 'Action Required' : 'Resolved / Closed',
                      })
                    }
                    className="px-2 py-1 rounded text-[11px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                    title="Quick-update the outcome for the next shift"
                  >
                    Update Latest Result
                  </button>
                  {c.channel !== 'Phone Call' && (
                    <a
                      href={whatsappUrl('974', `Follow-up: ${c.summary}`)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2 py-1 rounded text-[11px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                    >
                      <Send size={10} /> Ping on WhatsApp
                    </a>
                  )}
                  <button
                    onClick={() => {
                      if (confirm('Delete this log entry?')) deleteCommEntry(c.id);
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 ml-auto"
                    title="Delete"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <CommModal
          open
          initial={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSubmit={(form) =>
            modal === 'new' ? createCommEntry(form) : updateCommEntry(modal.id, form)
          }
        />
      )}
    </div>
  );
}
