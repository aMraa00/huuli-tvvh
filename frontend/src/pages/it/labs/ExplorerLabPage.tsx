import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ChevronRight, ClipboardPaste, Copy, File, FileArchive, FileImage, FileSpreadsheet, FileText, Folder, FolderPlus, HardDrive, Pencil, Presentation, RotateCcw, Scissors, Search, Trash2 } from 'lucide-react';
import { Button, Card, Input, Modal, Select } from '@/components/ui';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

interface FsNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  parentId: string | null;
  size: number;
  modified: string;
  deletedFrom?: string;
}

interface FsState {
  nodes: FsNode[];
  showExt: boolean;
  restored: string[];
  seq: number;
}

const KEY = 'explorer';
const TRASH = 'trash';

const INITIAL: FsState = {
  seq: 100,
  showExt: false,
  restored: [],
  nodes: [
    { id: 'root', name: 'Энэ компьютер (C:)', type: 'folder', parentId: null, size: 0, modified: '2024-09-01' },
    { id: 'docs', name: 'Баримт бичиг', type: 'folder', parentId: 'root', size: 0, modified: '2024-09-01' },
    { id: 'down', name: 'Татаж авсан', type: 'folder', parentId: 'root', size: 0, modified: '2024-09-01' },
    { id: 'pics', name: 'Зураг', type: 'folder', parentId: 'root', size: 0, modified: '2024-09-01' },
    { id: 'f1', name: 'тайлан_2024.docx', type: 'file', parentId: 'docs', size: 48, modified: '2024-10-12' },
    { id: 'f2', name: 'төсөв.xlsx', type: 'file', parentId: 'docs', size: 36, modified: '2024-10-03' },
    { id: 'f3', name: 'илтгэл.pptx', type: 'file', parentId: 'docs', size: 2150, modified: '2024-08-21' },
    { id: 'f4', name: 'тэмдэглэл.txt', type: 'file', parentId: 'docs', size: 2, modified: '2024-11-02' },
    { id: 'f5', name: 'гэрээ_загвар.pdf', type: 'file', parentId: 'down', size: 310, modified: '2024-07-15' },
    { id: 'f6', name: 'setup_tool.exe', type: 'file', parentId: 'down', size: 5400, modified: '2024-11-20' },
    { id: 'f7', name: 'архив.zip', type: 'file', parentId: 'down', size: 12800, modified: '2024-06-30' },
    { id: 'f8', name: 'зураг_001.jpg', type: 'file', parentId: 'pics', size: 1900, modified: '2024-05-04' }
  ]
};

const FORBIDDEN = /[\\/:*?"<>|]/;

const ext = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');
const base = (name: string) => (name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name);

const TYPE_LABEL: Record<string, string> = {
  docx: 'Word баримт',
  xlsx: 'Excel ажлын ном',
  pptx: 'PowerPoint илтгэл',
  txt: 'Текст баримт',
  pdf: 'PDF баримт',
  exe: 'Програм',
  zip: 'Шахсан архив',
  jpg: 'JPEG зураг'
};

function NodeIcon({ n }: { n: FsNode }) {
  const cls = 'h-5 w-5 shrink-0';
  if (n.type === 'folder') return <Folder className={cx(cls, 'text-accent-600')} aria-hidden />;
  const e = ext(n.name);
  if (e === 'docx' || e === 'txt' || e === 'pdf') return <FileText className={cx(cls, e === 'pdf' ? 'text-danger' : 'text-secondary')} aria-hidden />;
  if (e === 'xlsx') return <FileSpreadsheet className={cx(cls, 'text-success')} aria-hidden />;
  if (e === 'pptx') return <Presentation className={cx(cls, 'text-orange-600')} aria-hidden />;
  if (e === 'zip') return <FileArchive className={cx(cls, 'text-amber-700')} aria-hidden />;
  if (e === 'jpg') return <FileImage className={cx(cls, 'text-purple-600')} aria-hidden />;
  return <File className={cx(cls, 'text-ink-muted')} aria-hidden />;
}

const fmtSize = (kb: number) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} МБ` : `${kb} КБ`);

export function ExplorerLabPage() {
  const [fs, setFs] = useState<FsState>(() => loadLab(KEY, INITIAL));
  const [cwd, setCwd] = useState('docs');
  const [sel, setSel] = useState<string | null>(null);
  const [clip, setClip] = useState<{ id: string; mode: 'cut' | 'copy' } | null>(null);
  const [sort, setSort] = useState<'name' | 'modified' | 'size' | 'type'>('name');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [dialog, setDialog] = useState<{ mode: 'new' | 'rename'; value: string } | null>(null);

  useEffect(() => saveLab(KEY, fs), [fs]);

  const byId = useMemo(() => new Map(fs.nodes.map((n) => [n.id, n])), [fs.nodes]);
  const childrenOf = (id: string) => fs.nodes.filter((n) => n.parentId === id);
  const inTrash = cwd === TRASH;

  const path = useMemo(() => {
    const out: FsNode[] = [];
    let cur = byId.get(cwd);
    while (cur) {
      out.unshift(cur);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return out;
  }, [byId, cwd]);

  const isDescendant = (id: string, ancestor: string): boolean => {
    let cur = byId.get(id);
    while (cur) {
      if (cur.id === ancestor) return true;
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return false;
  };

  const q = query.trim().toLowerCase();
  const items = !q
    ? childrenOf(cwd)
    : inTrash
      ? childrenOf(TRASH).filter((n) => n.name.toLowerCase().includes(q))
      : fs.nodes.filter((n) => n.id !== cwd && n.name.toLowerCase().includes(q) && isDescendant(n.id, cwd));
  const cmp: Record<typeof sort, (a: FsNode, b: FsNode) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, 'mn'),
    modified: (a, b) => b.modified.localeCompare(a.modified),
    size: (a, b) => b.size - a.size,
    type: (a, b) => ext(a.name).localeCompare(ext(b.name))
  };
  const listed = [...items].sort((a, b) => (a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : cmp[sort](a, b)));

  const display = (n: FsNode) => (n.type === 'file' && !fs.showExt ? base(n.name) : n.name);
  const note = (tone: 'ok' | 'err', text: string) => setMsg({ tone, text });

  const validName = (name: string, parent: string, selfId?: string) => {
    const t = name.trim();
    if (!t) return 'Нэр хоосон байж болохгүй.';
    if (FORBIDDEN.test(t)) return 'Нэрэнд \\ / : * ? " < > | тэмдэгт ашиглаж болохгүй.';
    if (t.endsWith('.')) return 'Нэр цэгээр төгсөж болохгүй.';
    if (childrenOf(parent).some((c) => c.id !== selfId && c.name.toLowerCase() === t.toLowerCase())) return 'Энэ хавтсанд ийм нэртэй зүйл аль хэдийн байна.';
    return null;
  };

  const open = (n: FsNode) => {
    if (n.type === 'folder') {
      setCwd(n.id);
      setSel(null);
      setQuery('');
    } else note('ok', `«${n.name}» файлыг нээх нь бодит программ шаардана — симулятор зөвхөн файлын үйлдлийг дадлагажуулна.${ext(n.name) === 'exe' ? ' Анхаар: эх сурвалж нь тодорхойгүй .exe файлыг ажиллуулж болохгүй.' : ''}`);
  };

  const submitDialog = () => {
    if (!dialog) return;
    const name = dialog.value.trim();
    if (dialog.mode === 'new') {
      const err = validName(name, cwd);
      if (err) return note('err', err);
      const id = `n${fs.seq}`;
      setFs((s) => ({ ...s, seq: s.seq + 1, nodes: [...s.nodes, { id, name, type: 'folder', parentId: cwd, size: 0, modified: new Date().toISOString().slice(0, 10) }] }));
      setSel(id);
      note('ok', `«${name}» хавтас үүслээ.`);
    } else if (sel) {
      const node = byId.get(sel)!;
      const finalName = node.type === 'file' && !fs.showExt && ext(node.name) ? `${name}.${ext(node.name)}` : name;
      const err = validName(finalName, node.parentId!, node.id);
      if (err) return note('err', err);
      const changedExt = node.type === 'file' && ext(finalName) !== ext(node.name);
      setFs((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === sel ? { ...n, name: finalName } : n)) }));
      note(changedExt ? 'err' : 'ok', changedExt ? 'Өргөтгөл өөрчлөгдлөө — файл зөв программаар нээгдэхгүй болж магадгүй.' : `Нэр «${finalName}» болж солигдлоо.`);
    }
    setDialog(null);
  };

  const remove = () => {
    if (!sel) return;
    const node = byId.get(sel)!;
    if (inTrash) {
      const drop = new Set(fs.nodes.filter((n) => isDescendant(n.id, sel)).map((n) => n.id));
      setFs((s) => ({ ...s, nodes: s.nodes.filter((n) => !drop.has(n.id)) }));
      note('ok', `«${node.name}» бүрмөсөн устлаа (симуляцид).`);
    } else {
      setFs((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === sel ? { ...n, parentId: TRASH, deletedFrom: n.parentId ?? 'root' } : n)) }));
      note('ok', `«${node.name}» Хогийн сав руу шилжлээ. Тэндээс сэргээж болно.`);
    }
    setSel(null);
  };

  const restore = () => {
    if (!sel) return;
    const node = byId.get(sel)!;
    const target = node.deletedFrom && byId.has(node.deletedFrom) ? node.deletedFrom : 'root';
    const err = validName(node.name, target, node.id);
    if (err) return note('err', `Сэргээх боломжгүй: ${err}`);
    setFs((s) => ({ ...s, restored: [...new Set([...s.restored, node.id])], nodes: s.nodes.map((n) => (n.id === sel ? { ...n, parentId: target, deletedFrom: undefined } : n)) }));
    note('ok', `«${node.name}» анхны байрлалдаа сэргээгдлээ.`);
    setSel(null);
  };

  const paste = () => {
    if (!clip || inTrash) return;
    const src = byId.get(clip.id);
    if (!src) return setClip(null);
    if (src.type === 'folder' && isDescendant(cwd, src.id)) return note('err', 'Хавтсыг өөр дотор нь зөөх/хуулах боломжгүй.');
    if (clip.mode === 'cut') {
      if (src.parentId === cwd) return note('err', 'Файл аль хэдийн энэ хавтсанд байна.');
      const err = validName(src.name, cwd, src.id);
      if (err) return note('err', err);
      setFs((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === src.id ? { ...n, parentId: cwd } : n)) }));
      setClip(null);
      note('ok', `«${src.name}» зөөгдлөө.`);
      return;
    }
    let name = src.name;
    if (childrenOf(cwd).some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      name = src.type === 'file' && ext(src.name) ? `${base(src.name)} - Хуулбар.${ext(src.name)}` : `${src.name} - Хуулбар`;
    }
    const err = validName(name, cwd);
    if (err) return note('err', err);
    let seq = fs.seq;
    const copies: FsNode[] = [];
    const cloneTree = (node: FsNode, parent: string, newName?: string) => {
      const id = `n${seq++}`;
      copies.push({ ...node, id, parentId: parent, name: newName ?? node.name });
      fs.nodes.filter((c) => c.parentId === node.id).forEach((c) => cloneTree(c, id));
    };
    cloneTree(src, cwd, name);
    setFs((s) => ({ ...s, seq, nodes: [...s.nodes, ...copies] }));
    note('ok', `«${name}» хуулагдлаа.`);
  };

  const docs2024 = fs.nodes.find((n) => n.parentId === 'docs' && n.type === 'folder' && n.name === '2024');
  const tasks: LabTask[] = [
    { id: 'mk', text: '«Баримт бичиг» дотор «2024» нэртэй хавтас үүсгэ', hint: 'Шинэ хавтас товч', done: !!docs2024 },
    { id: 'mv', text: '«тайлан_2024.docx»-ийг «2024» хавтас руу зөө', hint: 'Хайчлах → хавтсаа нээх → Буулгах', done: !!docs2024 && byId.get('f1')?.parentId === docs2024.id },
    { id: 'rn', text: '«тэмдэглэл.txt»-ийн нэрийг «уулзалт.txt» болго', hint: 'Өргөтгөлийг өөрчлөхгүй', done: byId.get('f4')?.name === 'уулзалт.txt' },
    { id: 'ext', text: 'Файлын өргөтгөлийг харуулах тохиргоог асаа', done: fs.showExt },
    { id: 'cp', text: '«төсөв.xlsx»-ийн хуулбарыг «Татаж авсан» хавтсанд үүсгэ', done: fs.nodes.some((n) => n.parentId === 'down' && ext(n.name) === 'xlsx') && !!byId.get('f2') },
    { id: 'del', text: 'Эх сурвалж тодорхойгүй «setup_tool.exe»-г устга (Хогийн сав руу)', done: byId.get('f6')?.parentId === TRASH || !byId.get('f6') },
    { id: 'rs', text: 'Аль нэг файлыг устгаад Хогийн савнаас сэргээ', done: fs.restored.length > 0 }
  ];

  const selNode = sel ? byId.get(sel) : undefined;

  return (
    <LabShell
      title="File Explorer симулятор"
      subtitle="Хавтас, файлын үйлдлийг виртуал файлын системд дадлагажуулна"
      chapter={{ slug: 'files-folders', label: 'Файл ба хавтас' }}
      tasks={tasks}
      onReset={() => {
        setFs(INITIAL);
        setCwd('docs');
        setSel(null);
        setClip(null);
        setMsg(null);
      }}
    >
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2" role="toolbar" aria-label="Файлын үйлдэл">
          <Button size="sm" variant="ghost" icon={<FolderPlus className="h-4 w-4" />} disabled={inTrash} onClick={() => setDialog({ mode: 'new', value: 'Шинэ хавтас' })}>
            Шинэ хавтас
          </Button>
          <Button size="sm" variant="ghost" icon={<Scissors className="h-4 w-4" />} disabled={!selNode || inTrash} onClick={() => sel && (setClip({ id: sel, mode: 'cut' }), note('ok', 'Хайчиллаа. Очих хавтсаа нээгээд «Буулгах» дарна.'))}>
            Хайчлах
          </Button>
          <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} disabled={!selNode || inTrash} onClick={() => sel && (setClip({ id: sel, mode: 'copy' }), note('ok', 'Хууллаа. Очих хавтсаа нээгээд «Буулгах» дарна.'))}>
            Хуулах
          </Button>
          <Button size="sm" variant="ghost" icon={<ClipboardPaste className="h-4 w-4" />} disabled={!clip || inTrash} onClick={paste}>
            Буулгах
          </Button>
          <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} disabled={!selNode || inTrash} onClick={() => selNode && setDialog({ mode: 'rename', value: display(selNode) })}>
            Нэр солих
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} disabled={!selNode} onClick={remove}>
            {inTrash ? 'Бүрмөсөн устгах' : 'Устгах'}
          </Button>
          {inTrash && (
            <Button size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} disabled={!selNode} onClick={restore}>
              Сэргээх
            </Button>
          )}
          <label className="ml-auto flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={fs.showExt} onChange={(e) => setFs((s) => ({ ...s, showExt: e.target.checked }))} />
            Өргөтгөл харуулах
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-2">
          <button
            type="button"
            aria-label="Дээд хавтас руу"
            disabled={inTrash || cwd === 'root'}
            onClick={() => {
              const p = byId.get(cwd)?.parentId;
              if (p) {
                setCwd(p);
                setSel(null);
              }
            }}
            className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <nav aria-label="Зам" className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 rounded-lg border border-slate-300 px-2 py-1 text-sm">
            {inTrash ? (
              <span>Хогийн сав</span>
            ) : (
              path.map((p, i) => (
                <span key={p.id} className="flex items-center">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden />}
                  <button type="button" onClick={() => (setCwd(p.id), setSel(null))} className="rounded px-1 hover:bg-slate-100">
                    {p.name}
                  </button>
                </span>
              ))
            )}
          </nav>
          <div className="relative w-full sm:w-48">
            <Search className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-ink-muted" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Хайх" aria-label="Энэ хавтсанд хайх" className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2 text-sm" />
          </div>
        </div>

        <div className="grid md:grid-cols-[12rem_1fr]">
          <nav aria-label="Хавтасны мод" className="hidden border-r border-slate-200 p-2 text-sm md:block">
            <button type="button" onClick={() => (setCwd('root'), setSel(null))} className={cx('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left', cwd === 'root' ? 'bg-secondary-50 text-secondary' : 'hover:bg-slate-100')}>
              <HardDrive className="h-4 w-4" aria-hidden /> C:
            </button>
            {childrenOf('root')
              .filter((n) => n.type === 'folder')
              .map((n) => (
                <button key={n.id} type="button" onClick={() => (setCwd(n.id), setSel(null), setQuery(''))} className={cx('flex w-full items-center gap-2 rounded-lg py-1.5 pl-5 pr-2 text-left', isDescendant(cwd, n.id) ? 'bg-secondary-50 text-secondary' : 'hover:bg-slate-100')}>
                  <Folder className="h-4 w-4 text-accent-600" aria-hidden /> {n.name}
                </button>
              ))}
            <button type="button" onClick={() => (setCwd(TRASH), setSel(null), setQuery(''))} className={cx('mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left', inTrash ? 'bg-secondary-50 text-secondary' : 'hover:bg-slate-100')}>
              <Trash2 className="h-4 w-4" aria-hidden /> Хогийн сав ({childrenOf(TRASH).length})
            </button>
          </nav>

          <div className="min-w-0 p-2">
            <div className="mb-1 flex items-center justify-between gap-2 md:hidden">
              <Select aria-label="Хавтас сонгох" value={cwd} onChange={(e) => (setCwd(e.target.value), setSel(null))}>
                {fs.nodes
                  .filter((n) => n.type === 'folder' && n.parentId !== TRASH)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                <option value={TRASH}>Хогийн сав</option>
              </Select>
            </div>
            <div className="mb-1 flex items-center justify-end gap-2 text-xs text-ink-muted">
              Эрэмбэ:
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Эрэмбэлэх" className="rounded border border-slate-300 bg-white px-1 py-0.5">
                <option value="name">Нэр</option>
                <option value="modified">Өөрчилсөн огноо</option>
                <option value="size">Хэмжээ</option>
                <option value="type">Төрөл</option>
              </select>
            </div>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-2 py-1 font-medium">Нэр</th>
                  <th className="hidden px-2 py-1 font-medium sm:table-cell">Өөрчилсөн</th>
                  <th className="hidden px-2 py-1 font-medium sm:table-cell">Төрөл</th>
                  <th className="px-2 py-1 text-right font-medium">Хэмжээ</th>
                </tr>
              </thead>
              <tbody>
                {listed.map((n) => (
                  <tr
                    key={n.id}
                    tabIndex={0}
                    aria-selected={sel === n.id}
                    onClick={() => setSel(n.id)}
                    onDoubleClick={() => !inTrash && open(n)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !inTrash) open(n);
                      if (e.key === ' ') {
                        e.preventDefault();
                        setSel(n.id);
                      }
                    }}
                    className={cx('cursor-default', sel === n.id ? 'bg-secondary-100' : 'hover:bg-slate-50', clip?.id === n.id && clip.mode === 'cut' && 'opacity-50')}
                  >
                    <td className="px-2 py-1.5">
                      <span className="flex items-center gap-2">
                        <NodeIcon n={n} />
                        <span className="truncate">{display(n)}</span>
                      </span>
                    </td>
                    <td className="hidden px-2 py-1.5 text-ink-muted sm:table-cell">{n.modified}</td>
                    <td className="hidden px-2 py-1.5 text-ink-muted sm:table-cell">{n.type === 'folder' ? 'Хавтас' : TYPE_LABEL[ext(n.name)] ?? 'Файл'}</td>
                    <td className="px-2 py-1.5 text-right text-ink-muted">{n.type === 'file' ? fmtSize(n.size) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {listed.length === 0 && <p className="p-6 text-center text-sm text-ink-muted">{query ? 'Хайлтад тохирох зүйл алга.' : 'Энэ хавтас хоосон байна.'}</p>}
            <p className="mt-2 text-xs text-ink-muted">Нээх: давхар товших эсвэл Enter. Сонгох: нэг товших.</p>
          </div>
        </div>
        {msg && (
          <p role="status" className={cx('border-t px-3 py-2 text-sm', msg.tone === 'ok' ? 'border-slate-200 bg-slate-50' : 'border-red-200 bg-danger-50 text-danger')}>
            {msg.text}
          </p>
        )}
      </Card>

      <Modal
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog?.mode === 'new' ? 'Шинэ хавтас' : 'Нэр солих'}
        footer={
          <>
            <Button variant="outline" onClick={() => setDialog(null)}>
              Болих
            </Button>
            <Button onClick={submitDialog}>Хадгалах</Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitDialog();
          }}
        >
          <Input label="Нэр" autoFocus value={dialog?.value ?? ''} onChange={(e) => setDialog((d) => d && { ...d, value: e.target.value })} hint={dialog?.mode === 'rename' && selNode?.type === 'file' && !fs.showExt ? 'Өргөтгөл нуугдсан тул хэвээр үлдэнэ.' : undefined} />
        </form>
      </Modal>
    </LabShell>
  );
}
