import { CheckCircle2, Shuffle } from 'lucide-react';
import { cx } from '@/lib/format';

const OPTIONS = [
  { value: 'mixed', label: 'Холимог', hint: 'Бүх түвшнээс', level: 0, tone: 'text-secondary', bar: 'bg-secondary', on: 'border-secondary bg-secondary-50' },
  { value: 'easy', label: 'Хялбар', hint: 'Үндсэн ойлголт', level: 1, tone: 'text-success', bar: 'bg-success', on: 'border-success bg-success-50' },
  { value: 'medium', label: 'Дунд', hint: 'Хэрэглээ, харьцуулалт', level: 2, tone: 'text-accent-700', bar: 'bg-accent', on: 'border-accent bg-accent-50' },
  { value: 'hard', label: 'Хүнд', hint: 'Нарийн заалт, нөхцөл', level: 3, tone: 'text-danger', bar: 'bg-danger', on: 'border-danger bg-danger-50' }
] as const;

function Bars({ level, bar }: { level: number; bar: string }) {
  return (
    <span className="flex h-4 items-end gap-0.5" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span key={i} className={cx('w-1.5 rounded-sm', i === 1 ? 'h-1.5' : i === 2 ? 'h-2.5' : 'h-4', i <= level ? bar : 'bg-slate-200')} />
      ))}
    </span>
  );
}

export function DifficultyPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Хүндийн түвшин</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Хүндийн түвшин">
        {OPTIONS.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cx(
                'relative flex flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
                on ? cx(o.on, 'shadow-sm') : 'border-slate-200 bg-white hover:border-slate-300'
              )}
            >
              {o.level === 0 ? <Shuffle className={cx('h-4 w-4', o.tone)} aria-hidden /> : <Bars level={o.level} bar={o.bar} />}
              <span className={cx('text-sm font-semibold', on ? o.tone : 'text-ink')}>{o.label}</span>
              <span className="text-xs leading-snug text-ink-muted">{o.hint}</span>
              {on && <CheckCircle2 className={cx('absolute right-2.5 top-2.5 h-4 w-4', o.tone)} aria-hidden />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
