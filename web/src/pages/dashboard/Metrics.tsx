import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ArrowUpRight, ArrowDownRight, Server } from 'lucide-react';

export default function Metrics() {
  return (
    <DashboardLayout>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-text-main">Metrics Explorer</h2>
          <p className="text-text-dim">Real-time performance and telemetry data</p>
        </div>
        <select className="bg-surface border border-surface-border text-text-main rounded-xl px-4 py-2 outline-none focus:border-primary">
          <option>Last 24 Hours</option>
          <option>Last 7 Days</option>
          <option>Last 30 Days</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {[
          { label: 'Avg Latency', value: '0.8ms', trend: '-0.1ms', positive: true },
          { label: 'Cache Hit Rate', value: '94.2%', trend: '+2.4%', positive: true },
          { label: 'Network I/O', value: '45 GB', trend: '+12 GB', positive: false },
        ].map((metric, i) => (
          <div key={i} className="card-soft p-6">
            <p className="text-text-dim text-sm mb-2 font-medium">{metric.label}</p>
            <div className="flex items-end gap-3">
              <h3 className="text-3xl font-bold text-text-main">{metric.value}</h3>
              <span className={`flex items-center text-sm font-bold mb-1 ${metric.positive ? 'text-green-500' : 'text-red-500'}`}>
                {metric.positive ? <ArrowDownRight className="w-4 h-4 mr-1" /> : <ArrowUpRight className="w-4 h-4 mr-1" />}
                {metric.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="card-soft p-8 h-96 flex flex-col items-center justify-center text-center">
        <Server className="w-16 h-16 text-surface-border mb-4" />
        <h3 className="text-xl font-bold text-text-main mb-2">Prometheus Integration</h3>
        <p className="text-text-dim max-w-md">
          To view detailed time-series graphs, please connect your Grafana dashboard to our Prometheus exporter endpoint using your API Key.
        </p>
      </div>
    </DashboardLayout>
  );
}
