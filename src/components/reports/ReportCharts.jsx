import Card from '../ui/Card.jsx';
import SimplePieChart from '../dashboard/charts/SimplePieChart.jsx';
import SimpleBarChart from '../dashboard/charts/SimpleBarChart.jsx';
import { useChartColors } from '../dashboard/charts/chartColors.js';
import { formatCurrency } from '../../utils/format.js';

const compactMoney = (v) => {
  const n = Number(v) || 0;
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000) return `${(n / 100_000).toFixed(1)}L`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
};

function ChartCard({ title, description, children }) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        {description && <Card.Description>{description}</Card.Description>}
      </Card.Header>
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}

/** Horizontal bars — readable with long names (branches). */
function HorizontalBars({ data = [], formatValue = (v) => String(v) }) {
  const { series: colors } = useChartColors();
  const max = Math.max(...data.map((d) => d.value), 1);
  if (!data.length) {
    return <p className="py-stellar-6 text-center text-xs text-stellar-text-muted">No data</p>;
  }
  return (
    <ul className="space-y-stellar-3">
      {data.map((d, i) => (
        <li key={d.date || d.label}>
          <div className="flex items-baseline justify-between gap-stellar-2 text-xs">
            <span className="truncate font-medium text-stellar-text">{d.label}</span>
            <span className="shrink-0 tabular-nums text-stellar-text-muted">{formatValue(d.value)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-stellar-surface-muted">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0)}%`,
                backgroundColor: colors[i % colors.length],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const trendTitle = (granularity, noun) =>
  granularity === 'day' ? `${noun} per day` : `${noun} per month`;

function ChartsSkeleton() {
  return (
    <div className="grid gap-stellar-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-56 animate-pulse rounded-stellar-xl bg-stellar-surface-muted" />
      ))}
    </div>
  );
}

/** Charts for the rental job report (between the summary cards and the list). */
export function RentalJobReportCharts({ charts, loading }) {
  if (loading && !charts) return <ChartsSkeleton />;
  if (!charts) return null;

  return (
    <div className="space-y-stellar-4">
      <div className="grid gap-stellar-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="Jobs by status">
          <SimplePieChart data={charts.jobsByStatus} />
        </ChartCard>
        <ChartCard title="Direct vs prebook">
          <SimplePieChart data={charts.jobsByType} />
        </ChartCard>
        <ChartCard title="Collected vs outstanding" description="Job value split by payment status.">
          <SimplePieChart data={charts.collection} formatValue={formatCurrency} />
        </ChartCard>
      </div>
      <div className={`grid gap-stellar-4 ${charts.jobsByBranch?.length ? 'lg:grid-cols-3' : ''}`}>
        <div className={charts.jobsByBranch?.length ? 'lg:col-span-2' : ''}>
          <ChartCard title={trendTitle(charts.trendGranularity, 'Jobs created')}>
            <SimpleBarChart data={charts.jobsTrend} valueLabel="Jobs" />
          </ChartCard>
        </div>
        {charts.jobsByBranch?.length > 0 && (
          <ChartCard title="Jobs by branch">
            <HorizontalBars data={charts.jobsByBranch} />
          </ChartCard>
        )}
      </div>
    </div>
  );
}

/** Charts for the sales report (between the summary cards and the list). */
export function SalesReportCharts({ charts, loading }) {
  if (loading && !charts) return <ChartsSkeleton />;
  if (!charts) return null;

  return (
    <div className="space-y-stellar-4">
      <div className="grid gap-stellar-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="Bills by status">
          <SimplePieChart data={charts.invoicesByStatus} />
        </ChartCard>
        <ChartCard title="Received vs balance due">
          <SimplePieChart data={charts.receivedVsDue} formatValue={formatCurrency} />
        </ChartCard>
        <ChartCard title="Collections by method" description="Recorded payments plus advances.">
          <SimplePieChart data={charts.paymentMethods} formatValue={formatCurrency} />
        </ChartCard>
      </div>
      <div className={`grid gap-stellar-4 ${charts.salesByBranch?.length ? 'lg:grid-cols-3' : ''}`}>
        <div className={charts.salesByBranch?.length ? 'lg:col-span-2' : ''}>
          <ChartCard title={trendTitle(charts.trendGranularity, 'Sales')}>
            <SimpleBarChart
              data={charts.salesTrend}
              valueLabel="Sales (₹)"
              formatValue={compactMoney}
            />
          </ChartCard>
        </div>
        {charts.salesByBranch?.length > 0 && (
          <ChartCard title="Sales by branch">
            <HorizontalBars data={charts.salesByBranch} formatValue={formatCurrency} />
          </ChartCard>
        )}
      </div>
    </div>
  );
}
