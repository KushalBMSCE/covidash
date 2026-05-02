import { Line } from 'react-chartjs-2';
import { Chart, LineElement, PointElement, LinearScale,
         CategoryScale, Tooltip, Legend, Filler } from 'chart.js';
Chart.register(LineElement, PointElement, LinearScale,
               CategoryScale, Tooltip, Legend, Filler);

export default function LineChart({ data, chartDataOverride }) {
  const chartData = chartDataOverride || {
    labels: data.map(d => d.date),
    datasets: [
      { label: 'New Cases', data: data.map(d => d.new_cases),
        borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)',
        fill: true, tension: 0.3, pointRadius: 0 },
      { label: 'New Deaths', data: data.map(d => d.new_deaths),
        borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.08)',
        fill: true, tension: 0.3, pointRadius: 0 },
    ]
  };
  return <Line data={chartData} options={{
    responsive: true,
    plugins: { legend: { position: 'top', labels: { boxWidth: 12, font: { size: 12 } } } },
    scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 11 } } },
              y: { ticks: { font: { size: 11 } } } }
  }} />;
}