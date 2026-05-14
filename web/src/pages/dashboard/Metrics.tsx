import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ArrowUpRight, ArrowDownRight, Server } from 'lucide-react';

export default function Metrics() {
  return (
    <DashboardLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-text-main">Metrics Explorer</h2>
          <p className="text-text-dim">Real-time performance and telemetry data</p>
        </div>
        <select className="rounded-xl border border-surface-border bg-surface px-4 py-2 text-text-main outline-none focus:border-primary">
          <option>Last 24 Hours</option>
          <option>Last 7 Days</option>
          <option>Last 30 Days</option>
        </select>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {[
          { label: 'Avg Latency', value: '0.8ms', trend: '-0.1ms', positive: true },
          { label: 'Cache Hit Rate', value: '94.2%', trend: '+2.4%', positive: true },
          { label: 'Network I/O', value: '45 GB', trend: '+12 GB', positive: false },
        ].map((metric, i) => (
          <div key={i} className="card-soft p-6">
            <p className="mb-2 text-sm font-medium text-text-dim">{metric.label}</p>
            <div className="flex items-end gap-3">
              <h3 className="text-3xl font-bold text-text-main">{metric.value}</h3>
              <span
                className={`mb-1 flex items-center text-sm font-bold ${metric.positive ? 'text-green-500' : 'text-red-500'}`}
              >
                {metric.positive ? (
                  <ArrowDownRight className="mr-1 h-4 w-4" />
                ) : (
                  <ArrowUpRight className="mr-1 h-4 w-4" />
                )}
                {metric.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="card-soft flex h-96 flex-col items-center justify-center p-8 text-center">
        <Server className="mb-4 h-16 w-16 text-surface-border" />
        <h3 className="mb-2 text-xl font-bold text-text-main">Prometheus Integration</h3>
        <p className="max-w-md text-text-dim">
          To view detailed time-series graphs, please connect your Grafana dashboard to our
          Prometheus exporter endpoint using your API Key.
        </p>
      </div>
    </DashboardLayout>
  );
}
