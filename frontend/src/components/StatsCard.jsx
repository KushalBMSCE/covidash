export default function StatsCard({ title, value, color, accent = '#3b82f6' }) {
  return (
    <div style={{ background: color, borderRadius: 12, padding: '20px 24px',
                  minWidth: 200, flex: 1, borderTop: `3px solid ${accent}` }}>
      <p style={{ margin: 0, fontSize: 12, color: '#64748b', fontWeight: 500,
                  textTransform: 'uppercase', letterSpacing: '.4px' }}>{title}</p>
      <p style={{ margin: '10px 0 0', fontSize: 30, fontWeight: 700, color: '#0f172a' }}>
        {typeof value === 'string' ? value : Number(value || 0).toLocaleString()}
      </p>
    </div>
  );
}