'use client';

/**
 * ProfileView — the Profile, rebuilt for Phase 1 Step 3 (PRD section 5c).
 *
 * Three tabs: My Results, My Insights, Compare. Team members see the first two.
 * Leaders see all three. Replaces the old Viewer (Profile, Core Attributes, and
 * Compare to Leader tabs). The old Viewer, with the Meeting Room, Environment
 * Alignment, Environment Report, and Connection SOPs, stays in the code, unlinked.
 *
 * Labels follow editorial-rules.md: Problems, People, Pace, and Protocols for DISC,
 * and Self-Belief instead of Self-Esteem.
 */

import { useState, useEffect } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList
} from "recharts";
import { motion } from "framer-motion";
import { getDom } from "../constants/data";
import { useIsMobile } from "../utils/useIsMobile";
import { valueBandDisplay, discTier, valueTier } from "../utils/bands";
import { attrTier, normBiasChar } from "../utils/attr-tiers";
import { PhotoAvatar } from "./PhotoAvatar";
import { CircleProgress } from "./CircleProgress";
import { DTip } from "./Tooltips";
import { CoreAttributes } from "./CoreAttributes";
import { Card } from "./ui/Card";
import { getInsightsForPerson, saveInsightRating } from "../../lib/supabase";

// DISC labels from editorial-rules.md, in the required order.
const DISC_DIMS = [
  { dim: "D", label: "Problems" },
  { dim: "I", label: "People" },
  { dim: "S", label: "Pace" },
  { dim: "C", label: "Protocols" },
];

// Values in the required order. Never re-sorted by score.
const VALUE_ORDER = ["Aesthetic", "Economic", "Individualistic", "Political", "Altruistic", "Regulatory", "Theoretical"];

// Attribute display names. The data says Self-Esteem, the Profile says Self-Belief.
const ATTR_LABEL = { "Self-Esteem": "Self-Belief" };
const attrLabel = (name) => ATTR_LABEL[name] || name;

const CLARITY_WORD = { high: "High clarity", middle: "Middle clarity", low: "Low clarity" };
const BIAS_WORD = { "+": "Requires", "−": "Undervalues", "=": "Balanced" };

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 border-none text-xs font-semibold cursor-pointer ${
        active ? "bg-nav text-white" : "bg-transparent text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function SectionTitle({ title, sub }) {
  return (
    <div className="mb-4">
      <h2 className="text-2xl font-semibold text-foreground leading-tight m-0 mb-1">{title}</h2>
      {sub && <p className="text-sm text-muted m-0">{sub}</p>}
    </div>
  );
}

/* ─────────────────────────── My Results ─────────────────────────── */

function MyResults({ person, team }) {
  const isMobile = useIsMobile();
  const [dv, setDv] = useState("both");

  const discD = DISC_DIMS.map(({ dim, label }) => ({
    dim,
    label,
    full: label,
    Natural: person.disc.natural[dim],
    Adaptive: person.disc.adaptive[dim],
  }));

  const values = VALUE_ORDER
    .filter(v => person.values?.[v] != null)
    .map(v => ({ name: v, score: person.values[v], band: valueBandDisplay(person.valuesBands, v) }));

  const attrSections = [
    { label: "External", color: "var(--attr-ext)", data: person.attr?.ext || [], ext: true },
    { label: "Internal", color: "var(--attr-int)", data: person.attr?.int || [], ext: false },
  ];

  return (
    <div>
      {/* DISC */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.05 }}>
        <Card>
          <SectionTitle title="DISC" sub="How you naturally prefer to operate" />
          <div className="flex gap-1 mb-3">
            {[["both", "Both"], ["natural", "Natural"], ["adaptive", "Adapted"]].map(([v, label]) => (
              <button
                key={v}
                onClick={() => setDv(v)}
                className={`px-3 py-1 rounded-md text-[10px] font-semibold cursor-pointer border ${
                  dv === v ? "bg-nav text-white border-nav" : "bg-transparent text-foreground border-border"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={discD} barGap={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fontWeight: 600, fill: "var(--text-primary)" }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
              <Tooltip content={<DTip />} />
              {(dv === "both" || dv === "natural") && (
                <Bar dataKey="Natural" name="Natural" barSize={40} radius={[4, 4, 0, 0]}>
                  {discD.map((e, i) => <Cell key={i} fill={`var(--disc-${e.dim.toLowerCase()})`} />)}
                  <LabelList dataKey="Natural" position="center" style={{ fontSize: 13, fontWeight: 700, fill: "var(--bg-card)" }} />
                </Bar>
              )}
              {(dv === "both" || dv === "adaptive") && (
                <Bar dataKey="Adaptive" name="Adapted" barSize={40} radius={[4, 4, 0, 0]} fill="var(--disc-gray)">
                  <LabelList dataKey="Adaptive" position="center" style={{ fontSize: 13, fontWeight: 700, fill: "var(--bg-card)" }} />
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-4 flex-wrap text-xs text-muted mt-2">
            <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm inline-block bg-disc-c" /> Natural, colored by dimension</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: "var(--disc-gray)" }} /> Adapted</span>
          </div>
        </Card>
      </motion.div>

      {/* VALUES */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <Card>
          <SectionTitle title="Values" sub="What motivates you" />
          <div className="grid gap-2.5">
            {values.map(v => (
              <div key={v.name} className="grid items-center gap-3" style={{ gridTemplateColumns: isMobile ? "96px 1fr 84px" : "130px 1fr 96px" }}>
                <div className="text-[13px] font-semibold text-foreground">{v.name}</div>
                <div className="h-3 rounded-md overflow-hidden bg-subtle">
                  <div className="h-full rounded-md" style={{ width: `${Math.max(0, Math.min(100, v.score))}%`, background: `var(--values-${v.name.toLowerCase()})` }} />
                </div>
                <div className="text-[13px] font-bold text-right" style={{ color: v.band.c }}>{v.band.l}</div>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* ATTRIBUTES: six summary scores */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <Card>
          <SectionTitle title="Attributes" sub="How you think and assess yourself" />
          <div className={`grid ${isMobile ? "grid-cols-1 gap-6" : "grid-cols-2 gap-8"}`}>
            {attrSections.map(section => (
              <div key={section.label}>
                <div className="text-base font-semibold mb-4" style={{ color: section.color }}>{section.label}</div>
                <div className="flex gap-2 justify-around">
                  {section.data.map(a => (
                    <CircleProgress
                      key={a.name}
                      value={a.score}
                      max={10}
                      color={section.color}
                      label={attrLabel(a.name)}
                      name={section.ext ? a.label : ""}
                      bias={a.bias}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* ATTRIBUTES: All 78 */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.2 }}>
        <CoreAttributes person={person} team={team} resultsOnly />
      </motion.div>
    </div>
  );
}

/* ─────────────────────────── My Insights ─────────────────────────── */

// Phase 1 Step 4. Every word a person reads about themselves here comes from
// their report, loaded from insight_reports and insight_previews. The tab never
// fills in from scores. Until a report exists it shows the holding message.
// The three introductions are the stable teaching copy from editorial-rules.md.

const INSIGHT_GROUPS = [
  {
    title: "DISC",
    sub: "How you naturally prefer to operate",
    intro: "DISC measures your behavioral preferences. It helps you understand how you approach problems, interact with people, manage the demands of daily life, and approach established procedures.",
    sets: [{ keys: ["problems", "people", "pace", "protocols"] }],
  },
  {
    title: "Values",
    sub: "What motivates you",
    intro: "Values measures what you find personally rewarding. It helps you understand what makes something worth your time, energy, and effort, and why the same experience may be more rewarding to one person than another.",
    sets: [{ keys: ["aesthetic", "economic", "individualistic", "political", "altruistic", "regulatory", "theoretical"] }],
  },
  {
    title: "Attributes",
    sub: "How you think and assess yourself",
    intro: "Attributes measures how clearly you process information about the world around you and how you currently see yourself. It helps you understand how you recognize people's needs, identify practical solutions, see the bigger picture, and understand yourself, your responsibilities, and your future.",
    sets: [
      { label: "External", keys: ["empathy", "practical_thinking", "systems_judgment"] },
      { label: "Internal", keys: ["self_belief", "role_awareness", "self_direction"] },
    ],
  },
];

const RATING_CHOICES = [
  ["very_true", "Very true"],
  ["mostly_true", "Mostly true"],
  ["somewhat_true", "Somewhat true"],
  ["not_true", "Not true"],
];

function InsightText({ text, className = "" }) {
  const paras = String(text || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  return (
    <div className={className}>
      {paras.map((p, i) => (
        <p key={i} className="m-0 mb-3 last:mb-0 text-sm leading-relaxed text-foreground whitespace-pre-line">{p}</p>
      ))}
    </div>
  );
}

function HowTrue({ previewId, personId, answer, canRate, onSaved }) {
  const [picked, setPicked] = useState(answer || null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!canRate) {
    if (!answer) return null;
    const word = RATING_CHOICES.find(([k]) => k === answer)?.[1];
    return <div className="text-xs text-muted mt-3">How true is this? Their answer: <span className="font-semibold text-foreground">{word}</span></div>;
  }

  const choose = async (key) => {
    const prev = picked;
    setPicked(key);
    setSaving(true);
    setFailed(false);
    try {
      await saveInsightRating(previewId, personId, key);
      onSaved?.(previewId, key);
    } catch {
      setPicked(prev);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="text-xs font-semibold text-muted mb-1.5">How true is this?</div>
      <div className="flex flex-wrap gap-1.5">
        {RATING_CHOICES.map(([key, label]) => (
          <button
            key={key}
            disabled={saving}
            onClick={() => choose(key)}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer border ${
              picked === key ? "bg-nav text-white border-nav" : "bg-transparent text-foreground border-border"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {failed && <div className="text-xs text-muted mt-1.5">{"Your answer didn't save. Please try again."}</div>}
    </div>
  );
}

function InsightsHolding() {
  return (
    <Card>
      <div className="py-10 text-center">
        <div className="text-base font-semibold text-foreground">Your insights are being prepared.</div>
      </div>
    </Card>
  );
}

function MyInsights({ person, showDrafts, canRate }) {
  const [data, setData] = useState(undefined); // undefined while loading, null when nothing to show
  const [openKey, setOpenKey] = useState(null);

  useEffect(() => {
    let alive = true;
    getInsightsForPerson(person.id, { includeDrafts: showDrafts })
      .then(d => { if (alive) setData(d); })
      .catch(() => { if (alive) setData(null); });
    return () => { alive = false; };
  }, [person.id, showDrafts]);

  if (data === undefined) {
    return <Card><div className="py-10 text-center text-sm text-muted">Loading insights...</div></Card>;
  }
  if (!data) return <InsightsHolding />;

  const byKey = Object.fromEntries(data.previews.map(p => [p.dimension_key, p]));
  const answers = Object.fromEntries(data.ratings.map(r => [r.preview_id, r.answer]));
  const isDraft = data.report.status === "draft";

  // The full insight: that dimension's section of the full report.
  if (openKey && byKey[openKey]) {
    const pv = byKey[openKey];
    const section = data.report.sections?.[openKey];
    return (
      <div>
        <button
          onClick={() => setOpenKey(null)}
          className="mb-3 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer border border-border bg-transparent text-foreground"
        >
          Back to all insights
        </button>
        <Card>
          <SectionTitle title={pv.title} />
          {section
            ? <InsightText text={section} />
            : <p className="text-sm text-muted m-0">{"This section isn't in the full report yet."}</p>}
        </Card>
      </div>
    );
  }

  return (
    <div>
      {isDraft && (
        <div className="mb-4 px-4 py-2.5 rounded-lg border border-border bg-subtle text-xs text-muted">
          {"Draft. Only you can see this until it's approved."}
        </div>
      )}
      {INSIGHT_GROUPS.map(group => {
        const hasAny = group.sets.some(s => s.keys.some(k => byKey[k]));
        if (!hasAny) return null;
        return (
          <Card key={group.title}>
            <SectionTitle title={group.title} sub={group.sub} />
            <p className="text-sm text-foreground leading-relaxed m-0 mb-5">{group.intro}</p>
            {group.sets.map(set => (
              <div key={set.label || "all"}>
                {set.label && set.keys.some(k => byKey[k]) && (
                  <div className="text-xs font-bold uppercase tracking-wide text-muted mt-2 mb-3">{set.label}</div>
                )}
                {set.keys.filter(k => byKey[k]).map(k => {
                  const pv = byKey[k];
                  return (
                    <div key={k} className="py-5 border-t border-border first:border-t-0 first:pt-0">
                      <h3 className="text-lg font-semibold text-foreground m-0 mb-2">{pv.title}</h3>
                      <InsightText text={pv.measures} className="mb-3 text-muted" />
                      <div className="text-xs font-bold uppercase tracking-wide text-muted mb-1.5">Your Personal Insight</div>
                      <InsightText text={pv.personal_insight} />
                      <button
                        onClick={() => setOpenKey(k)}
                        className="mt-3 p-0 border-none bg-transparent text-xs font-semibold text-foreground underline cursor-pointer"
                      >
                        Read the full insight
                      </button>
                      <HowTrue
                        previewId={pv.id}
                        personId={person.id}
                        answer={answers[pv.id]}
                        canRate={canRate}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Compare ─────────────────────────── */

function BiasSign({ bias }) {
  const b = normBiasChar(bias);
  if (!b || !BIAS_WORD[b]) return null;
  return <span className="text-muted"> {b} {BIAS_WORD[b]}</span>;
}

function CompareRow({ label, left, right, same }) {
  return (
    <div className="grid items-center gap-3 py-2 border-b border-border last:border-b-0" style={{ gridTemplateColumns: "1.1fr 1fr 1fr 70px" }}>
      <div className="text-[13px] font-semibold text-foreground">{label}</div>
      <div className="text-[13px] text-foreground">{left}</div>
      <div className="text-[13px] text-foreground">{right}</div>
      <div className={`text-[11px] font-bold text-right ${same ? "text-friction-low" : "text-muted"}`}>{same == null ? "" : same ? "Alike" : "Differ"}</div>
    </div>
  );
}

function CompareHeader({ leftName, rightName }) {
  return (
    <div className="grid gap-3 pb-2 mb-1 border-b border-border text-[11px] font-bold uppercase tracking-wide text-muted" style={{ gridTemplateColumns: "1.1fr 1fr 1fr 70px" }}>
      <div />
      <div>{leftName}</div>
      <div>{rightName}</div>
      <div />
    </div>
  );
}

function Compare({ person, team }) {
  const others = team.filter(p => p.id !== person.id && p.status !== "pending" && p.disc);
  const [otherId, setOtherId] = useState(null);
  const other = others.find(p => p.id === otherId) || null;

  const first = (p) => p.name.split(" ")[0];
  const missing = "Band missing";

  return (
    <div>
      <Card>
        <SectionTitle title="Compare" sub="See where two people are alike and where they differ" />
        <label className="text-xs font-semibold text-muted block mb-1.5" htmlFor="compare-pick">Compare {first(person)} with</label>
        <select
          id="compare-pick"
          value={otherId || ""}
          onChange={e => setOtherId(e.target.value || null)}
          className="w-full max-w-sm px-3 py-2 rounded-lg border border-border bg-card text-sm text-foreground"
        >
          <option value="">Pick someone you lead</option>
          {others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {others.length === 0 && <p className="text-xs text-muted mt-2">No one else on this team has completed an assessment yet.</p>}
      </Card>

      {other && (
        <>
          <Card>
            <SectionTitle title="DISC" sub="How each person naturally prefers to operate" />
            <CompareHeader leftName={first(person)} rightName={first(other)} />
            {DISC_DIMS.map(({ dim, label }) => {
              const a = person.discBands?.[dim];
              const b = other.discBands?.[dim];
              const ta = discTier(person.discBands, dim);
              const tb = discTier(other.discBands, dim);
              return <CompareRow key={dim} label={label} left={a || missing} right={b || missing} same={ta && tb ? ta === tb : null} />;
            })}
          </Card>

          <Card>
            <SectionTitle title="Values" sub="What motivates each person" />
            <CompareHeader leftName={first(person)} rightName={first(other)} />
            {VALUE_ORDER.map(v => {
              const ta = valueTier(person.valuesBands, v);
              const tb = valueTier(other.valuesBands, v);
              return (
                <CompareRow key={v} label={v}
                  left={valueBandDisplay(person.valuesBands, v).l}
                  right={valueBandDisplay(other.valuesBands, v).l}
                  same={ta && tb ? ta === tb : null} />
              );
            })}
          </Card>

          <Card>
            <SectionTitle title="Attributes" sub="Clarity and bias for each person" />
            <CompareHeader leftName={first(person)} rightName={first(other)} />
            {[...(person.attr?.ext || []), ...(person.attr?.int || [])].map(a => {
              const bAttr = [...(other.attr?.ext || []), ...(other.attr?.int || [])].find(x => x.name === a.name);
              const ta = attrTier(a.score);
              const tb = bAttr ? attrTier(bAttr.score) : null;
              const sameBias = bAttr ? normBiasChar(a.bias) === normBiasChar(bAttr.bias) : false;
              return (
                <CompareRow key={a.name} label={attrLabel(a.name)}
                  left={<>{CLARITY_WORD[ta] || "Not reported"}<BiasSign bias={a.bias} /></>}
                  right={bAttr ? <>{CLARITY_WORD[tb] || "Not reported"}<BiasSign bias={bAttr.bias} /></> : "Not reported"}
                  same={ta && tb ? (ta === tb && sameBias) : null} />
              );
            })}
            <div className="text-xs text-muted mt-3">+ Requires · − Undervalues · = Balanced</div>
          </Card>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── Profile ─────────────────────────── */

export function ProfileView({ person, team = [], isLeaderView = false, showDrafts = false, canRate = false, photos = {}, onUploadPhoto }) {
  const isMobile = useIsMobile();
  const [tab, setTab] = useState("results");
  const activeTab = tab === "compare" && !isLeaderView ? "results" : tab;

  const domStyle = getDom(person.disc.natural);
  const primaryDim = domStyle.split("/")[0];

  const tabs = [
    ["results", "My Results"],
    ["insights", "My Insights"],
    ...(isLeaderView ? [["compare", "Compare"]] : []),
  ];

  return (
    <div>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className={`mb-5 flex ${isMobile ? "flex-col items-stretch gap-3" : "flex-row items-start justify-between"}`}
      >
        <div className="flex gap-3 items-center">
          <PhotoAvatar
            personId={person.id}
            name={person.name}
            bgColor={`var(--disc-${primaryDim.toLowerCase()})`}
            photo={photos[person.id]}
            onUpload={onUploadPhoto}
            size={isMobile ? 56 : 72}
            square={true}
          />
          <div>
            <h1 className={`m-0 font-extrabold tracking-tight ${isMobile ? "text-xl" : "text-2xl"}`}>{person.name}</h1>
            <div className="text-xs text-muted mt-0.5">Love Where You Lead Profile</div>
          </div>
        </div>
        <div className={`flex items-center gap-2 flex-wrap ${isMobile ? "justify-start" : "justify-end"}`}>
          <div className="flex bg-subtle rounded-lg border border-border overflow-hidden">
            {tabs.map(([t, label]) => (
              <TabButton key={t} active={activeTab === t} onClick={() => setTab(t)}>{label}</TabButton>
            ))}
          </div>
          <div className="px-3.5 py-1.5 bg-subtle rounded-lg border border-border text-center">
            <div className="text-[9px] font-bold text-muted uppercase tracking-wider">Style</div>
            <div className="text-base font-extrabold mt-0.5">{domStyle}</div>
          </div>
        </div>
      </motion.div>

      {activeTab === "results" && <MyResults person={person} team={team} />}
      {activeTab === "insights" && <MyInsights key={person.id} person={person} showDrafts={showDrafts} canRate={canRate} />}
      {activeTab === "compare" && <Compare person={person} team={team} />}
    </div>
  );
}
