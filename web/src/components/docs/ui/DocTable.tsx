import { ReactNode } from 'react';

interface Column {
  key: string;
  label: string;
}

interface DocTableProps<T> {
  columns: Column[];
  data: T[];
  renderRow: (row: T) => ReactNode;
}

export function DocTable<T>({ columns, data, renderRow }: DocTableProps<T>) {
  return (
    <div className="overflow-hidden rounded-xl border border-surface-border shadow-sm my-4">
      <table className="w-full text-left text-sm">
        <thead className="bg-background-app text-text-main">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-4 py-3 font-semibold border-b border-surface-border">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border bg-surface">
          {data.map((row, i) => (
            <tr key={i} className="hover:bg-background-app/50 transition-colors">
              {renderRow(row)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
