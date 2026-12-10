import { useState, type ReactNode } from 'react';
import { EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Heading1, Heading2, Italic, List, ListOrdered, Minus, Quote, Redo2, Strikethrough, Undo2 } from 'lucide-react';
import { Card } from '@/components/ui';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

const KEY = 'word';

const INITIAL = `<p>Сургалтын төлөвлөгөө</p>
<p>Энэ баримт бол зохиомол байгууллагын дотоод сургалтын товч төлөвлөгөө юм. Хугацааг заавал баримтлах нь чухал.</p>
<p>Цахим шуудангийн аюулгүй хэрэглээ</p>
<p>Нууц үгийн бодлого</p>
<p>Файлын нөөцлөлт</p>
<p>Сургалт дууссаны дараа оролцогчид богино сорил өгнө.</p>`;

function walk(node: JSONContent, fn: (n: JSONContent) => void) {
  fn(node);
  node.content?.forEach((c) => walk(c, fn));
}

function textOf(node: JSONContent): string {
  let s = '';
  walk(node, (n) => {
    if (n.type === 'text') s += n.text ?? '';
  });
  return s;
}

function analyse(doc: JSONContent) {
  let h1 = false;
  let h2 = false;
  let boldWord = false;
  let italic = false;
  let bullets = 0;
  let ordered = false;
  let quote = false;
  walk(doc, (n) => {
    if (n.type === 'heading' && n.attrs?.level === 1 && textOf(n).trim()) h1 = true;
    if (n.type === 'heading' && n.attrs?.level === 2 && textOf(n).trim()) h2 = true;
    if (n.type === 'text' && n.marks?.some((m) => m.type === 'bold') && /чухал/i.test(n.text ?? '')) boldWord = true;
    if (n.type === 'text' && n.marks?.some((m) => m.type === 'italic')) italic = true;
    if (n.type === 'bulletList') bullets = Math.max(bullets, n.content?.length ?? 0);
    if (n.type === 'orderedList' && (n.content?.length ?? 0) >= 2) ordered = true;
    if (n.type === 'blockquote' && textOf(n).trim()) quote = true;
  });
  const words = textOf(doc).trim().split(/\s+/).filter(Boolean).length;
  return { h1, h2, boldWord, italic, bullets, ordered, quote, words, chars: textOf(doc).length };
}

function ToolButton({ label, active, onClick, disabled, children }: { label: string; active?: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cx('flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40', active ? 'bg-secondary-100 text-secondary' : 'text-ink hover:bg-slate-100')}
    >
      {children}
    </button>
  );
}

export function WordLabPage() {
  const [, setTick] = useState(0);
  const editor = useEditor({
    extensions: [StarterKit],
    content: loadLab<string>(KEY, INITIAL),
    editorProps: { attributes: { class: 'prose-doc min-h-[22rem] p-6 focus:outline-none', 'aria-label': 'Баримт бичиг засварлагч' } },
    onUpdate: ({ editor: e }) => {
      saveLab(KEY, e.getHTML());
      setTick((t) => t + 1);
    },
    onSelectionUpdate: () => setTick((t) => t + 1)
  });

  const a = editor ? analyse(editor.getJSON()) : null;
  const tasks: LabTask[] = [
    { id: 'h1', text: 'Эхний мөр «Сургалтын төлөвлөгөө»-г Гарчиг 1 болго', hint: 'Курсороо мөрөн дээр тавиад H1 товч', done: !!a?.h1 },
    { id: 'bold', text: '«чухал» гэдэг үгийг тод (Bold) болго', hint: 'Үгийг сонгоод Ctrl+B', done: !!a?.boldWord },
    { id: 'bullets', text: 'Гурван сэдвийг цэгтэй жагсаалт болго', hint: '3 мөрийг сонгоод жагсаалтын товч', done: (a?.bullets ?? 0) >= 3 },
    { id: 'h2', text: 'Дэд гарчиг (Гарчиг 2) нэм', done: !!a?.h2 },
    { id: 'italic', text: 'Аль нэг өгүүлбэрийг налуу (Italic) болго', hint: 'Ctrl+I', done: !!a?.italic },
    { id: 'ordered', text: 'Хамгийн багадаа 2 алхамтай дугаарласан жагсаалт үүсгэ', done: !!a?.ordered },
    { id: 'quote', text: 'Ишлэл (Quote) блок нэм', done: !!a?.quote }
  ];

  return (
    <LabShell
      title="Word симулятор"
      subtitle="Текст форматлах, гарчиг, жагсаалтыг дадлагажуулах хялбаршуулсан засварлагч"
      chapter={{ slug: 'word', label: 'Microsoft Word' }}
      tasks={tasks}
      onReset={() => {
        editor?.commands.setContent(INITIAL);
        saveLab(KEY, INITIAL);
        setTick((t) => t + 1);
      }}
    >
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 p-1.5" role="toolbar" aria-label="Форматлах хэрэгсэл">
          <ToolButton label="Буцаах (Ctrl+Z)" onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().undo()}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Дахин хийх (Ctrl+Y)" onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().redo()}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-slate-300" aria-hidden />
          <ToolButton label="Гарчиг 1" active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
            <Heading1 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Гарчиг 2" active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
            <Heading2 className="h-4 w-4" />
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-slate-300" aria-hidden />
          <ToolButton label="Тод (Ctrl+B)" active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()}>
            <Bold className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Налуу (Ctrl+I)" active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()}>
            <Italic className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Дундуур зураас" active={editor?.isActive('strike')} onClick={() => editor?.chain().focus().toggleStrike().run()}>
            <Strikethrough className="h-4 w-4" />
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-slate-300" aria-hidden />
          <ToolButton label="Цэгтэй жагсаалт" active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
            <List className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Дугаарласан жагсаалт" active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
            <ListOrdered className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Ишлэл" active={editor?.isActive('blockquote')} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>
            <Quote className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Хэвтээ зураас" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>
            <Minus className="h-4 w-4" />
          </ToolButton>
        </div>
        <div className="bg-slate-100 p-3 sm:p-6">
          <div className="mx-auto max-w-2xl bg-white shadow-sm">
            <EditorContent editor={editor} />
          </div>
        </div>
        <div className="flex justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-ink-muted" aria-live="polite">
          <span>Үг: {a?.words ?? 0}</span>
          <span>Тэмдэгт: {a?.chars ?? 0}</span>
        </div>
      </Card>
      <p className="mt-2 text-xs text-ink-muted">
        Товчлол зөвхөн засварлагч дотор ажиллана. Бодит Word-д үсгийн фонт, хэмжээ, хуудасны тохиргоо, хүснэгт зэрэг олон нэмэлт боломж байдаг.
      </p>
    </LabShell>
  );
}
