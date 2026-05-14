import type { ReactNode } from 'react';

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
    <div className="my-4 overflow-hidden rounded-xl border border-surface-border shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-background-app text-text-main">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="border-b border-surface-border px-4 py-3 font-semibold">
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
