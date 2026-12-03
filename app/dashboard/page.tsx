import {
  Archive,
  ArrowRight,
  CircleAlert,
  Database,
  FileText,
  GitBranch,
  LockKeyhole,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  XCircle,
} from "lucide-react";
import Link from "next/link";

const implementation = [
  { label: "PDF ingestion", value: 100, detail: "upload, signature check, storage" },
  { label: "Retrieval pipeline", value: 100, detail: "extract, chunk, embed, rank" },
  { label: "Answer experience", value: 100, detail: "Gemini answers with evidence" },
  { label: "Public readiness", value: 56, detail: "security and deployment gates remain" },
];

const timeline = [
  {
    date: "16 AUG 2026",
    title: "Local foundation complete",
    detail: "Auth, RLS, private storage, Gemini migration, and demo limits were added locally.",
    tone: "violet",
  },
  {
    date: "24 AUG 2026",
    title: "Status corrected",
    detail: "The repo was explicitly treated as an unfinished checkpoint, not a fully cleared release.",
    tone: "blue",
  },
  {
    date: "NEXT",
    title: "Verify before public launch",
    detail: "Run the real checks, apply the Supabase quota migration, then request explicit deployment approval.",
    tone: "amber",
  },
];

function StatusRow({
  icon,
  label,
  detail,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  detail: string;
  tone: "good" | "warn" | "bad";
}) {
  const colors = {
    good: "border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-200",
    warn: "border-amber-300/15 bg-amber-300/[0.06] text-amber-200",
    bad: "border-rose-300/15 bg-rose-300/[0.06] text-rose-200",
  };

  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3.5 ${colors[tone]}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>
        <p className="text-sm font-semibold text-slate-100">{label}</p>
        <p className="mt-1 text-xs leading-5 text-slate-400">{detail}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#070817] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_12%_0%,rgba(124,58,237,0.26),transparent_28%),radial-gradient(circle_at_92%_4%,rgba(14,165,233,0.18),transparent_25%),linear-gradient(145deg,#070817_0%,#10152c_55%,#0a1020_100%)]" />
      <div className="pointer-events-none fixed inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] [background-size:52px_52px]" />

      <div className="relative mx-auto max-w-7xl px-5 py-6 lg:px-8 lg:py-9">
        <header className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-violet-200">
              <span className="flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5">
                <Archive size={14} /> DocuVault intelligence brief
              </span>
              <span className="text-slate-500">06 SEP 2026 · LOCAL REPO READOUT</span>
            </div>
            <h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.04em] text-white md:text-6xl">
              Private documents,<br />
              <span className="bg-gradient-to-r from-violet-200 via-blue-200 to-cyan-200 bg-clip-text text-transparent">local intelligence.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 md:text-lg">
              A visual readout of the repository: a source-backed PDF RAG workspace with a solid local core and a clearly unfinished public-release gate.
            </p>
          </div>
          <Link href="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 text-sm font-semibold text-slate-200 transition hover:border-violet-300/40 hover:bg-violet-400/10">
            Open workspace <ArrowRight size={16} />
          </Link>
        </header>

        <section className="grid gap-4 py-7 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["10", "core capabilities complete", "Implementation matrix"],
            ["10", "security checks passed locally", "Earlier review notes"],
            ["4", "security gaps still open", "Must close before release"],
            ["1", "PDF per demo account", "Current product constraint"],
          ].map(([value, label, detail], index) => (
            <div key={label} className="glass-panel rounded-2xl p-5">
              <p className={`text-4xl font-semibold tracking-tight ${index === 2 ? "text-amber-200" : "text-white"}`}>{value}</p>
              <p className="mt-2 text-sm font-medium text-slate-200">{label}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="glass-panel rounded-2xl p-5 md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">01 / System map</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">The product is a pipeline, not a chatbot</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Every answer is supposed to be grounded in a stored document chunk, with the selected PDF receiving a deliberate relevance boost.</p>
              </div>
              <GitBranch className="hidden text-violet-200 md:block" size={22} />
            </div>

            <div className="mt-7 overflow-x-auto pb-2">
              <svg viewBox="0 0 920 285" className="min-w-[760px]" role="img" aria-label="DocuVault architecture flow">
                <defs>
                  <linearGradient id="flowLine" x1="0" x2="1">
                    <stop stopColor="#a78bfa" />
                    <stop offset="1" stopColor="#38bdf8" />
                  </linearGradient>
                  <filter id="glow"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                </defs>
                <path d="M155 75H255M385 75H485M615 75H715" stroke="url(#flowLine)" strokeWidth="3" filter="url(#glow)" />
                <path d="M550 105V190H705" stroke="#64748b" strokeDasharray="7 7" strokeWidth="2" />
                {[{ x: 25, icon: "PDF", title: "Upload PDF", sub: "validate + store" }, { x: 255, icon: "TXT", title: "Extract & chunk", sub: "overlap = 200" }, { x: 485, icon: "AI", title: "Embed locally", sub: "Gemini 768d" }, { x: 715, icon: "DB", title: "Supabase vault", sub: "RLS protected" }].map((node) => (
                  <g key={node.title} transform={`translate(${node.x}, 32)`}>
                    <rect width="130" height="86" rx="16" fill="rgba(255,255,255,0.06)" stroke="rgba(167,139,250,0.35)" />
                    <text x="18" y="28" fill="#c4b5fd" fontSize="12" fontWeight="700">{node.icon}</text>
                    <text x="18" y="51" fill="#f8fafc" fontSize="14" fontWeight="700">{node.title}</text>
                    <text x="18" y="70" fill="#94a3b8" fontSize="11">{node.sub}</text>
                  </g>
                ))}
                <g transform="translate(705, 165)">
                  <rect width="190" height="88" rx="16" fill="rgba(14,165,233,0.1)" stroke="rgba(56,189,248,0.45)" />
                  <text x="18" y="28" fill="#7dd3fc" fontSize="12" fontWeight="700">ANSWER LOOP</text>
                  <text x="18" y="52" fill="#f8fafc" fontSize="14" fontWeight="700">Question → rank → cite</text>
                  <text x="18" y="72" fill="#94a3b8" fontSize="11">Gemini answer + evidence cards</text>
                </g>
                <text x="28" y="164" fill="#64748b" fontSize="11" letterSpacing="1.5">READ PATH</text>
                <text x="28" y="189" fill="#cbd5e1" fontSize="15">active document boost (+0.12)</text>
                <text x="28" y="216" fill="#94a3b8" fontSize="12">then fallback to other indexed chunks</text>
              </svg>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 md:p-7">
            <p className="eyebrow">02 / Release signal</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">Readiness is the bottleneck</h2>
            <div className="mt-7 flex items-center gap-6">
              <div className="relative size-36 shrink-0 rounded-full" style={{ background: "conic-gradient(#a78bfa 0 56%, #fbbf24 56% 78%, #fb7185 78% 100%)" }}>
                <div className="absolute inset-[11px] flex flex-col items-center justify-center rounded-full bg-[#11162d]">
                  <span className="text-3xl font-semibold">56%</span>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500">release-ready</span>
                </div>
              </div>
              <div className="space-y-3 text-xs text-slate-300">
                <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-violet-300" /> 10 passed locally</p>
                <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-amber-300" /> 4 partial / pending</p>
                <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-rose-300" /> 4 failed checks</p>
              </div>
            </div>
            <div className="mt-7 space-y-3">
              <StatusRow icon={<ShieldCheck size={17} />} label="Privacy boundary exists" detail="Auth, RLS, storage isolation, and server-side secrets are present." tone="good" />
              <StatusRow icon={<CircleAlert size={17} />} label="Deployment boundary is explicit" detail="No public deploy without a fresh verification pass and approval." tone="warn" />
              <StatusRow icon={<XCircle size={17} />} label="Hardening is not complete" detail="Rate limiting, bot protection, headers, and dependency advisories remain in the notes." tone="bad" />
            </div>
          </div>
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="glass-panel rounded-2xl p-5 md:p-7">
            <p className="eyebrow">03 / Implementation pulse</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">Strong inside the local boundary</h2>
            <div className="mt-7 space-y-5">
              {implementation.map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex items-end justify-between gap-3">
                    <div><p className="text-sm font-semibold text-slate-100">{item.label}</p><p className="mt-1 text-xs text-slate-500">{item.detail}</p></div>
                    <span className="text-sm font-semibold text-violet-200">{item.value}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${item.value < 70 ? "bg-gradient-to-r from-amber-300 to-rose-300" : "bg-gradient-to-r from-violet-300 to-cyan-300"}`} style={{ width: `${item.value}%` }} /></div>
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-start gap-3 rounded-xl border border-violet-300/15 bg-violet-300/[0.06] p-4">
              <Sparkles className="mt-0.5 shrink-0 text-violet-200" size={17} />
              <p className="text-xs leading-5 text-slate-300">The clearest product pattern is evidence-first: ingestion, retrieval, and answer generation are all designed around inspectable source context.</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 md:p-7">
            <p className="eyebrow">04 / Decision timeline</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">From build momentum to launch discipline</h2>
            <div className="relative mt-8 space-y-7 pl-7 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-gradient-to-b before:from-violet-300/70 before:via-blue-300/50 before:to-amber-300/70">
              {timeline.map((item) => (
                <div key={item.title} className="relative">
                  <span className={`absolute -left-7 top-1 size-[19px] rounded-full border-4 border-[#11162d] ${item.tone === "violet" ? "bg-violet-300" : item.tone === "blue" ? "bg-blue-300" : "bg-amber-300"}`} />
                  <p className="text-[11px] font-semibold tracking-[0.2em] text-slate-500">{item.date}</p>
                  <h3 className="mt-1 text-base font-semibold text-slate-100">{item.title}</h3>
                  <p className="mt-1 max-w-xl text-sm leading-6 text-slate-400">{item.detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              {[
                [UploadCloud, "Ingest", "PDF → chunks"],
                [Database, "Protect", "RLS + storage"],
                [MessageSquare, "Answer", "cite evidence"],
              ].map(([Icon, title, sub]) => {
                const IconComponent = Icon as typeof UploadCloud;
                return <div key={title as string} className="rounded-xl border border-white/10 bg-black/15 p-3"><IconComponent size={17} className="text-cyan-200" /><p className="mt-3 text-xs font-semibold text-slate-100">{title as string}</p><p className="mt-1 text-[11px] text-slate-500">{sub as string}</p></div>;
              })}
            </div>
          </div>
        </section>

        <footer className="mt-7 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-slate-500 md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2"><LockKeyhole size={14} className="text-emerald-300" /> Based on the repository and dated project notes; not a live deployment audit.</p>
          <p className="flex items-center gap-2"><FileText size={14} /> Next honest move: re-run checks, then decide.</p>
        </footer>
      </div>
    </main>
  );
}
