import { useState, useMemo } from "react";

// ── Current Cap Table (ESOP broken out) ──────────────────────────────────────
const CURRENT_SHAREHOLDERS = [
  { name: "Abhinav Kukreja", type: "Equity", shares: 49500, group: "Promoter" },
  { name: "Pooja Kukreja", type: "Equity", shares: 500, group: "Promoter" },
  { name: "Dalmia Family Office Trust", type: "Pre-Seed CCPS", shares: 2605, group: "Investor" },
  { name: "Manish & Renu Gandhi", type: "Pre-Seed CCPS", shares: 2423, group: "Investor" },
  { name: "Pharos Ventures (Fund I)", type: "Pre-Seed CCPS", shares: 1568, group: "Investor" },
  { name: "Aakash Varshney", type: "Pre-Seed CCPS", shares: 425, group: "Investor" },
  { name: "Siddhant Agrawal", type: "Pre-Seed CCPS", shares: 300, group: "Investor" },
  { name: "Shivek Behl", type: "Pre-Seed CCPS", shares: 181, group: "Investor" },
  { name: "Ken Singer", type: "Pre-Seed CCPS", shares: 156, group: "Investor" },
  { name: "Manoj Agarwal", type: "Pre-Seed CCPS", shares: 119, group: "Investor" },
  // ESOP breakdown: Armaan 1%, Aryan 1%, Naman 1%, Pre-Seed unallocated 3%
  { name: "Armaan Sharma", type: "ESOP", shares: 625, group: "ESOP" },
  { name: "Aryan Garg", type: "ESOP", shares: 625, group: "ESOP" },
  { name: "Naman Seth", type: "ESOP", shares: 625, group: "ESOP" },
  { name: "Pre-Seed ESOPs (Unallocated)", type: "ESOP", shares: 1874, group: "ESOP" },
  { name: "Advisory Share Pool", type: "Equity", shares: 937, group: "Pool" },
];
const TOTAL_CURRENT = CURRENT_SHAREHOLDERS.reduce((s, h) => s + h.shares, 0); // 62,463
const PRESEED_RAISED = 750000;
const PRESEED_VAL = 6000000;
const PRESEED_PPS = PRESEED_VAL / TOTAL_CURRENT;
const ESOP_PCT = 0.10; // 10% new ESOP pool at each round

const GC = {
  Promoter: "#00e5a0", Investor: "#7c8aff", Pool: "#fbbf24", ESOP: "#f59e0b",
  "Tranche 1": "#ff6b8a", "Tranche 2": "#c084fc", "Single Round": "#ff6b8a",
  "New ESOP": "#fb923c", "T1 ESOP": "#fb923c", "T2 ESOP": "#e879f9",
};

// ── Formatting Helpers ───────────────────────────────────────────────────────
function fmt(n) {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${a.toFixed(0)}`;
}
function pct(v) { return v < 0.01 && v >= 0 ? (v === 0 ? "0.00%" : "<0.01%") : `${v.toFixed(2)}%`; }
function pp(v) { return `${v > 0 ? "+" : ""}${v.toFixed(2)}pp`; }

// ── Round Math (with 10% ESOP pool expansion pre-money) ─────────────────────
// ESOP pool is created pre-money: it dilutes existing holders but NOT the new investor.
// Final total T = existing / (1 - investorPct - esopPct)
// where investorPct = roundSize / postMoney
function computeSingle(roundSize, preMoney) {
  const postMoney = preMoney + roundSize;
  const investorPct = roundSize / postMoney;
  const totalPost = Math.round(TOTAL_CURRENT / (1 - investorPct - ESOP_PCT));
  const newEsop = Math.round(totalPost * ESOP_PCT);
  const newInvestor = Math.round(totalPost * investorPct);
  const pps = postMoney / totalPost;

  const table = CURRENT_SHAREHOLDERS.map(h => ({
    ...h,
    prePct: (h.shares / TOTAL_CURRENT) * 100,
    postPct: (h.shares / totalPost) * 100,
    dollarVal: (h.shares / totalPost) * postMoney,
    preVal: (h.shares / TOTAL_CURRENT) * PRESEED_VAL,
  }));
  const promoterPct = table.filter(r => r.group === "Promoter").reduce((s, r) => s + r.postPct, 0);
  const investorFinalPct = (newInvestor / totalPost) * 100;
  const esopFinalPct = (newEsop / totalPost) * 100;

  return {
    postMoney, totalPost, pps, table, promoterPct,
    investorPct: investorFinalPct,
    newInvestorRows: [
      { label: "Series A ESOP Pool", shares: newEsop, pct: esopFinalPct, color: GC["New ESOP"], dollarVal: (newEsop / totalPost) * postMoney, isEsop: true },
      { label: "Series A Investor", shares: newInvestor, pct: investorFinalPct, color: GC["Single Round"], dollarVal: (newInvestor / totalPost) * postMoney },
    ],
    valMultiple: postMoney / PRESEED_VAL,
    newEsop, newInvestor,
  };
}

function computeTranches(t1Size, t1Pre, t2Size, t2Pre) {
  // ── Tranche 1 ──
  const t1Post = t1Pre + t1Size;
  const t1InvPct = t1Size / t1Post;
  const afterT1Total = Math.round(TOTAL_CURRENT / (1 - t1InvPct - ESOP_PCT));
  const t1Esop = Math.round(afterT1Total * ESOP_PCT);
  const t1Inv = Math.round(afterT1Total * t1InvPct);

  // ── Tranche 2 (on post-T1 base) ──
  const t2Post = t2Pre + t2Size;
  const t2InvPct = t2Size / t2Post;
  const afterT2Total = Math.round(afterT1Total / (1 - t2InvPct - ESOP_PCT));
  const t2Esop = Math.round(afterT2Total * ESOP_PCT);
  const t2Inv = Math.round(afterT2Total * t2InvPct);

  const totalRaised = t1Size + t2Size;
  const pps = t2Post / afterT2Total;

  const table = CURRENT_SHAREHOLDERS.map(h => ({
    ...h,
    prePct: (h.shares / TOTAL_CURRENT) * 100,
    midPct: (h.shares / afterT1Total) * 100,
    postPct: (h.shares / afterT2Total) * 100,
    dollarVal: (h.shares / afterT2Total) * t2Post,
    preVal: (h.shares / TOTAL_CURRENT) * PRESEED_VAL,
  }));
  const promoterPct = table.filter(r => r.group === "Promoter").reduce((s, r) => s + r.postPct, 0);

  return {
    postMoney: t2Post, totalRaised, pps,
    t1: { newShares: t1Inv, esopShares: t1Esop, pct: (t1Inv / afterT2Total) * 100, esopPct: (t1Esop / afterT2Total) * 100, postMoney: t1Post },
    t2: { newShares: t2Inv, esopShares: t2Esop, pct: (t2Inv / afterT2Total) * 100, esopPct: (t2Esop / afterT2Total) * 100, postMoney: t2Post },
    totalPost: afterT2Total, totalAfterT1: afterT1Total, table, promoterPct,
    newInvestorRows: [
      { label: "T1 ESOP Pool", shares: t1Esop, pct: (t1Esop / afterT2Total) * 100, color: GC["T1 ESOP"], dollarVal: (t1Esop / afterT2Total) * t2Post, isEsop: true },
      { label: "Tranche 1 Investor", shares: t1Inv, pct: (t1Inv / afterT2Total) * 100, color: GC["Tranche 1"], dollarVal: (t1Inv / afterT2Total) * t2Post },
      { label: "T2 ESOP Pool", shares: t2Esop, pct: (t2Esop / afterT2Total) * 100, color: GC["T2 ESOP"], dollarVal: (t2Esop / afterT2Total) * t2Post, isEsop: true },
      { label: "Tranche 2 Investor", shares: t2Inv, pct: (t2Inv / afterT2Total) * 100, color: GC["Tranche 2"], dollarVal: (t2Inv / afterT2Total) * t2Post },
    ],
    valMultiple: t2Post / PRESEED_VAL,
  };
}

// ── UI Components ────────────────────────────────────────────────────────────
function Slider({ label, value, onChange, min, max, step, format, accent = "#00e5a0" }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ color: "#94a3b8", fontSize: 11, fontFamily: "var(--mono)", letterSpacing: "0.05em", textTransform: "uppercase" }}>{label}</span>
        <span style={{ color: "#fff", fontSize: 15, fontFamily: "var(--mono)", fontWeight: 700 }}>{format(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} style={{ width: "100%", accentColor: accent, height: 5, cursor: "pointer" }} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
        <span style={{ color: "#334155", fontSize: 10, fontFamily: "var(--mono)" }}>{format(min)}</span>
        <span style={{ color: "#334155", fontSize: 10, fontFamily: "var(--mono)" }}>{format(max)}</span>
      </div>
    </div>
  );
}

function MetricCard({ label, value, sub, highlight }) {
  return (
    <div style={{ background: "#111827", borderRadius: 10, padding: "13px 10px", border: `1px solid ${highlight ? "rgba(0,229,160,0.25)" : "#1e293b"}`, textAlign: "center" }}>
      <div style={{ color: "#64748b", fontSize: 9, fontFamily: "var(--mono)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>{label}</div>
      <div style={{ color: highlight ? "#00e5a0" : "#fff", fontSize: 15, fontFamily: "var(--mono)", fontWeight: 700, transition: "all 0.3s" }}>{value}</div>
      {sub && <div style={{ color: "#475569", fontSize: 9, fontFamily: "var(--mono)", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Donut({ segments, size = 110 }) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  let cum = 0;
  const r = size * 0.375, circ = 2 * Math.PI * r;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size }}>
      {segments.filter(s => s.value > 0).map((seg, i) => {
        const p = (seg.value / total) * 100, off = (cum / total) * circ;
        cum += seg.value;
        return <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={seg.color} strokeWidth={size * 0.12} strokeDasharray={`${(p / 100) * circ} ${circ}`} strokeDashoffset={-off} style={{ transition: "all 0.4s ease", transformOrigin: "center", transform: "rotate(-90deg)" }} />;
      })}
      <circle cx={size / 2} cy={size / 2} r={r * 0.65} fill="#0b1120" />
    </svg>
  );
}

function buildGroups(result) {
  const g = [
    { label: "Promoters", color: GC.Promoter, value: result.table.filter(r => r.group === "Promoter").reduce((s, r) => s + r.postPct, 0) },
    { label: "Pre-Seed Investors", color: GC.Investor, value: result.table.filter(r => r.group === "Investor").reduce((s, r) => s + r.postPct, 0) },
    { label: "Pre-Seed ESOPs", color: GC.ESOP, value: result.table.filter(r => r.group === "ESOP").reduce((s, r) => s + r.postPct, 0) },
    { label: "Advisory Pool", color: GC.Pool, value: result.table.filter(r => r.group === "Pool").reduce((s, r) => s + r.postPct, 0) },
  ];
  result.newInvestorRows.forEach(r => g.push({ label: r.label, color: r.color, value: r.pct }));
  return g;
}

function CapTable({ result, showMid, showDollar, postMoney, label, accentColor }) {
  const headers = ["Shareholder", "Shares", ...(showMid ? ["Post-T1 %"] : []), "Ownership %", ...(showDollar ? ["$ Value", "vs Pre-Seed"] : []), "Dilution"];
  return (
    <div style={{ overflowX: "auto" }}>
      {label && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
          <div style={{ width: 8, height: 3, borderRadius: 2, background: accentColor || "#fff" }} />
          <span style={{ fontFamily: "var(--mono)", fontSize: 11, fontWeight: 700, color: accentColor || "#fff", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
        </div>
      )}
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr style={{ borderBottom: "1px solid #1e293b" }}>
            {headers.map((h, i) => (
              <th key={i} style={{ padding: "7px 6px", textAlign: i === 0 ? "left" : "right", color: "#475569", fontWeight: 500, fontSize: 9, fontFamily: "var(--mono)", textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.table.map((row, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #0f172a" }}>
              <td style={{ padding: "7px 6px", color: "#e2e8f0", fontSize: 11 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 5, height: 5, borderRadius: "50%", background: GC[row.group], flexShrink: 0, display: "inline-block" }} />
                  <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 155, display: "inline-block" }}>{row.name}</span>
                </span>
              </td>
              <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#94a3b8" }}>{row.shares.toLocaleString()}</td>
              {showMid && <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#cbd5e1" }}>{pct(row.midPct)}</td>}
              <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#fff", fontWeight: 700 }}>{pct(row.postPct)}</td>
              {showDollar && (
                <>
                  <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#00e5a0", fontWeight: 700 }}>{fmt(row.dollarVal)}</td>
                  <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: row.dollarVal >= row.preVal ? "#00e5a0" : "#f87171", fontSize: 10 }}>
                    {row.preVal > 0 ? `${(row.dollarVal / row.preVal).toFixed(1)}x` : "—"}
                  </td>
                </>
              )}
              <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#f87171", fontSize: 10 }}>-{(row.prePct - row.postPct).toFixed(2)}pp</td>
            </tr>
          ))}
          {result.newInvestorRows.map((nr, i) => (
            <tr key={`n${i}`} style={{ borderBottom: "1px solid #0f172a", background: `${nr.color}08` }}>
              <td style={{ padding: "7px 6px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 5, height: 5, borderRadius: "50%", background: nr.color, flexShrink: 0, display: "inline-block" }} />
                  <span style={{ fontWeight: 700, color: nr.color, fontSize: 11 }}>{nr.label} {nr.isEsop ? "" : "(New)"}</span>
                </span>
              </td>
              <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: nr.color, fontWeight: 700 }}>{nr.shares.toLocaleString()}</td>
              {showMid && <td style={{ padding: "7px 6px", textAlign: "right", color: "#334155", fontFamily: "var(--mono)" }}>
                {(i <= 1 && result.totalAfterT1) ? pct((nr.shares / result.totalAfterT1) * 100) : "—"}
              </td>}
              <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: nr.color, fontWeight: 700 }}>{pct(nr.pct)}</td>
              {showDollar && (
                <>
                  <td style={{ padding: "7px 6px", textAlign: "right", fontFamily: "var(--mono)", color: nr.color, fontWeight: 700 }}>{fmt(nr.dollarVal)}</td>
                  <td style={{ padding: "7px 6px", textAlign: "right", color: "#334155" }}>—</td>
                </>
              )}
              <td style={{ padding: "7px 6px", textAlign: "right", color: "#334155" }}>—</td>
            </tr>
          ))}
          <tr style={{ borderTop: "2px solid #1e293b" }}>
            <td style={{ padding: "9px 6px", color: "#fff", fontWeight: 700 }}>Total</td>
            <td style={{ padding: "9px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#fff", fontWeight: 700 }}>{result.totalPost.toLocaleString()}</td>
            {showMid && <td style={{ padding: "9px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#fff", fontWeight: 700 }}>100%</td>}
            <td style={{ padding: "9px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#fff", fontWeight: 700 }}>100%</td>
            {showDollar && (
              <>
                <td style={{ padding: "9px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#00e5a0", fontWeight: 700 }}>{fmt(postMoney)}</td>
                <td style={{ padding: "9px 6px", textAlign: "right", fontFamily: "var(--mono)", color: "#64748b", fontSize: 10 }}>{(postMoney / PRESEED_VAL).toFixed(1)}x</td>
              </>
            )}
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode] = useState("single");
  const [sRound, setSRound] = useState(12000000);
  const [sPre, setSPre] = useState(50000000);
  const [t1Size, setT1Size] = useState(5000000);
  const [t1Pre, setT1Pre] = useState(40000000);
  const [t2Size, setT2Size] = useState(7000000);
  const [t2Pre, setT2Pre] = useState(65000000);

  const single = useMemo(() => computeSingle(sRound, sPre), [sRound, sPre]);
  const tranched = useMemo(() => computeTranches(t1Size, t1Pre, t2Size, t2Pre), [t1Size, t1Pre, t2Size, t2Pre]);

  const tabBtn = (a) => ({
    padding: "9px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontFamily: "var(--mono)", fontWeight: 700, letterSpacing: "0.03em",
    background: a ? "rgba(0,229,160,0.12)" : "transparent", color: a ? "#00e5a0" : "#64748b", transition: "all 0.2s",
  });

  return (
    <div style={{ "--mono": "'Space Mono', monospace", "--sans": "'DM Sans', sans-serif", minHeight: "100vh", background: "#0b1120", color: "#e2e8f0", fontFamily: "var(--sans)", padding: "24px 16px" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
      <style>{`
        input[type=range]{-webkit-appearance:none;appearance:none;background:#1e293b;border-radius:3px;outline:none}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#00e5a0;cursor:pointer;border:2px solid #0b1120}
        input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#00e5a0;cursor:pointer;border:2px solid #0b1120}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        .fu{animation:fadeUp 0.35s ease both}
        .cd{background:#111827;border-radius:14px;padding:20px;border:1px solid #1e293b}
        ::-webkit-scrollbar{height:5px;width:5px}::-webkit-scrollbar-track{background:#0b1120}::-webkit-scrollbar-thumb{background:#1e293b;border-radius:3px}
      `}</style>

      <div style={{ maxWidth: 920, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 20 }} className="fu">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#00e5a0" }} />
            <span style={{ color: "#00e5a0", fontSize: 11, fontFamily: "var(--mono)", letterSpacing: "0.1em", textTransform: "uppercase" }}>Neocambrian AI</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#fff" }}>Series A Scenario Modeler</h1>
          <p style={{ margin: "4px 0 0", color: "#475569", fontSize: 12, fontFamily: "var(--mono)" }}>
            Pre-seed: {fmt(PRESEED_RAISED)} @ {fmt(PRESEED_VAL)} post · {TOTAL_CURRENT.toLocaleString()} shares · {fmt(PRESEED_PPS)}/share · 10% ESOP pool created at each closing
          </p>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 18, background: "#111827", borderRadius: 10, padding: 3, width: "fit-content", border: "1px solid #1e293b" }} className="fu">
          {[["single", "Single Close"], ["tranche", "Two Tranches"], ["compare", "Compare"]].map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} style={tabBtn(mode === k)}>{l}</button>
          ))}
        </div>

        {/* ════════════════════ SINGLE ════════════════════ */}
        {mode === "single" && (
          <div className="fu" key="s">
            <div className="cd" style={{ marginBottom: 16 }}>
              <Slider label="Round Size" value={sRound} onChange={setSRound} min={1e6} max={30e6} step={5e5} format={fmt} />
              <Slider label="Pre-Money Valuation" value={sPre} onChange={setSPre} min={20e6} max={150e6} step={1e6} format={fmt} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, marginBottom: 16 }}>
              <MetricCard label="Post-Money" value={fmt(single.postMoney)} />
              <MetricCard label="Investor %" value={pct(single.investorPct)} />
              <MetricCard label="Promoter %" value={pct(single.promoterPct)} highlight />
              <MetricCard label="New ESOP" value={pct((single.newEsop / single.totalPost) * 100)} sub={`${single.newEsop.toLocaleString()} shares`} />
              <MetricCard label="Price/Share" value={fmt(single.pps)} sub={`${single.valMultiple.toFixed(1)}x step-up`} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 14, marginBottom: 16 }} className="cd">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><Donut segments={buildGroups(single).map(g => ({ value: g.value, color: g.color }))} /></div>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 7 }}>
                {buildGroups(single).map((g, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "#cbd5e1" }}><span style={{ width: 7, height: 7, borderRadius: 2, background: g.color, display: "inline-block" }} />{g.label}</span>
                    <span style={{ fontFamily: "var(--mono)", fontWeight: 700, color: "#fff", fontSize: 12 }}>{pct(g.value)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="cd"><CapTable result={single} showMid={false} showDollar={true} postMoney={single.postMoney} /></div>
          </div>
        )}

        {/* ════════════════════ TRANCHE ════════════════════ */}
        {mode === "tranche" && (
          <div className="fu" key="t">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
              <div className="cd" style={{ borderColor: "rgba(255,107,138,0.2)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: GC["Tranche 1"] }} />
                  <span style={{ fontFamily: "var(--mono)", fontSize: 11, fontWeight: 700, color: GC["Tranche 1"], textTransform: "uppercase" }}>Tranche 1</span>
                  <span style={{ fontSize: 9, color: "#64748b", fontFamily: "var(--mono)", marginLeft: "auto" }}>+10% ESOP</span>
                </div>
                <Slider label="Amount" value={t1Size} onChange={setT1Size} min={1e6} max={15e6} step={5e5} format={fmt} accent="#ff6b8a" />
                <Slider label="Pre-Money" value={t1Pre} onChange={setT1Pre} min={15e6} max={100e6} step={1e6} format={fmt} accent="#ff6b8a" />
              </div>
              <div className="cd" style={{ borderColor: "rgba(192,132,252,0.2)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: GC["Tranche 2"] }} />
                  <span style={{ fontFamily: "var(--mono)", fontSize: 11, fontWeight: 700, color: GC["Tranche 2"], textTransform: "uppercase" }}>Tranche 2</span>
                  <span style={{ fontSize: 9, color: "#64748b", fontFamily: "var(--mono)", marginLeft: "auto" }}>+10% ESOP</span>
                </div>
                <Slider label="Amount" value={t2Size} onChange={setT2Size} min={1e6} max={20e6} step={5e5} format={fmt} accent="#c084fc" />
                <Slider label="Pre-Money" value={t2Pre} onChange={setT2Pre} min={20e6} max={150e6} step={1e6} format={fmt} accent="#c084fc" />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, marginBottom: 16 }}>
              <MetricCard label="Total Raised" value={fmt(tranched.totalRaised)} />
              <MetricCard label="T1 Post-Money" value={fmt(tranched.t1.postMoney)} sub={`Inv ${pct(tranched.t1.pct)} · ESOP ${pct(tranched.t1.esopPct)}`} />
              <MetricCard label="T2 Post-Money" value={fmt(tranched.t2.postMoney)} sub={`Inv ${pct(tranched.t2.pct)} · ESOP ${pct(tranched.t2.esopPct)}`} />
              <MetricCard label="Promoter %" value={pct(tranched.promoterPct)} highlight />
              <MetricCard label="Price/Share" value={fmt(tranched.pps)} sub={`${tranched.valMultiple.toFixed(1)}x step-up`} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 14, marginBottom: 16 }} className="cd">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><Donut segments={buildGroups(tranched).map(g => ({ value: g.value, color: g.color }))} /></div>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 7 }}>
                {buildGroups(tranched).map((g, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "#cbd5e1" }}><span style={{ width: 7, height: 7, borderRadius: 2, background: g.color, display: "inline-block" }} />{g.label}</span>
                    <span style={{ fontFamily: "var(--mono)", fontWeight: 700, color: "#fff", fontSize: 12 }}>{pct(g.value)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="cd"><CapTable result={tranched} showMid={true} showDollar={true} postMoney={tranched.postMoney} /></div>
          </div>
        )}

        {/* ════════════════════ COMPARE ════════════════════ */}
        {mode === "compare" && (
          <div className="fu" key="c">
            <div style={{ marginBottom: 14, padding: "10px 14px", background: "rgba(0,229,160,0.06)", border: "1px solid rgba(0,229,160,0.15)", borderRadius: 10, color: "#94a3b8", fontSize: 11, fontFamily: "var(--mono)", lineHeight: 1.7 }}>
              Single close: <span style={{ color: GC["Single Round"], fontWeight: 700 }}>{fmt(sRound)} @ {fmt(sPre)} pre</span> (+ 10% ESOP).
              Two tranches: <span style={{ color: GC["Tranche 1"] }}>{fmt(t1Size)} @ {fmt(t1Pre)}</span> then <span style={{ color: GC["Tranche 2"] }}>{fmt(t2Size)} @ {fmt(t2Pre)}</span> (+ 10% ESOP each).
              Adjust in the other tabs.
            </div>

            {/* Side-by-side summary */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 44px 1fr", gap: 0, marginBottom: 18, alignItems: "start" }}>
              {/* Single card */}
              <div className="cd" style={{ borderColor: "rgba(255,107,138,0.2)" }}>
                <div style={{ textAlign: "center", marginBottom: 10 }}>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, fontWeight: 700, color: GC["Single Round"], textTransform: "uppercase", letterSpacing: "0.08em" }}>Single Close</span>
                  <div style={{ color: "#475569", fontSize: 10, marginTop: 2 }}>{fmt(sRound)} @ {fmt(sPre)} pre</div>
                </div>
                <div style={{ display: "flex", justifyContent: "center" }}><Donut segments={buildGroups(single).map(g => ({ value: g.value, color: g.color }))} size={95} /></div>
                <div style={{ marginTop: 8 }}>
                  {buildGroups(single).map((g, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 11 }}>
                      <span style={{ color: "#94a3b8", display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 5, height: 5, borderRadius: 2, background: g.color, display: "inline-block" }} />{g.label}</span>
                      <span style={{ fontFamily: "var(--mono)", fontWeight: 700, color: "#fff" }}>{pct(g.value)}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, padding: "6px 0", borderTop: "1px solid #1e293b" }}>
                  {[["Post-Money", fmt(single.postMoney)], ["Promoter %", pct(single.promoterPct)], ["Price/Share", fmt(single.pps)], ["Step-up", `${single.valMultiple.toFixed(1)}x`]].map(([l, v], i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", fontSize: 10 }}>
                      <span style={{ color: "#64748b", fontFamily: "var(--mono)" }}>{l}</span>
                      <span style={{ color: "#cbd5e1", fontFamily: "var(--mono)", fontWeight: 700 }}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 65 }}>
                <span style={{ color: "#334155", fontFamily: "var(--mono)", fontSize: 12, fontWeight: 700 }}>VS</span>
              </div>

              {/* Tranched card */}
              <div className="cd" style={{ borderColor: "rgba(192,132,252,0.2)" }}>
                <div style={{ textAlign: "center", marginBottom: 10 }}>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, fontWeight: 700, color: GC["Tranche 2"], textTransform: "uppercase", letterSpacing: "0.08em" }}>Two Tranches</span>
                  <div style={{ color: "#475569", fontSize: 10, marginTop: 2 }}>{fmt(t1Size)} + {fmt(t2Size)}</div>
                </div>
                <div style={{ display: "flex", justifyContent: "center" }}><Donut segments={buildGroups(tranched).map(g => ({ value: g.value, color: g.color }))} size={95} /></div>
                <div style={{ marginTop: 8 }}>
                  {buildGroups(tranched).map((g, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 11 }}>
                      <span style={{ color: "#94a3b8", display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 5, height: 5, borderRadius: 2, background: g.color, display: "inline-block" }} />{g.label}</span>
                      <span style={{ fontFamily: "var(--mono)", fontWeight: 700, color: "#fff" }}>{pct(g.value)}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, padding: "6px 0", borderTop: "1px solid #1e293b" }}>
                  {[["Total Raised", fmt(tranched.totalRaised)], ["Promoter %", pct(tranched.promoterPct)], ["Price/Share", fmt(tranched.pps)], ["Step-up", `${tranched.valMultiple.toFixed(1)}x`]].map(([l, v], i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", fontSize: 10 }}>
                      <span style={{ color: "#64748b", fontFamily: "var(--mono)" }}>{l}</span>
                      <span style={{ color: "#cbd5e1", fontFamily: "var(--mono)", fontWeight: 700 }}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Delta cards */}
            {(() => {
              const promD = tranched.promoterPct - single.promoterPct;
              const ppsD = tranched.pps - single.pps;
              const sharesD = tranched.totalPost - single.totalPost;
              const pvS = single.table.filter(r => r.group === "Promoter").reduce((s, r) => s + r.dollarVal, 0);
              const pvT = tranched.table.filter(r => r.group === "Promoter").reduce((s, r) => s + r.dollarVal, 0);
              const valD = pvT - pvS;
              const totalEsopS = (single.newEsop / single.totalPost) * 100;
              const totalEsopT = (tranched.t1.esopShares + tranched.t2.esopShares) / tranched.totalPost * 100;
              return (
                <div className="cd" style={{ marginBottom: 18 }}>
                  <h3 style={{ margin: "0 0 10px", fontSize: 12, fontFamily: "var(--mono)", fontWeight: 700, color: "#fff" }}>Delta: Two Tranches vs. Single Close</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                    {[
                      { label: "Promoter % Delta", val: pp(promD), color: promD > 0 ? "#00e5a0" : "#f87171", note: promD > 0 ? "Tranches preserve more" : "Single preserves more" },
                      { label: "Promoter $ Delta", val: `${valD > 0 ? "+" : ""}${fmt(valD)}`, color: valD > 0 ? "#00e5a0" : "#f87171", note: "paper value difference" },
                      { label: "Price/Share Delta", val: `${ppsD > 0 ? "+" : ""}${fmt(ppsD)}`, color: ppsD > 0 ? "#00e5a0" : "#f87171", note: ppsD > 0 ? "Higher per share" : "Lower per share" },
                      { label: "Total New ESOP", val: `${pct(totalEsopS)} vs ${pct(totalEsopT)}`, color: "#fb923c", note: "single vs tranched" },
                    ].map((d, i) => (
                      <div key={i} style={{ background: "#0b1120", borderRadius: 10, padding: 12, textAlign: "center" }}>
                        <div style={{ color: "#64748b", fontSize: 9, fontFamily: "var(--mono)", textTransform: "uppercase", marginBottom: 4 }}>{d.label}</div>
                        <div style={{ fontSize: 17, fontFamily: "var(--mono)", fontWeight: 700, color: d.color, transition: "all 0.3s" }}>{d.val}</div>
                        <div style={{ fontSize: 9, color: "#475569", marginTop: 3 }}>{d.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Full cap tables */}
            <div className="cd" style={{ marginBottom: 14, borderColor: "rgba(255,107,138,0.15)" }}>
              <CapTable result={single} showMid={false} showDollar={true} postMoney={single.postMoney} label="Single Close Cap Table" accentColor={GC["Single Round"]} />
            </div>
            <div className="cd" style={{ borderColor: "rgba(192,132,252,0.15)" }}>
              <CapTable result={tranched} showMid={true} showDollar={true} postMoney={tranched.postMoney} label="Two-Tranche Cap Table" accentColor={GC["Tranche 2"]} />
            </div>
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 14, color: "#1e293b", fontSize: 9, fontFamily: "var(--mono)" }}>
          {TOTAL_CURRENT.toLocaleString()} shares · ESOP: Armaan 1%, Aryan 1%, Naman 1%, Pre-Seed 3% · 10% new pool at each close · Simple dilution
        </div>
      </div>
    </div>
  );
}
