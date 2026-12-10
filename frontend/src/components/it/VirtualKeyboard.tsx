import { useState } from 'react';
import { Delete } from 'lucide-react';
import { Button } from '@/components/ui';
import { cx } from '@/lib/format';

const MODS = ['Ctrl', 'Alt', 'Shift', 'Win'] as const;
type Mod = (typeof MODS)[number];

const ROWS: string[][] = [
  ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'PrtScn'],
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/'],
  ['Space', 'Left', 'Up', 'Down', 'Right', 'Home', 'End', 'Page Up', 'Page Down', 'Insert', 'Delete', '%', '$']
];

const LABEL: Record<string, string> = { Left: '←', Up: '↑', Down: '↓', Right: '→' };

/**
 * Дэлгэц дээрх виртуал гар: товчлолыг хулганаар/хуруугаар бүрдүүлнэ. Бодит гарын товчлолыг
 * (Ctrl+W, Alt+F4 гэх мэт) барьж авахгүй тул хөтөч, үйлдлийн системийн үйлдэлд саад болохгүй.
 */
export function VirtualKeyboard({ disabled, onSubmit }: { disabled?: boolean; onSubmit: (combo: string) => void }) {
  const [mods, setMods] = useState<Set<Mod>>(new Set());
  const [key, setKey] = useState<string | null>(null);
  const combo = [...MODS.filter((m) => mods.has(m)), ...(key ? [key] : [])].join('+');

  const toggleMod = (m: Mod) =>
    setMods((cur) => {
      const next = new Set(cur);
      if (next.has(m)) next.delete(m);
      else next.add(m);
      return next;
    });
  const reset = () => {
    setMods(new Set());
    setKey(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-3" aria-live="polite">
        <span className={cx('font-mono text-lg font-bold', combo ? 'text-primary' : 'text-ink-muted')}>{combo || 'Товч сонгоно уу'}</span>
        {combo && (
          <button type="button" onClick={reset} className="rounded-lg p-2 text-ink-muted hover:bg-slate-200" aria-label="Цэвэрлэх" disabled={disabled}>
            <Delete className="h-5 w-5" />
          </button>
        )}
      </div>
      <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
        <div className="min-w-[560px] space-y-1">
          {ROWS.map((row, r) => (
            <div key={r} className="flex gap-1">
              {r === 5 &&
                MODS.map((m) => (
                  <KeyCap key={m} label={m} active={mods.has(m)} wide disabled={disabled} onClick={() => toggleMod(m)} tone="mod" />
                ))}
              {r === 4 && <KeyCap label="Shift" active={mods.has('Shift')} wide disabled={disabled} onClick={() => toggleMod('Shift')} tone="mod" />}
              {row.map((k) => (
                <KeyCap key={k} label={LABEL[k] ?? k} title={k} active={key === k} wide={k.length > 3} disabled={disabled} onClick={() => setKey(key === k ? null : k)} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <Button block disabled={disabled || !key} onClick={() => onSubmit(combo)}>
        Хариулах
      </Button>
    </div>
  );
}

function KeyCap({ label, title, active, wide, disabled, tone, onClick }: { label: string; title?: string; active: boolean; wide?: boolean; disabled?: boolean; tone?: 'mod'; onClick: () => void }) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'h-10 shrink-0 rounded-lg border border-b-[3px] px-1.5 font-mono text-xs font-semibold transition active:translate-y-px disabled:opacity-50',
        wide ? 'min-w-[3.5rem]' : 'min-w-[2.25rem]',
        active ? 'border-secondary-700 bg-secondary text-white' : tone === 'mod' ? 'border-slate-400 bg-slate-200 text-ink' : 'border-slate-300 bg-white text-ink hover:bg-slate-50'
      )}
    >
      {label}
    </button>
  );
}
