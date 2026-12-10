import type { QuestionMedia } from '@/types';
import { ItIcon } from './ItIcon';

/**
 * Асуултад хавсаргасан хүснэгт (Excel-ийн хэлбэрээр: эхний мөр — баганын үсэг, эхний багана — мөрийн дугаар)
 * эсвэл дүрсийг харуулна.
 */
export function QuestionMediaView({ media }: { media?: QuestionMedia | null }) {
  if (!media) return null;
  const table = media.table ?? [];
  const isGrid = table.length > 1 && table[0][0] === '' && /^[A-Z]$/.test(table[0][1] ?? '');
  return (
    <div className="space-y-3">
      {media.icon && (
        <div className="flex justify-center">
          <span className="flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-slate-200 bg-slate-50 text-primary">
            <ItIcon name={media.icon} className="h-12 w-12" label="Асуултын дүрс" />
          </span>
        </div>
      )}
      {table.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-300">
          <table className="w-full border-collapse font-mono text-sm">
            <tbody>
              {table.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => {
                    const head = isGrid && (r === 0 || c === 0);
                    const Tag = head ? 'th' : 'td';
                    return (
                      <Tag
                        key={c}
                        scope={head ? (r === 0 ? 'col' : 'row') : undefined}
                        className={
                          head
                            ? 'min-w-[2rem] border border-slate-300 bg-slate-100 px-2 py-1 text-center text-xs font-semibold text-ink-muted'
                            : 'border border-slate-300 bg-white px-2 py-1 text-ink'
                        }
                      >
                        {cell}
                      </Tag>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
