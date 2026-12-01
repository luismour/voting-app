import { cn } from '../lib/cn';

// Tabela no desktop; cartões empilhados no mobile (mesmo DOM, só CSS).
export default function DataTable({ columns, rows, rowKey, caption }) {
  return (
    <div className="md:overflow-x-auto">
      <table className="w-full text-left text-sm max-md:block">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="max-md:sr-only">
          <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-soft">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn('px-3 py-2 font-bold', c.headClassName)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:block max-md:space-y-3">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-line last:border-0 max-md:block max-md:rounded-control max-md:border max-md:bg-sunken/60 max-md:p-3 max-md:last:border"
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.label}
                  className={cn(
                    'px-3 py-2.5 align-middle',
                    'max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:px-0 max-md:py-1.5',
                    'max-md:before:text-xs max-md:before:font-bold max-md:before:uppercase max-md:before:tracking-wider max-md:before:text-ink-soft max-md:before:content-[attr(data-label)]',
                    c.className
                  )}
                >
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
