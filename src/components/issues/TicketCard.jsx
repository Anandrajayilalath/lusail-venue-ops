import { useMemo, useState } from 'react';
import {
  Copy,
  Send,
  Mail,
  Share2,
  CheckCircle2,
  MapPin,
  Layers,
  User,
  Clock,
  RotateCcw,
  Trash2,
  Flame,
  Building2,
  ChevronDown,
  ClipboardList,
  Tag,
  Pencil,
} from 'lucide-react';
import { Badge, Button, Select } from '@/components/ui/Primitives';
import { PhotoLightbox } from '@/components/ui/PhotoLightbox';
import { SubmitWorkModal, VerifyCloseModal, WorkHistoryPanel, EditIssueModal } from '@/components/issues/WorkflowModals';
import { useApp } from '@/context/AppContext';
import { repeatFaultFor } from '@/utils/repeatFaults';
import {
  priorityClasses,
  statusClasses,
  formatDateTime,
  quickShareText,
  notifyBody,
  whatsappUrl,
  emailUrl,
  copyToClipboard,
  locationPath,
} from '@/utils/format';

export const TASK_CATEGORIES = ['CM', 'General Requirement', 'Event Delivery'];

// 4-stage visual workflow stepper.
const STAGES = ['Open', 'In Progress', 'Pending Verification', 'Verified & Closed'];

function stageIndex(status) {
  const i = STAGES.indexOf(status);
  return i === -1 ? 0 : i;
}

function Stepper({ status }) {
  const current = stageIndex(status);
  return (
    <div className="flex items-center gap-1 px-3.5 pt-2.5">
      {STAGES.map((stage, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={stage} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <div
              className={`w-full h-1 rounded-full transition ${
                done
                  ? 'bg-emerald-500'
                  : active
                  ? 'bg-sky-400 animate-pulse'
                  : 'bg-slate-700'
              }`}
            />
            <span
              className={`text-[9px] leading-tight text-center ${
                done ? 'text-emerald-300' : active ? 'text-sky-300' : 'text-slate-600'
              }`}
            >
              {stage}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function TicketCard({ issue, onResolve }) {
  const { isStaff, currentUser, isManager, reopenIssue, deleteIssue, updateIssue, staffAccounts, issues } = useApp();
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [workflowModal, setWorkflowModal] = useState(null); // 'submit' | 'verify' | 'history' | 'edit'

  const technicians = staffAccounts.filter((a) => a.active && a.role === 'Technician');
  const isClosed = issue.status === 'Verified & Closed' || issue.status === 'Resolved' || issue.status === 'Closed';
  const isMyTicket = currentUser?.role === 'Technician' && issue.assignedTech === currentUser.fullName;
  const repeatFault = useMemo(() => repeatFaultFor(issue, issues), [issue, issues]);
  const closedPhoto = issue.resolvedPhotoUrl || issue.closedPhotoUrl || issue.closedPhoto || issue.afterPhoto || issue.resolutionPhoto || issue.closed_photo || issue.after_photo || issue.resolution_photo;

  const copyId = async () => {
    const ok = await copyToClipboard(issue.id);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const quickShare = async () => {
    const ok = await copyToClipboard(quickShareText(issue));
    if (ok) {
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    }
  };

  const openWhatsApp = () =>
    window.open(
      whatsappUrl(issue.concernedWhatsapp || '', quickShareText(issue)),
      '_blank'
    );

  const openEmail = () => {
    window.location.href = emailUrl(
      issue.concernedEmail,
      `LIC Issue ${issue.id} — ${issue.building} ${issue.scope}`,
      notifyBody(issue)
    );
  };

  const startWork = () => updateIssue(issue.id, { status: 'In Progress' });

  return (
    <div
      className={`rounded-xl border bg-slate-900/70 overflow-hidden transition ${
        isClosed
          ? 'border-slate-800 opacity-75'
          : issue.essential
          ? 'border-rose-500/40 ring-1 ring-rose-500/20'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      <Stepper status={issue.status} />

      {/* header row */}
      <div className="px-3.5 py-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={copyId}
              className="group inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-sky-300 hover:text-sky-200"
              title="Copy Ticket ID"
            >
              {issue.id}
              {copied ? (
                <CheckCircle2 size={13} className="text-emerald-400" />
              ) : (
                <Copy
                  size={13}
                  className="opacity-50 group-hover:opacity-100"
                />
              )}
            </button>
            <Badge className={statusClasses(issue.status)}>
              {issue.status}
            </Badge>
            <Badge className={priorityClasses(issue.priority)}>
              {issue.priority}
            </Badge>
            <Badge className="bg-slate-700/40 text-slate-300 border-slate-600">
              <Tag size={10} /> {issue.taskCategory || 'CM'}
            </Badge>
            {issue.essential && (
              <Badge className="bg-rose-500/20 text-rose-300 border-rose-500/50">
                <Flame size={10} /> Essential
              </Badge>
            )}
            {repeatFault && (
              <Badge
                className={
                  repeatFault.kind === 'Repeat Item Fault'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                }
                title={`Past tickets: ${repeatFault.ticketIds.join(', ')}${repeatFault.rootCauses.length ? ` · Root causes: ${repeatFault.rootCauses.join(' · ')}` : ''}`}
              >
                <Flame size={10} /> {repeatFault.kind}: {repeatFault.count}x
              </Badge>
            )}
          </div>
          <p className="mt-1.5 text-sm text-slate-200 line-clamp-2">
            {issue.description}
          </p>
          {locationPath(issue) && (
            <p className="mt-1.5 text-[11px] text-sky-300/90 font-medium break-words">
              {locationPath(issue)}
            </p>
          )}
        </div>
        <button
          onClick={() => setExpanded((e) => !e)}
          className="p-1 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition shrink-0"
          aria-label="Toggle details"
        >
          <ChevronDown
            size={18}
            className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* meta */}
      <div className="px-3.5 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <Building2 size={12} className="text-slate-500" />
          <span className="text-slate-300">{issue.building}</span>
          <span className="text-slate-600">·</span>
          <span>{issue.floor}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin size={12} className="text-slate-500" />
          <span className="text-slate-300">{issue.location}</span>
          {issue.unitNumber && (
            <span className="text-slate-500">Unit {issue.unitNumber}</span>
          )}
          {issue.subLocation && (
            <span className="text-slate-500">({issue.subLocation})</span>
          )}
          {issue.itemName && (
            <span className="text-slate-400">· {issue.itemName}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Layers size={12} className="text-slate-500" />
          <span className="text-slate-300">{issue.scope}</span>
          {issue.rootCause && (
            <span className="text-slate-500">· {issue.rootCause}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <User size={12} className="text-slate-500" />
          <span className="text-slate-300">{issue.assignedOwner}</span>
          {issue.assignedTech && (
            <span className="text-sky-300">· Tech: {issue.assignedTech}</span>
          )}
        </div>
      </div>

      {/* assign / reassign technician — Head & Supervisors on every card */}
      {isStaff && isManager && (
        <div className="px-3.5 pb-3 flex items-center gap-2">
          <span className="text-[11px] text-slate-500 shrink-0">Technician:</span>
          <Select
            value={issue.assignedTech || ''}
            onChange={(e) => updateIssue(issue.id, { assignedTech: e.target.value })}
            className="text-xs py-1 flex-1 max-w-[220px]"
          >
            <option value="">— Assign technician —</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.fullName}>
                {t.fullName}
              </option>
            ))}
          </Select>
        </div>
      )}

      {(issue.issuePhotoUrl || closedPhoto) && (
        <div className="px-3.5 pb-3 flex items-center gap-3">
          {issue.issuePhotoUrl && (
            <button
              type="button"
              onClick={() =>
                setLightbox({ url: issue.issuePhotoUrl, title: `${issue.id} · Issue Photo` })
              }
              className="group text-left"
            >
              <img
                src={issue.issuePhotoUrl}
                alt={`${issue.id} issue photo`}
                className="h-20 w-20 rounded-lg object-cover border border-slate-700 group-hover:border-sky-400 transition"
              />
              <span className="block mt-1 text-[10px] text-slate-500 group-hover:text-sky-300">
                Issue photo
              </span>
            </button>
          )}
          {closedPhoto && (
            <button
              type="button"
              onClick={() =>
                setLightbox({ url: closedPhoto, title: `${issue.id} · Closed / After Photo` })
              }
              className="group text-left"
            >
              <img
                src={closedPhoto}
                alt={`${issue.id} closed photo`}
                className="h-20 w-20 rounded-lg object-cover border border-slate-700 group-hover:border-emerald-400 transition"
              />
              <span className="block mt-1 text-[10px] text-slate-500 group-hover:text-emerald-300">
                Closed / After photo
              </span>
            </button>
          )}
        </div>
      )}

      {/* expanded details */}
      {expanded && (
        <div className="px-3.5 pb-3 space-y-2 text-xs border-t border-slate-800/70 pt-3">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Clock size={12} className="text-slate-500" />
            Reported {formatDateTime(issue.createdAt)}
          </div>
          {issue.concernedName && (
            <div className="text-slate-400">
              Concerned: <span className="text-slate-300">{issue.concernedName}</span>
              {issue.concernedEmail && (
                <span className="text-slate-500"> · {issue.concernedEmail}</span>
              )}
              {issue.concernedWhatsapp && (
                <span className="text-slate-500">
                  {' '}
                  · +{issue.concernedWhatsapp}
                </span>
              )}
            </div>
          )}
          {isClosed && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-300 font-medium">
                <CheckCircle2 size={12} /> Verified & Closed by{' '}
                {issue.resolvedByOwner || '—'}
                {issue.resolvedByStaff && (
                  <span className="text-emerald-300/70">
                    ({issue.resolvedByStaff})
                  </span>
                )}
              </div>
              <div className="text-slate-400">
                {formatDateTime(issue.resolvedAt)}
              </div>
              {issue.resolutionNotes && (
                <p className="text-slate-300 mt-1">
                  {issue.resolutionNotes}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* actions */}
      <div className="px-3.5 py-2.5 border-t border-slate-800/70 bg-slate-950/40 flex flex-wrap items-center gap-1.5">
        <Button
          variant={shared ? 'success' : 'outline'}
          size="sm"
          onClick={quickShare}
          title="Copy Ticket ID & details for field technician"
        >
          <Share2 size={13} /> {shared ? 'Copied!' : 'Quick Share'}
        </Button>
        <Button variant="whatsapp" size="sm" onClick={openWhatsApp}>
          <Send size={13} /> WhatsApp
        </Button>
        <Button variant="email" size="sm" onClick={openEmail}>
          <Mail size={13} /> Email
        </Button>
        {isStaff && (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setWorkflowModal('edit')}
              title="Edit ticket details"
            >
              <Pencil size={13} /> Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setWorkflowModal('history')}
              title="Work history log"
            >
              <ClipboardList size={13} /> History
            </Button>
          </>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          {/* Technician (or their assigned ticket): start / submit work done */}
          {isStaff && !isClosed && issue.status === 'Open' && (isManager || isMyTicket) && (
            <Button variant="secondary" size="sm" onClick={startWork}>
              Start Work
            </Button>
          )}
          {isStaff && !isClosed && (issue.status === 'Open' || issue.status === 'In Progress') && (isMyTicket || (currentUser?.role === 'Technician' && !issue.assignedTech)) && (
            <Button variant="success" size="sm" onClick={() => setWorkflowModal('submit')}>
              Submit Work Done
            </Button>
          )}
          {/* Supervisors / Head: verify & close or reassign follow-up */}
          {isStaff && isManager && issue.status === 'Pending Verification' && (
            <Button variant="success" size="sm" onClick={() => setWorkflowModal('verify')}>
              <CheckCircle2 size={13} /> Verify &amp; Close
            </Button>
          )}
          {isStaff && isClosed && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => reopenIssue(issue.id)}
              title="Reopen issue"
            >
              <RotateCcw size={13} /> Reopen
            </Button>
          )}
          {isStaff && !isClosed && !isMyTicket && (
            <Button variant="outline" size="sm" onClick={() => onResolve(issue)} title="Resolve directly">
              Resolve
            </Button>
          )}
          {isStaff && (
            <button
              onClick={() => {
                if (confirm(`Delete ticket ${issue.id}? This cannot be undone.`))
                  deleteIssue(issue.id);
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
              title="Delete ticket"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {workflowModal === 'submit' && (
        <SubmitWorkModal
          issue={issue}
          onClose={() => setWorkflowModal(null)}
        />
      )}
      {workflowModal === 'verify' && (
        <VerifyCloseModal
          issue={issue}
          technicians={technicians}
          onClose={() => setWorkflowModal(null)}
        />
      )}
      {workflowModal === 'edit' && (
        <EditIssueModal issue={issue} onClose={() => setWorkflowModal(null)} />
      )}
      {workflowModal === 'history' && (
        <WorkHistoryPanel ticketId={issue.id} onClose={() => setWorkflowModal(null)} />
      )}
      <PhotoLightbox
        photo={lightbox?.url}
        title={lightbox?.title}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
