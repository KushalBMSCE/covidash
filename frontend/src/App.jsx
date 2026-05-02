import { useEffect, useState, useRef, useCallback } from 'react';
import { getSummary, getCountries, getTrend, getVaccinations } from './api';
import StatsCard from './components/StatsCard';
import LineChart from './components/LineChart';
import BarChart from './components/BarChart';

// ─── Nav config ───────────────────────────────────────────────────────────────
const NAV = [
  { id: 'overview',    label: 'Overview',          icon: '◉' },
  { id: 'country',     label: 'Country Analysis',  icon: '◎' },
  { id: 'vaccination', label: 'Vaccinations',       icon: '◈' },
  { id: 'compare',     label: 'Compare',            icon: '⊞' },
];

const REGIONS = {
  Asia:     ['India','China','Japan','South Korea','Indonesia','Pakistan','Bangladesh','Vietnam','Thailand','Philippines'],
  Europe:   ['France','Germany','Italy','Spain','United Kingdom','Poland','Netherlands','Portugal','Sweden','Belgium'],
  Americas: ['United States','Brazil','Canada','Mexico','Argentina','Colombia','Chile','Peru'],
  Africa:   ['South Africa','Egypt','Nigeria','Morocco','Kenya','Ethiopia'],
  Oceania:  ['Australia','New Zealand'],
};

// ─── localStorage helpers ─────────────────────────────────────────────────────
const ls = {
  get: (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ─── CSV export helper ────────────────────────────────────────────────────────
export function exportCSV(rows, filename = 'covidash_export.csv') {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]).join(',');
  const body    = rows.map(r => Object.values(r).join(',')).join('\n');
  const blob    = new Blob([headers + '\n' + body], { type: 'text/csv' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const selStyle = {
  padding: '6px 10px', borderRadius: 8, border: '1px solid #e2e8f0',
  fontSize: 13, background: 'var(--input-bg)', color: 'var(--text)',
};

export default function App() {
  // ── Core data state ──────────────────────────────────────────────────────
  const [page, setPage]           = useState('overview');
  const [summary, setSummary]     = useState({});
  const [countries, setCountries] = useState([]);
  const [trend, setTrend]         = useState([]);
  const [trend2, setTrend2]       = useState([]);
  const [vaxData, setVaxData]     = useState([]);
  const [country, setCountry]     = useState('India');
  const [country2, setCountry2]   = useState('United States');
  const [region, setRegion]       = useState('All');
  const [loading, setLoading]     = useState(true);

  // ── Feature 6: Dark / Light mode ────────────────────────────────────────
  const [theme, setTheme] = useState(() => ls.get('covidash_theme', 'light'));

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    ls.set('covidash_theme', theme);
  }, [theme]);

  // ── Feature 2: Pinned countries ──────────────────────────────────────────
  const [pins, setPins] = useState(() => ls.get('covidash_pins', ['India', 'United States']));

  useEffect(() => { ls.set('covidash_pins', pins); }, [pins]);

  const addPin = (c) => { if (c && !pins.includes(c)) setPins(p => [...p, c]); };
  const removePin = (c) => setPins(p => p.filter(x => x !== c));

  // ── Feature 1: Global search ─────────────────────────────────────────────
  const [searchQ, setSearchQ]           = useState('');
  const [searchOpen, setSearchOpen]     = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!searchQ.trim()) { setSearchResults([]); return; }
    const q = searchQ.toLowerCase();
    setSearchResults(countries.filter(c => c.toLowerCase().includes(q)).slice(0, 8));
  }, [searchQ, countries]);

  useEffect(() => {
    const handler = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const jumpToCountry = (c) => {
    setCountry(c); setPage('country');
    setSearchQ(''); setSearchOpen(false);
  };

  // ── Feature 4: Alert threshold ───────────────────────────────────────────
  const [threshold, setThreshold] = useState(() => ls.get('covidash_threshold', 20000));

  useEffect(() => { ls.set('covidash_threshold', threshold); }, [threshold]);

  // ── Feature 3: Date range zoom ───────────────────────────────────────────
  const [dateRange, setDateRange] = useState([null, null]);

  const trendInRange = useCallback((data) => {
    const [s, e] = dateRange;
    if (!s && !e) return data;
    return data.filter(d => (!s || d.date >= s) && (!e || d.date <= e));
  }, [dateRange]);

  // ── Data loading ─────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      getSummary().then(r => setSummary(r.data)),
      getCountries().then(r => setCountries(r.data)),
      getVaccinations().then(r => setVaxData(r.data)),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => { getTrend(country).then(r => setTrend(r.data)); },  [country]);
  useEffect(() => { getTrend(country2).then(r => setTrend2(r.data)); }, [country2]);

  // ── Derived ──────────────────────────────────────────────────────────────
  const filteredCountries = region === 'All'
    ? countries
    : (REGIONS[region] || []).filter(c => countries.includes(c));

  // ── Styles that depend on theme ──────────────────────────────────────────
  const s = {
    fontFamily: 'Inter, Arial, sans-serif',
    display: 'flex', minHeight: '100vh',
    background: 'var(--bg)', color: 'var(--text)',
  };

  if (loading) return (
    <div style={{ ...s, alignItems: 'center', justifyContent: 'center', fontSize: 18, color: '#64748b' }}>
      Loading CoviDash…
    </div>
  );

  return (
    <div style={s}>
      {/* ══ Sidebar ══════════════════════════════════════════════════════════ */}
      <div style={{
        width: 230, background: 'var(--sidebar-bg)', display: 'flex',
        flexDirection: 'column', position: 'sticky', top: 0, height: '100vh',
      }}>
        {/* Logo */}
        <div style={{ padding: '24px 20px 16px', borderBottom: '1px solid var(--sidebar-border)' }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>CoviDash</div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>COVID-19 Analytics</div>
        </div>

        {/* ── Feature 1: Search ─────────────────────────────── */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--sidebar-border)', position: 'relative' }} ref={searchRef}>
          <input
            type="text"
            placeholder="🔍  Search country…"
            value={searchQ}
            onChange={e => { setSearchQ(e.target.value); setSearchOpen(true); }}
            onFocus={() => setSearchOpen(true)}
            style={{
              width: '100%', padding: '7px 10px', borderRadius: 8,
              border: '1px solid #334155', background: '#1e293b',
              color: '#e2e8f0', fontSize: 12, outline: 'none',
            }}
          />
          {searchOpen && searchResults.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 16, right: 16, zIndex: 999,
              background: '#1e293b', border: '1px solid #334155',
              borderRadius: 8, overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,.4)',
            }}>
              {searchResults.map(c => (
                <div key={c} onClick={() => jumpToCountry(c)}
                  style={{
                    padding: '8px 12px', fontSize: 13, color: '#cbd5e1',
                    cursor: 'pointer', transition: 'background .1s',
                  }}
                  onMouseEnter={e => e.target.style.background = '#0f172a'}
                  onMouseLeave={e => e.target.style.background = 'transparent'}
                >
                  {c}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Feature 2: Pinned countries ───────────────────── */}
        {pins.length > 0 && (
          <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--sidebar-border)' }}>
            <div style={{ fontSize: 10, color: '#475569', letterSpacing: '.8px', fontWeight: 600, marginBottom: 6 }}>PINNED</div>
            {pins.map(c => (
              <div key={c} style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
                <div
                  onClick={() => jumpToCountry(c)}
                  style={{
                    flex: 1, fontSize: 12, color: '#94a3b8', cursor: 'pointer',
                    padding: '4px 8px', borderRadius: 6,
                    transition: 'background .1s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = '#1e293b'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  📌 {c}
                </div>
                <span
                  onClick={() => removePin(c)}
                  style={{ fontSize: 16, color: '#475569', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}
                  title="Unpin"
                >×</span>
              </div>
            ))}
          </div>
        )}

        {/* Nav */}
        <nav style={{ padding: '10px 0', flex: 1 }}>
          <div style={{ padding: '0 20px 8px', fontSize: 10, color: '#475569', letterSpacing: '.8px', fontWeight: 600 }}>MENU</div>
          {NAV.map(n => (
            <div key={n.id} onClick={() => setPage(n.id)}
              style={{
                padding: '11px 20px', cursor: 'pointer', fontSize: 13,
                display: 'flex', alignItems: 'center', gap: 10,
                borderLeft: `3px solid ${page === n.id ? '#38bdf8' : 'transparent'}`,
                background: page === n.id ? '#1e293b' : 'transparent',
                color: page === n.id ? '#38bdf8' : '#94a3b8',
                transition: 'all .15s',
              }}>
              <span style={{ fontSize: 14 }}>{n.icon}</span>
              {n.label}
            </div>
          ))}
        </nav>

        {/* Footer: theme toggle + pin button */}
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--sidebar-border)' }}>
          {/* ── Feature 6: Dark/Light Toggle ──────────────────── */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
            {['light', 'dark', 'system'].map(t => (
              <button key={t} onClick={() => setTheme(t)}
                style={{
                  flex: 1, padding: '5px 0', fontSize: 11, borderRadius: 6, cursor: 'pointer',
                  border: '1px solid',
                  borderColor: theme === t ? '#38bdf8' : '#334155',
                  background: theme === t ? '#0c1a2e' : 'transparent',
                  color: theme === t ? '#38bdf8' : '#64748b',
                  textTransform: 'capitalize',
                }}>
                {t === 'light' ? '☀' : t === 'dark' ? '☽' : '⊙'} {t}
              </button>
            ))}
          </div>

          {/* Pin current country */}
          <button onClick={() => addPin(country)}
            style={{
              width: '100%', padding: '6px 0', fontSize: 11, borderRadius: 6, cursor: 'pointer',
              border: '1px solid #334155', background: 'transparent', color: '#64748b',
            }}>
            📌 Pin "{country}"
          </button>

          <div style={{ marginTop: 10, fontSize: 11, color: '#334155', lineHeight: 1.8 }}>
            <div>Data: Our World in Data</div>
            <div>Updated: 2024</div>
          </div>
        </div>
      </div>

      {/* ══ Main ════════════════════════════════════════════════════════════ */}
      <div style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* ══ OVERVIEW ══════════════════════════════════════════════════════ */}
        {page === 'overview' && (
          <>
            <Header title="Global Overview" sub="Worldwide COVID-19 statistics" />
            <div style={{ display: 'flex', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
              <StatsCard title="Total Cases Worldwide"  value={summary.total_cases}        color="var(--card-blue)"  accent="#3b82f6" />
              <StatsCard title="Total Deaths Worldwide" value={summary.total_deaths}       color="var(--card-red)"   accent="#ef4444" />
              <StatsCard title="Total Vaccinations"     value={summary.total_vaccinations} color="var(--card-green)" accent="#10b981" />
            </div>

            {/* ── Feature 4: Alert Threshold control ─────────── */}
            <AlertBanner data={trend} threshold={threshold} country={country} />

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 20 }}>
              <Card title="Daily New Cases & Deaths" extra={
                <select value={country} onChange={e => setCountry(e.target.value)} style={selStyle}>
                  {countries.map(c => <option key={c}>{c}</option>)}
                </select>
              }>
                <LineChart data={trendInRange(trend)} />
              </Card>
              <Card title="Top countries by vaccination">
                <TopBar data={vaxData.slice(0, 6)} />
              </Card>
            </div>
            <Card title="Summary table — top countries"
              extra={
                <ExportBtn onClick={() => exportCSV([
                  { country:'USA', total_cases:'103436829', total_deaths:'1127152', cfr:'1.08%' },
                  { country:'India', total_cases:'44690108', total_deaths:'530779', cfr:'1.18%' },
                ], 'summary.csv')} />
              }
            >
              <SummaryTable threshold={threshold} />
            </Card>
          </>
        )}

        {/* ══ COUNTRY ANALYSIS ══════════════════════════════════════════════ */}
        {page === 'country' && (
          <>
            <Header title="Country Analysis" sub="Deep dive into per-country data" />
            <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
              {['All', ...Object.keys(REGIONS)].map(r => (
                <button key={r} onClick={() => setRegion(r)}
                  style={{
                    padding: '6px 16px', borderRadius: 20, border: '1px solid #e2e8f0',
                    cursor: 'pointer', fontSize: 12, fontWeight: 500,
                    background: region === r ? '#0ea5e9' : 'var(--input-bg)',
                    color: region === r ? '#fff' : 'var(--text-muted)',
                  }}>
                  {r}
                </button>
              ))}
              <select value={country} onChange={e => setCountry(e.target.value)}
                style={{ ...selStyle, marginLeft: 'auto' }}>
                {filteredCountries.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>

            {/* ── Feature 4: Threshold config ────────────────── */}
            <ThresholdControl threshold={threshold} onChange={setThreshold} />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 20 }}>
              <MiniStat label="Latest new cases"  value={trend.length ? Number(trend[trend.length-1]?.new_cases  || 0).toLocaleString() : '—'} color="#3b82f6" alert={trend.length && trend[trend.length-1]?.new_cases > threshold} />
              <MiniStat label="Latest new deaths" value={trend.length ? Number(trend[trend.length-1]?.new_deaths || 0).toLocaleString() : '—'} color="#ef4444" />
              <MiniStat label="Data points"       value={trend.length.toLocaleString()} color="#8b5cf6" />
            </div>

            {/* ── Feature 3: Date Range Zoom ─────────────────── */}
            <DateRangeZoom trend={trend} onChange={setDateRange} />

            <Card title={`Daily trend — ${country}`}
              extra={
                <ExportBtn onClick={() => exportCSV(
                  trendInRange(trend).map(d => ({ date: d.date, new_cases: d.new_cases, new_deaths: d.new_deaths })),
                  `${country.replace(/ /g,'_')}_trend.csv`
                )} />
              }
              style={{ marginBottom: 20 }}
            >
              <LineChart data={trendInRange(trend)} />
            </Card>

            <Card title="Monthly breakdown (new cases)" style={{ marginBottom: 20 }}>
              <MonthlyBar data={trendInRange(trend)} />
            </Card>
          </>
        )}

        {/* ══ VACCINATION ═══════════════════════════════════════════════════ */}
        {page === 'vaccination' && (
          <>
            <Header title="Vaccination Progress" sub="Global vaccination rollout and coverage" />
            <div style={{ display: 'flex', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
              <StatsCard title="Countries tracked"    value={vaxData.length} color="var(--card-purple)" accent="#8b5cf6" />
              <StatsCard title="Highest coverage"
                value={vaxData[0] ? `${vaxData[0].vax.toFixed(1)}%` : '—'} color="var(--card-green)" accent="#10b981" />
              <StatsCard title="Avg coverage (top 20)"
                value={vaxData.length ? `${(vaxData.reduce((a,b) => a + b.vax, 0) / vaxData.length).toFixed(1)}%` : '—'}
                color="var(--card-blue)" accent="#3b82f6" />
            </div>
            <Card title="Vaccination coverage — top 20 countries (% population)"
              extra={<ExportBtn onClick={() => exportCSV(vaxData, 'vaccination.csv')} />}
            >
              <BarChart data={vaxData} />
            </Card>
            <div style={{ marginTop: 20 }}>
              <Card title="Full rankings table"
                extra={<ExportBtn onClick={() => exportCSV(vaxData, 'vax_rankings.csv')} />}
              >
                <VaxTable data={vaxData} />
              </Card>
            </div>
          </>
        )}

        {/* ══ COMPARE ═══════════════════════════════════════════════════════ */}
        {page === 'compare' && (
          <>
            <Header title="Compare Countries" sub="Side-by-side analysis of two countries" />
            <div style={{ display: 'flex', gap: 16, marginBottom: 24, alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Country A</label>
                <select value={country}  onChange={e => setCountry(e.target.value)}  style={{ ...selStyle, width: '100%' }}>
                  {countries.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div style={{ fontSize: 18, color: 'var(--text-muted)', marginTop: 18 }}>vs</div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Country B</label>
                <select value={country2} onChange={e => setCountry2(e.target.value)} style={{ ...selStyle, width: '100%' }}>
                  {countries.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <Card title={`${country} vs ${country2} — daily new cases`}
              extra={<ExportBtn onClick={() => exportCSV(
                trendInRange(trend).map((d,i) => ({
                  date: d.date,
                  [`${country}_cases`]: d.new_cases,
                  [`${country2}_cases`]: trendInRange(trend2)[i]?.new_cases ?? '',
                })),
                'compare.csv'
              )} />}
              style={{ marginBottom: 20 }}
            >
              <CompareChart d1={trendInRange(trend)} d2={trendInRange(trend2)} l1={country} l2={country2} />
            </Card>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <Card title={country}>
                <CompareStats data={trendInRange(trend)} color="#8b5cf6" threshold={threshold} />
              </Card>
              <Card title={country2}>
                <CompareStats data={trendInRange(trend2)} color="#3b82f6" threshold={threshold} />
              </Card>
            </div>
          </>
        )}

      </div>
    </div>
  );
}

// ─── UI Components ────────────────────────────────────────────────────────────

function Header({ title, sub }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{title}</h1>
      <p  style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{sub}</p>
    </div>
  );
}

function Card({ title, children, extra, style = {} }) {
  return (
    <div style={{ background: 'var(--card-bg)', borderRadius: 12, padding: '20px 22px', border: '1px solid var(--border)', ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>{title}</h3>
        {extra}
      </div>
      {children}
    </div>
  );
}

function MiniStat({ label, value, color, alert }) {
  return (
    <div style={{
      background: 'var(--card-bg)', borderRadius: 12, padding: '16px 20px',
      border: `1px solid var(--border)`, borderTop: `3px solid ${alert ? '#ef4444' : color}`,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.5px' }}>{label}</div>
        {alert && <span style={{ fontSize: 10, background: '#fee2e2', color: '#dc2626', padding: '1px 6px', borderRadius: 8, fontWeight: 600 }}>ALERT</span>}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>{value}</div>
    </div>
  );
}

// ── Feature 4a: Alert Banner ──────────────────────────────────────────────────
function AlertBanner({ data, threshold, country }) {
  const latest = data[data.length - 1]?.new_cases ?? 0;
  if (!latest || latest <= threshold) return null;
  return (
    <div style={{
      background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10,
      padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <span style={{ fontSize: 16 }}>🚨</span>
      <div>
        <strong style={{ fontSize: 13, color: '#dc2626' }}>{country}</strong>
        <span style={{ fontSize: 13, color: '#7f1d1d' }}>
          {' '}latest daily cases ({Number(latest).toLocaleString()}) exceeds your alert threshold ({Number(threshold).toLocaleString()}).
        </span>
      </div>
    </div>
  );
}

// ── Feature 4b: Threshold Control ────────────────────────────────────────────
function ThresholdControl({ threshold, onChange }) {
  return (
    <div style={{
      background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 10,
      padding: '12px 16px', marginBottom: 20, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap',
    }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>🔔 Alert threshold</span>
      <input
        type="range" min={1000} max={200000} step={1000} value={threshold}
        onChange={e => onChange(Number(e.target.value))}
        style={{ flex: 1, minWidth: 120 }}
      />
      <input
        type="number" min={1000} max={200000} step={1000} value={threshold}
        onChange={e => onChange(Number(e.target.value))}
        style={{ width: 90, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13, background: 'var(--input-bg)', color: 'var(--text)' }}
      />
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>cases/day</span>
    </div>
  );
}

// ── Feature 3: Date Range Zoom ────────────────────────────────────────────────
function DateRangeZoom({ trend, onChange }) {
  const dates = trend.map(d => d.date).filter(Boolean).sort();
  const [start, setStart] = useState('');
  const [end, setEnd]     = useState('');

  const minDate = dates[0] ?? '';
  const maxDate = dates[dates.length - 1] ?? '';

  const apply = (s, e) => {
    setStart(s); setEnd(e);
    onChange([s || null, e || null]);
  };

  const PRESETS = [
    { label: '3 mo', months: 3 },
    { label: '6 mo', months: 6 },
    { label: '1 yr', months: 12 },
    { label: 'All', months: null },
  ];

  const applyPreset = (months) => {
    if (!months || !maxDate) { apply('', ''); return; }
    const d = new Date(maxDate);
    d.setMonth(d.getMonth() - months);
    apply(d.toISOString().slice(0, 10), maxDate);
  };

  return (
    <div style={{
      background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 10,
      padding: '12px 16px', marginBottom: 20,
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>📅 Date range</span>
        <input type="date" value={start} min={minDate} max={end || maxDate}
          onChange={e => apply(e.target.value, end)}
          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 12, background: 'var(--input-bg)', color: 'var(--text)' }} />
        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>→</span>
        <input type="date" value={end} min={start || minDate} max={maxDate}
          onChange={e => apply(start, e.target.value)}
          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 12, background: 'var(--input-bg)', color: 'var(--text)' }} />
        <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
          {PRESETS.map(p => (
            <button key={p.label} onClick={() => applyPreset(p.months)}
              style={{
                padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer',
                border: '1px solid var(--border)', background: 'var(--input-bg)', color: 'var(--text-muted)',
              }}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Feature 5: Export Button ──────────────────────────────────────────────────
function ExportBtn({ onClick }) {
  const [done, setDone] = useState(false);
  const handle = () => { onClick(); setDone(true); setTimeout(() => setDone(false), 2000); };
  return (
    <button onClick={handle}
      style={{
        padding: '5px 12px', borderRadius: 8, border: '1px solid #e2e8f0',
        background: done ? '#dcfce7' : 'var(--input-bg)', color: done ? '#15803d' : 'var(--text-muted)',
        fontSize: 12, cursor: 'pointer', fontWeight: 500, transition: 'all .2s',
      }}>
      {done ? '✓ Downloaded' : '⬇ Export CSV'}
    </button>
  );
}

// ── Existing components (unchanged signatures, dark-mode-safe colors) ─────────

function TopBar({ data }) {
  if (!data.length) return <p style={{ color: '#94a3b8', fontSize: 13 }}>No data</p>;
  const max = data[0].vax;
  const colors = ['#10b981','#3b82f6','#8b5cf6','#f59e0b','#ef4444','#06b6d4'];
  return (
    <div>
      {data.map((d, i) => (
        <div key={d.country} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginBottom: 3 }}>
            <span>{d.country}</span><span>{d.vax.toFixed(1)}%</span>
          </div>
          <div style={{ height: 7, background: 'var(--border)', borderRadius: 4 }}>
            <div style={{ height: '100%', width: `${(d.vax / max) * 100}%`, background: colors[i % colors.length], borderRadius: 4 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function SummaryTable({ threshold }) {
  const rows = [
    ['USA',     '103,436,829', '1,127,152', '1.08%', 1127152],
    ['India',    '44,690,108',   '530,779', '1.18%',  530779],
    ['France',   '38,997,490',   '167,432', '0.42%',  167432],
    ['Germany',  '35,734,615',   '174,979', '0.48%',  174979],
    ['Brazil',   '37,076,053',   '702,116', '1.89%',  702116],
  ];
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
      <thead>
        <tr style={{ borderBottom: '1px solid var(--border)' }}>
          {['Country','Total Cases','Total Deaths','Fatality Rate','Status'].map(h => (
            <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: '#94a3b8', fontWeight: 500, fontSize: 12 }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([c, cases, deaths, cfr, deathNum]) => {
          const high = parseFloat(cfr) > 1.5;
          return (
            <tr key={c} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '10px 12px', fontWeight: 600, color: 'var(--text)' }}>{c}</td>
              <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>{cases}</td>
              <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>{deaths}</td>
              <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>{cfr}</td>
              <td style={{ padding: '10px 12px' }}>
                <span style={{
                  background: high ? '#fee2e2' : '#dcfce7',
                  color: high ? '#dc2626' : '#16a34a',
                  padding: '2px 10px', borderRadius: 10, fontSize: 11, fontWeight: 600,
                }}>
                  {high ? 'High CFR' : 'Stable'}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MonthlyBar({ data }) {
  const monthly = {};
  data.forEach(d => {
    const m = d.date?.slice(0, 7);
    if (m) monthly[m] = (monthly[m] || 0) + (d.new_cases || 0);
  });
  const entries = Object.entries(monthly).slice(-18);
  const max = Math.max(...entries.map(e => e[1]), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 100, paddingTop: 8 }}>
      {entries.map(([m, v]) => (
        <div key={m} title={`${m}: ${Number(v).toLocaleString()}`}
          style={{
            flex: 1, background: '#3b82f6', opacity: 0.7 + (v / max) * 0.3,
            height: `${Math.max(4, (v / max) * 100)}%`, borderRadius: '3px 3px 0 0',
            cursor: 'pointer', transition: 'opacity .2s',
          }} />
      ))}
    </div>
  );
}

function VaxTable({ data }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
      <thead>
        <tr style={{ borderBottom: '1px solid var(--border)' }}>
          {['#','Country','Coverage %','Bar'].map(h => (
            <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: '#94a3b8', fontWeight: 500, fontSize: 12 }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((d, i) => (
          <tr key={d.country} style={{ borderBottom: '1px solid var(--border)' }}>
            <td style={{ padding: '8px 12px', color: '#94a3b8', fontSize: 12 }}>{i + 1}</td>
            <td style={{ padding: '8px 12px', fontWeight: 500, color: 'var(--text)' }}>{d.country}</td>
            <td style={{ padding: '8px 12px', color: 'var(--text-muted)' }}>{d.vax.toFixed(1)}%</td>
            <td style={{ padding: '8px 12px', width: 160 }}>
              <div style={{ height: 7, background: 'var(--border)', borderRadius: 4 }}>
                <div style={{ height: '100%', width: `${d.vax}%`, background: '#10b981', borderRadius: 4 }} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CompareStats({ data, color, threshold }) {
  const last = data[data.length - 1] || {};
  const peak = Math.max(...data.map(d => d.new_cases || 0));
  const overThreshold = (last.new_cases || 0) > threshold;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {[
        ['Latest new cases', Number(last.new_cases || 0).toLocaleString(), overThreshold],
        ['Latest new deaths', Number(last.new_deaths || 0).toLocaleString(), false],
        ['Peak daily cases', Number(peak).toLocaleString(), false],
        ['Data points', data.length, false],
      ].map(([l, v, alert]) => (
        <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{l}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {alert && <span style={{ fontSize: 10, background: '#fee2e2', color: '#dc2626', padding: '1px 6px', borderRadius: 8, fontWeight: 600 }}>ALERT</span>}
            <span style={{ fontSize: 13, fontWeight: 700, color }}>{v}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CompareChart({ d1, d2, l1, l2 }) {
  const merged = {};
  d1.forEach(d => { merged[d.date] = { ...merged[d.date], c1: d.new_cases }; });
  d2.forEach(d => { merged[d.date] = { ...merged[d.date], c2: d.new_cases }; });
  const dates   = Object.keys(merged).sort();
  const step    = Math.max(1, Math.floor(dates.length / 60));
  const sampled = dates.filter((_, i) => i % step === 0);
  const chartData = {
    labels: sampled,
    datasets: [
      { label: l1, data: sampled.map(d => merged[d].c1 || 0), borderColor: '#8b5cf6', backgroundColor: 'rgba(139,92,246,0.08)', fill: true, tension: 0.3, pointRadius: 0 },
      { label: l2, data: sampled.map(d => merged[d].c2 || 0), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.08)', fill: true, tension: 0.3, pointRadius: 0 },
    ],
  };
  return <LineChart data={[]} chartDataOverride={chartData} />;
}