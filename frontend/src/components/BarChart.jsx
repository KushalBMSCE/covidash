import { Bar } from 'react-chartjs-2';
import { Chart,BarElement,CategoryScale,LinearScale,Tooltip } from 'chart.js';
Chart.register(BarElement,CategoryScale,LinearScale,Tooltip);
export default function BarChart({ data }) {
  return <Bar data={{
    labels:data.map(d=>d.country),
    datasets:[{label:'% Vaccinated',data:data.map(d=>d.vax),
               backgroundColor:'#10B981',borderRadius:4}]
  }} options={{indexAxis:'y',responsive:true,plugins:{legend:{display:false}},
               scales:{x:{max:100}}}}/>;
}