import { useMemo, useState } from 'react';
import { ArrowRightLeft, CheckCircle2, ClipboardList, Clock3, KeyRound, RotateCcw, ShieldCheck, Wrench } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { TicketCard } from '@/components/issues/TicketCard';
import { RegisterIssueModal } from '@/components/issues/RegisterIssueModal';
import { Button, EmptyState, Field, Input, Modal, Select, Textarea, Badge } from '@/components/ui/Primitives';

export function MyAssignedTasks() {
  const {
    issues,
    currentUser,
    staffAccounts,
    custodyItems,
    commLog,
    updateCustodyItem,
    createCustodyLog,
    pushNotification,
  } = useApp();
  const [subTab, setSubTab] = useState('assigned');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [transferItem, setTransferItem] = useState(null);
  const [transferForm, setTransferForm] = useState({ toStaff: '', conditionNotes: '' });

  const mine = useMemo(() => issues.filter((issue) => issue.assignedTech === currentUser?.fullName), [issues, currentUser]);
  const groups = {
    assigned: mine.filter((issue) => issue.status === 'Open' || issue.status === 'In Progress'),
    pending: mine.filter((issue) => issue.status === 'Pending Verification'),
    completed: mine.filter((issue) => ['Verified & Closed', 'Resolved', 'Closed'].includes(issue.status)),
  };
  const custodyMine = useMemo(() => custodyItems.filter((item) => item.currentHolder === currentUser?.fullName || item.pendingTransferTo === currentUser?.fullName), [custodyItems, currentUser]);
  const taggedUpdates = useMemo(() => commLog.filter((entry) => entry.assignedTo === currentUser?.fullName && entry.status !== 'Resolved'), [commLog, currentUser]);
  const TABS = [
    { id: 'assigned', label: 'Assigned', icon: Wrench, items: groups.assigned },
    { id: 'pending', label: 'Pending Verification', icon: Clock3, items: groups.pending },
    { id: 'completed', label: 'Completed', icon: ShieldCheck, items: groups.completed },
  ];
  const active = TABS.find((tab) => tab.id === subTab);

  const startTransfer = (item) => {
    setTransferItem(item);
    setTransferForm({ toStaff: '', conditionNotes: item.conditionNotes || '' });
  };

  const submitTransfer = async () => {
    if (!transferItem || !transferForm.toStaff) return;
    await updateCustodyItem(transferItem.id, { pendingTransferTo: transferForm.toStaff, status: 'Pending Transfer', conditionNotes: transferForm.conditionNotes });
    await createCustodyLog({ assetId: transferItem.id, assetCode: transferItem.assetCode, itemName: transferItem.itemName, fromStaff: currentUser?.fullName, toStaff: transferForm.toStaff, givenDate: new Date().toISOString().slice(0, 10), conditionNotes: transferForm.conditionNotes, actionType: 'Transfer Requested' });
    pushNotification(`Custody handover requested: ${transferItem.assetCode}`, `${currentUser?.fullName} nominated you to receive ${transferItem.itemName}.`);
    setTransferItem(null);
  };

  const acceptHandover = async (item) => {
    const givenDate = new Date().toISOString().slice(0, 10);
    await updateCustodyItem(item.id, { currentHolder: currentUser.fullName, pendingTransferTo: '', status: 'In Custody', givenDate });
    await createCustodyLog({ assetId: item.id, assetCode: item.assetCode, itemName: item.itemName, fromStaff: item.currentHolder, toStaff: currentUser.fullName, givenDate, conditionNotes: item.conditionNotes, actionType: 'Handover Accepted' });
  };

  const returnToStore = async (item) => {
    if (!confirm(`Return ${item.assetCode} to the store?`)) return;
    const returnedDate = new Date().toISOString().slice(0, 10);
    await updateCustodyItem(item.id, { currentHolder: '', pendingTransferTo: '', status: 'Returned to Store' });
    await createCustodyLog({ assetId: item.id, assetCode: item.assetCode, itemName: item.itemName, fromStaff: currentUser.fullName, returnedDate, conditionNotes: item.conditionNotes, actionType: 'Returned to Store' });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 flex items-center justify-between gap-3 flex-wrap"><div><h2 className="text-sm font-semibold text-sky-200 flex items-center gap-2"><ClipboardList size={16} /> My Assigned Tasks</h2><p className="text-xs text-sky-300/70 mt-0.5">{currentUser?.fullName} · {mine.length} ticket{mine.length !== 1 ? 's' : ''} assigned to you</p></div><Button variant="primary" size="sm" onClick={() => setRegisterOpen(true)}>+ Register New Issue</Button></div>
      {taggedUpdates.length > 0 && <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"><strong>@Tagged Updates</strong><div className="mt-1 space-y-1">{taggedUpdates.slice(0, 3).map((entry) => <div key={entry.id}><span className="font-mono text-amber-300">{entry.refNo}</span> · {entry.description} <Badge className="ml-1 bg-amber-500/15 text-amber-200 border-amber-500/30">{entry.status}</Badge></div>)}</div></div>}
      <div className="flex gap-1 flex-wrap">{TABS.map((tab) => <button key={tab.id} onClick={() => setSubTab(tab.id)} className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition inline-flex items-center gap-1.5 ${subTab === tab.id ? 'bg-sky-500/15 text-sky-300 border-sky-500/40' : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'}`}><tab.icon size={13} /> {tab.label} ({tab.items.length})</button>)}<button onClick={() => setSubTab('items')} className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition inline-flex items-center gap-1.5 ${subTab === 'items' ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'}`}><KeyRound size={13} /> My Assigned Items ({custodyMine.length})</button></div>
      {subTab !== 'items' ? (active.items.length === 0 ? <EmptyState icon={active.icon} title={`No ${active.label.toLowerCase()} tickets`} subtitle={subTab === 'assigned' ? 'New assignments from your Supervisor will appear here.' : undefined} /> : <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{active.items.map((issue) => <TicketCard key={issue.id} issue={issue} onResolve={() => {}} />)}</div>) : <AssignedItems items={custodyMine} currentUser={currentUser} staffAccounts={staffAccounts} onTransfer={startTransfer} onAccept={acceptHandover} onReturn={returnToStore} />}
      <RegisterIssueModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
      {transferItem && <Modal open onClose={() => setTransferItem(null)} title={`Transfer ${transferItem.assetCode}`} subtitle="The recipient must accept the handover before custody changes"><div className="space-y-3"><Field label="Transfer to Staff" required><Select value={transferForm.toStaff} onChange={(e) => setTransferForm((form) => ({ ...form, toStaff: e.target.value }))}><option value="">Select recipient</option>{staffAccounts.filter((staff) => staff.active && staff.fullName !== currentUser?.fullName).map((staff) => <option key={staff.id} value={staff.fullName}>{staff.fullName}</option>)}</Select></Field><Field label="Condition Note"><Textarea rows={3} value={transferForm.conditionNotes} onChange={(e) => setTransferForm((form) => ({ ...form, conditionNotes: e.target.value }))} /></Field><div className="flex gap-2"><Button variant="ghost" className="flex-1" onClick={() => setTransferItem(null)}>Cancel</Button><Button className="flex-1" disabled={!transferForm.toStaff} onClick={submitTransfer}><ArrowRightLeft size={14} /> Request Handover</Button></div></div></Modal>}
    </div>
  );
}

function AssignedItems({ items, currentUser, onTransfer, onAccept, onReturn }) {
  if (items.length === 0) return <EmptyState icon={KeyRound} title="No assigned items" subtitle="Tools, radios, keys, and vehicles issued to you will appear here." />;
  return <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-xs"><thead className="bg-slate-900/95 text-slate-300"><tr className="text-left"><th className="px-3 py-2.5">Asset</th><th className="px-3 py-2.5">Item</th><th className="px-3 py-2.5">Category</th><th className="px-3 py-2.5">Given Date</th><th className="px-3 py-2.5">Condition</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-800/70">{items.map((item) => { const incoming = item.pendingTransferTo === currentUser?.fullName; return <tr key={item.id}><td className="px-3 py-2 font-mono text-sky-300">{item.assetCode}</td><td className="px-3 py-2 text-slate-100">{item.itemName}{item.serialNo && <div className="text-slate-500">{item.serialNo}</div>}</td><td className="px-3 py-2 text-slate-400">{item.category}</td><td className="px-3 py-2 text-slate-400">{item.givenDate || '—'}</td><td className="px-3 py-2 text-slate-300">{item.conditionNotes || '—'}</td><td className="px-3 py-2"><Badge className={incoming ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'}>{item.status}</Badge></td><td className="px-3 py-2 text-right whitespace-nowrap">{incoming ? <Button size="sm" variant="success" onClick={() => onAccept(item)}><CheckCircle2 size={12} /> Accept Handover</Button> : <><Button size="sm" variant="outline" onClick={() => onTransfer(item)}><ArrowRightLeft size={12} /> Transfer</Button><button className="ml-1 p-1.5 text-slate-500 hover:text-amber-300" onClick={() => onReturn(item)} title="Return to store"><RotateCcw size={13} /></button></>}</td></tr>; })}</tbody></table></div></div>;
}
