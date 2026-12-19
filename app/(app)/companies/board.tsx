"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, PanelRight, X } from "lucide-react";
import { bulkDeals, moveDeal, setNextDate, setOwner, setValue } from "@/app/actions";
import { buttonClass } from "@/components/ui/button-class";
import { InviteForm, type Guest } from "@/components/invite-form";
import { ClickAmount } from "@/components/click-amount";
import { dealFlag } from "@/lib/client-journey";
import { STAGES, label, type Member, type Stage } from "@/lib/types";
import { cn, day, money, today } from "@/lib/utils";

export type Row = {
  id: string; company: string; region: string; dealId: string | null; stage: Stage | null; ownerId: string | null;
  value: number; onboarding: string; next: { title: string; due: string } | null; lastTouch: string | null; doNotContact: boolean;
};
export type Todo = { id: string; companyId: string | null; title: string; due: string; who: string };
export type Booked = { id: string; date: string; time: string; title: string; source: "cal" | "google"; companyId: string | null; emails: string[]; link: string };
export type View = "table" | "cards" | "calendar";

/** One colour per stage, used on the group heading, the pill and the card. */
const TONE: Record<Stage, [bar: string, pill: string]> = {
  lead: ["bg-[#8E8E93]", "bg-slate-500/15 text-slate-800 dark:text-slate-300"],
  contacted: ["bg-[#32ADE6]", "bg-sky-500/15 text-sky-800 dark:text-sky-300"],
  replied: ["bg-[#5856D6]", "bg-indigo-500/15 text-indigo-800 dark:text-indigo-300"],
  demo_booked: ["bg-[#AF52DE]", "bg-violet-500/15 text-violet-800 dark:text-violet-300"],
  proposal_sent: ["bg-[#FF9500]", "bg-amber-500/15 text-amber-800 dark:text-amber-300"],
  signed: ["bg-[#34C759]", "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"],
  onboarding: ["bg-[#00C7BE]", "bg-teal-500/15 text-teal-800 dark:text-teal-300"],
  live: ["bg-[#30B14C]", "bg-green-500/15 text-green-800 dark:text-green-300"],
  lost: ["bg-[#FF3B30]", "bg-red-500/15 text-red-800 dark:text-red-300"],
};
const COLUMNS = "sm:grid sm:grid-cols-[2rem_minmax(11rem,1.6fr)_9rem_8rem_10rem_6rem_7rem] sm:items-center sm:gap-3";
const PILL = "w-full cursor-pointer rounded-full border-0 px-3 py-1.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-brand max-sm:min-h-11";
const PAGE = 50;
const VIEWS = ["cards", "table", "calendar"] as const;
const FLAG = { red: "bg-red-500/15 text-red-700 dark:text-red-300", amber: "bg-amber-500/15 text-amber-800 dark:text-amber-300" };
const flagOf = (r: Row) => dealFlag({ stage: r.stage, nextDue: r.next?.due ?? null, lastTouch: r.lastTouch }, today());

const form = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) for (const v of [value].flat()) data.append(name, v);
  return data;
};

export function Board({ rows, todos, meetings, known, token, team, me, start: initial }: { rows: Row[]; todos: Todo[]; meetings: Booked[]; known: Guest[]; token: string; team: Member[]; me: string; start: View }) {
  const router = useRouter();
  const [view, setView] = useState<View>(initial);
  const [who, setWho] = useState("all");
  const [picked, setPicked] = useState<string[]>([]);
  const [slipping, setSlipping] = useState(false);
  const [folded, setFolded] = useState<Stage[]>(["lost"]);
  const [limit, setLimit] = useState<Partial<Record<Stage, number>>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, run] = useTransition();

  const theirs = rows.filter((r) => who === "all" || (who === "none" ? !r.ownerId : r.ownerId === who));
  const flagged = theirs.filter(flagOf).length;
  const shown = slipping && view !== "calendar" ? theirs.filter(flagOf) : theirs;
  const visiblePicked = picked.filter((id) => shown.some((r) => r.dealId === id));
  // Which way the last switch went, so the new view slides in from that side.
  const [from, setFrom] = useState("");
  /** Remembered on this device for a year, so the board opens how you left it. */
  const choose = (v: View) => {
    if (v !== view) setFrom(VIEWS.indexOf(v) > VIEWS.indexOf(view) ? "slide-from-right" : "slide-from-left");
    setView(v);
    document.cookie = `board_view=${v}; path=/; max-age=31536000; samesite=lax`;
  };
  const owner = (id: string | null) => team.find((m) => m.id === id)?.name ?? "No owner";

  const save = (action: (data: FormData) => Promise<void>, data: FormData) => {
    setProblem("");
    run(async () => {
      try {
        await action(data);
      } catch {
        setProblem("That could not be saved. Try again.");
      }
    });
  };

  /** A lost deal needs a reason. Returns null if the person backed out. */
  const reasonFor = (stage: string, name: string) => {
    if (stage !== "lost") return "";
    const reason = window.prompt(`Why was ${name} lost?`)?.trim();
    if (!reason) setProblem("A lost deal needs a reason, so nothing was changed.");
    return reason || null;
  };

  const move = (row: Row, stage: string) => {
    if (!row.dealId || row.stage === stage) return;
    const reason = reasonFor(stage, row.company);
    if (reason !== null) save(moveDeal, form({ deal: row.dealId, stage, reason }));
  };

  const bulk = (change: { stage?: string; owner?: string }) => {
    const reason = reasonFor(change.stage ?? "", `these ${visiblePicked.length}`);
    if (reason === null) return;
    save(bulkDeals, form({ deal: visiblePicked, reason, ...change }));
    setPicked([]);
  };

  const stagePill = (row: Row) =>
    row.stage && (
      <select value={row.stage} onChange={(e) => move(row, e.target.value)} aria-label={`Stage of ${row.company}`} className={cn(PILL, TONE[row.stage][1])}>
        {STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
    );

  const name = (row: Row) => (
    <button type="button" onClick={() => setOpen(row.id)} className="group flex min-w-0 items-center gap-2 text-left font-semibold hover:text-brand-800 max-sm:min-h-11">
      <span className="truncate">{row.company}</span>
      <PanelRight size={14} className="shrink-0 text-faint opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
      {row.doNotContact && <span className="shrink-0 rounded-full bg-red-50 px-2 text-xs font-medium text-red-700">Do not contact</span>}
    </button>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="View" className="relative grid grid-cols-3 rounded-full bg-slate-500/12 p-0.5">
          {/* The raised pill slides under the chosen view. The three are equal widths, so it moves by its own width. */}
          <span aria-hidden className="absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/3)] rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:!bg-[#636366]" style={{ transform: `translateX(${VIEWS.indexOf(view) * 100}%)` }} />
          {VIEWS.map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => choose(v)} className={cn("relative rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors max-sm:min-h-10", view === v ? "text-ink" : "text-muted hover:text-ink")}>
              {v === "cards" ? "Pipeline" : label(v)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {view !== "calendar" && (flagged > 0 || slipping) && (
          <button type="button" aria-pressed={slipping} onClick={() => setSlipping(!slipping)} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold max-sm:min-h-11", slipping ? "border-red-700 bg-red-700 text-white" : "border-transparent bg-red-500/15 text-red-700 dark:text-red-300")}>
            {slipping ? "Show all" : `${flagged} need attention`}
          </button>
        )}
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose" className="field py-1">
          <option value="all">Everyone</option>
          <option value={me}>Mine</option>
          {team.filter((m) => m.id !== me).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          <option value="none">No owner</option>
        </select>
        </div>
      </div>

      {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
      <p role="status" className="sr-only">{busy ? "Saving" : ""}</p>

      {/* The key replays the slide each time the view changes. */}
      <div key={view} className={cn("space-y-6", from)}>

        {view === "table" && (
          <div className={cn("space-y-4", busy && "opacity-70")}>
            {STAGES.map((stage) => {
              const group = shown.filter((r) => r.stage === stage);
              if (!group.length) return null;
              const closed = folded.includes(stage);
              const most = limit[stage] ?? PAGE;
              const all = group.every((r) => visiblePicked.includes(r.dealId!));
              return (
                <section key={stage} aria-label={label(stage)} className="overflow-hidden rounded-xl border border-line bg-white">
                  <h2 className="flex">
                    <span className={cn("w-1.5", TONE[stage][0])} />
                    <button type="button" aria-expanded={!closed} onClick={() => setFolded(closed ? folded.filter((s) => s !== stage) : [...folded, stage])} className="flex min-h-11 flex-1 items-center gap-2 px-3 text-left text-sm font-bold">
                      <ChevronDown size={16} className={cn("transition-transform", closed && "-rotate-90")} />
                      {label(stage)}
                      <span className="font-medium text-muted">{group.length} · {money(group.reduce((sum, r) => sum + r.value, 0))} a month</span>
                    </button>
                  </h2>
                  {!closed && (
                    <>
                      <div className={cn(COLUMNS, "hidden border-t border-line px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted")}>
                        <input type="checkbox" checked={all} aria-label={`Pick all in ${label(stage)}`} onChange={() => setPicked(all ? picked.filter((id) => !group.some((r) => r.dealId === id)) : [...new Set([...picked, ...group.map((r) => r.dealId!)])])} />
                        <span>Company</span><span>Stage</span><span>Owner</span><span>Next step</span><span>Monthly</span><span>Last touch</span>
                      </div>
                      {group.slice(0, most).map((r) => (
                        <div key={r.id} className={cn(COLUMNS, "flex flex-wrap items-center gap-2 border-t border-line px-3 py-2 text-sm hover:bg-brand-50")}>
                          <input type="checkbox" checked={picked.includes(r.dealId!)} aria-label={`Pick ${r.company}`} onChange={(e) => setPicked(e.target.checked ? [...picked, r.dealId!] : picked.filter((id) => id !== r.dealId))} className="size-4" />
                          <div className="min-w-0 max-sm:w-[calc(100%-2rem)]">
                            {name(r)}
                            {(r.region || r.onboarding) && <p className="truncate text-[13px] text-muted">{[r.region, r.onboarding].filter(Boolean).join(" · ")}</p>}
                          </div>
                          <div className="max-sm:w-[calc(50%-0.25rem)]">{stagePill(r)}</div>
                          <div className="max-sm:w-[calc(50%-0.25rem)]">
                            <select value={r.ownerId ?? ""} onChange={(e) => save(setOwner, form({ deal: r.dealId!, owner: e.target.value }))} aria-label={`Owner of ${r.company}`} className={cn(PILL, r.ownerId ? "bg-brand-light text-brand-900" : "border border-dashed border-line bg-white text-muted")}>
                              <option value="">No owner</option>
                              {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </select>
                          </div>
                          <input
                            key={r.next?.due ?? "none"}
                            type="date"
                            defaultValue={r.next?.due ?? ""}
                            title={r.next?.title ?? "No next step. Pick a date to add one."}
                            aria-label={`Next step for ${r.company}${r.next ? `: ${r.next.title}` : ""}`}
                            onBlur={(e) => e.target.value && e.target.value !== r.next?.due && save(setNextDate, form({ company: r.id, due: e.target.value }))}
                            className={cn("field w-full py-1 max-sm:w-auto", r.next && r.next.due < today() && "font-semibold text-red-700")}
                          />
                          {r.dealId ? (
                            <ClickAmount value={r.value} label={`Monthly amount for ${r.company}`} onSave={(value) => save(setValue, form({ deal: r.dealId!, value: String(value) }))} />
                          ) : (
                            <span className="tabular-nums">{money(r.value)}</span>
                          )}
                          <span className="text-[13px] text-muted">{r.lastTouch ? day(r.lastTouch) : "Never"}</span>
                        </div>
                      ))}
                      {group.length > most && (
                        <button type="button" onClick={() => setLimit({ ...limit, [stage]: most + PAGE })} className="min-h-11 w-full border-t border-line text-sm font-medium text-brand-800">
                          Show more ({group.length - most} left)
                        </button>
                      )}
                    </>
                  )}
                </section>
              );
            })}
            {!shown.some((r) => r.stage) && <p className="card text-sm text-muted">No companies here. Change the filter, or add one on the Leads page.</p>}
          </div>
        )}

        {view === "cards" && (
          <div className="flex gap-3 overflow-x-auto pb-3" aria-busy={busy}>
            {STAGES.map((stage) => {
              const column = shown.filter((r) => r.stage === stage);
              return (
                <section
                  key={stage}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const row = shown.find((r) => r.id === e.dataTransfer.getData("text"));
                    if (row) move(row, stage);
                  }}
                  className="min-h-72 w-60 shrink-0 overflow-hidden rounded-xl bg-column"
                >
                  <div className={cn("h-1.5", TONE[stage][0])} />
                  <h2 className="px-3 py-2 text-xs font-semibold text-muted">
                    {label(stage)} ({column.length})<br />
                    {money(column.reduce((sum, r) => sum + r.value, 0))} a month
                  </h2>
                  <div className="space-y-2 px-2 pb-2">
                    {column.slice(0, limit[stage] ?? PAGE).map((r) => (
                      <article key={r.id} draggable onDragStart={(e) => e.dataTransfer.setData("text", r.id)} className="cursor-grab space-y-1 rounded-lg border border-line bg-white p-3 text-sm hover:border-brand">
                        {name(r)}
                        <p className="text-muted">{owner(r.ownerId)} · {money(r.value)}</p>
                        {r.next && <p className="text-[13px]">{r.next.title} <span className="text-muted">· {day(r.next.due)}</span></p>}
                        {flagOf(r) && <p className={cn("inline-block rounded-full px-2 py-0.5 text-xs font-semibold", FLAG[flagOf(r)!.tone])}>{flagOf(r)!.text}</p>}
                        {/* Dragging does not work on a touch screen. */}
                        {stagePill(r)}
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {view === "calendar" && <Calendar todos={todos} meetings={meetings} known={known} token={token} openCompany={setOpen} />}

      </div>

      {view === "table" && visiblePicked.length > 0 && (
        <div role="toolbar" aria-label="Change the picked companies" className="sticky bottom-20 z-20 flex flex-wrap items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg lg:bottom-4">
          <b>{visiblePicked.length} picked</b>
          <select value="" onChange={(e) => bulk({ stage: e.target.value })} aria-label="Move picked to" className="field py-1 text-ink">
            <option value="" disabled>Move to...</option>
            {STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <select value="" onChange={(e) => bulk({ owner: e.target.value })} aria-label="Give picked to" className="field py-1 text-ink">
            <option value="" disabled>Give to...</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button type="button" onClick={() => setPicked([])} className="ml-auto min-h-9 font-medium underline">Clear</button>
        </div>
      )}

      {open && <Panel id={open} close={() => { setOpen(null); router.refresh(); }} />}
    </>
  );
}

/** The company's own page, opened beside the board so you keep your place. */
function Panel({ id, close }: { id: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label="Company" className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-2xl border-l border-line bg-surface p-0 shadow-2xl backdrop:bg-black/30">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line bg-white px-4 py-2 text-sm">
          <a href={`/companies/${id}`} className="font-medium text-brand-800">Open full page</a>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="flex size-11 items-center justify-center rounded-lg hover:bg-brand-50"><X size={18} /></button>
        </div>
        <iframe src={`/companies/${id}`} title="Company" className="w-full flex-1" />
      </div>
    </dialog>
  );
}

function Calendar({ todos, meetings, known, token, openCompany }: { todos: Todo[]; meetings: Booked[]; known: Guest[]; token: string; openCompany: (id: string) => void }) {
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [year, m] = month.split("-").map(Number);
  const shift = (by: number) => setMonth(new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7));
  const days = Array.from({ length: new Date(Date.UTC(year, m, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const offset = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7; // Weeks start on Monday.
  const arrow = buttonClass("secondary", "sm", "size-9 px-0 max-sm:size-11");
  // Saving redraws the page with a new token, which is what closes the form.
  const [adding, setAdding] = useState<{ date: string; token: string } | null>(null);
  const add = (date: string) => setAdding({ date, token });
  const [opened, setOpened] = useState<Booked | null>(null);
  return (
    <section className="space-y-3" aria-label="Calendar of next steps and meetings">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className={arrow}><ChevronLeft size={16} /></button>
        <button type="button" onClick={() => shift(1)} aria-label="Next month" className={arrow}><ChevronRight size={16} /></button>
        <h2 className="text-lg font-bold">{new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
        <button type="button" onClick={() => add(today())} className={buttonClass("primary", "sm", "ml-auto")}>New meeting</button>
        <p className="flex w-full flex-wrap justify-end gap-3 text-xs text-muted">
          {([["Tasks", "bg-brand"], ["Cal.com", "bg-violet-500"], ["Google", "bg-emerald-500"]] as const).map(([name, dot]) => (
            <span key={name} className="flex items-center gap-1"><span className={cn("size-2 rounded-full", dot)} />{name}</span>
          ))}
        </p>
      </div>
      <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-7">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="hidden bg-white px-2 py-1 text-xs font-semibold text-muted sm:block">{d}</div>)}
        {Array.from({ length: offset }, (_, i) => <div key={i} className="hidden bg-surface sm:block" />)}
        {days.map((date) => {
          const due = todos.filter((t) => t.due === date);
          const booked = meetings.filter((m) => m.date === date).sort((a, b) => a.time.localeCompare(b.time));
          return (
            // On a phone only the days with something on them are listed.
            <div key={date} className={cn("min-h-24 space-y-1 bg-white p-2", !due.length && !booked.length && "max-sm:hidden")}>
              <p className={cn("text-xs font-semibold", date === today() ? "text-brand-800 underline" : "text-muted")}>
                <button type="button" disabled={date < today()} onClick={() => add(date)} aria-label={`New meeting on ${day(date)}`} title={date < today() ? undefined : "New meeting"} className="min-w-6 rounded text-left enabled:hover:bg-brand-50 max-sm:min-h-11">
                  <span className="sm:hidden">{day(date)}</span>
                  <span className="max-sm:hidden">{Number(date.slice(8))}</span>
                </button>
              </p>
              {booked.map((m) => (
                <button key={m.id} type="button" onClick={() => setOpened(m)} title={m.source === "cal" ? "Cal.com booking" : "Google Calendar"} className={cn("block w-full rounded-md px-2 py-1 text-left text-xs font-medium max-sm:min-h-11 max-sm:text-sm", m.source === "cal" ? "bg-violet-500/15 text-violet-800 dark:text-violet-300" : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300")}>
                  {m.time && <span className="tabular-nums">{m.time} </span>}{m.title}
                </button>
              ))}
              {due.map((t) => (
                <button key={t.id} type="button" disabled={!t.companyId} onClick={() => openCompany(t.companyId!)} className={cn("block w-full rounded-md px-2 py-1 text-left text-xs font-medium max-sm:min-h-11 max-sm:text-sm", date < today() ? "bg-red-100 text-red-900" : "bg-brand-light text-brand-900")}>
                  {t.title} <span className="font-normal">· {t.who}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {opened && <MeetingDetails meeting={opened} openCompany={openCompany} close={() => setOpened(null)} />}
      {adding?.token === token && <NewMeeting date={adding.date} token={token} known={known} close={() => setAdding(null)} />}
    </section>
  );
}

function NewMeeting({ date, token, known, close }: { date: string; token: string; known: Guest[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={close} aria-label="New meeting" className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-4 text-ink shadow-2xl backdrop:bg-black/30">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">New meeting</h3>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="flex size-11 items-center justify-center rounded-lg hover:bg-brand-50"><X size={18} /></button>
      </div>
      <InviteForm token={token} date={date} known={known} />
    </dialog>
  );
}

function MeetingDetails({ meeting, openCompany, close }: { meeting: Booked; openCompany: (id: string) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => ref.current?.showModal(), []);
  const companyId = meeting.companyId;
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label="Meeting" className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-black/30">
      <div className="space-y-3 p-4 text-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold">{meeting.title}</h3>
            <p className="text-muted">{day(meeting.date)}{meeting.time && ` at ${meeting.time}`} · {meeting.source === "cal" ? "Cal.com booking" : "Google Calendar"}</p>
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-brand-50"><X size={18} /></button>
        </div>
        {meeting.emails.length > 0 && <p className="break-words">Guests: {meeting.emails.join(", ")}</p>}
        {meeting.link ? (
          <div className="flex flex-wrap items-center gap-2">
            <a href={meeting.link} target="_blank" rel="noreferrer" className={buttonClass()}>Join meeting</a>
            <button type="button" className={buttonClass("secondary")} onClick={() => navigator.clipboard.writeText(meeting.link).then(() => setCopied("Copied"), () => setCopied("Could not copy"))}>{copied || "Copy link"}</button>
            <p className="w-full break-all text-muted">{meeting.link}</p>
          </div>
        ) : (
          <p className="text-muted">No video link on this meeting. Made-up and practice meetings never have one.</p>
        )}
        {companyId && <button type="button" className={buttonClass("quiet")} onClick={() => { ref.current?.close(); openCompany(companyId); }}>Open company</button>}
      </div>
    </dialog>
  );
}
