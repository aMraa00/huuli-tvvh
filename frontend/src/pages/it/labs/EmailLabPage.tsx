import { useEffect, useState } from 'react';
import { AlertTriangle, CornerUpLeft, Forward, Inbox, Paperclip, PenSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Input, Tabs, Textarea } from '@/components/ui';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

const KEY = 'email';

interface Mail {
  id: string;
  from: string;
  fromName: string;
  subject: string;
  body: string;
  date: string;
  attachment?: string;
  phishing: boolean;
  why: string;
}

const INBOX: Mail[] = [
  {
    id: 'm1',
    fromName: 'Сургалтын алба',
    from: 'training@example.org',
    subject: 'Дараагийн долоо хоногийн хичээлийн хуваарь',
    body: 'Сайн байна уу,\n\nДараагийн долоо хоногийн хичээлийн хуваарийг хавсралтаар илгээв. Асуулт байвал энэ хаягаар холбогдоно уу.\n\nХүндэтгэсэн,\nСургалтын алба',
    date: '2024-11-18 09:12',
    attachment: 'хуваарь.pdf',
    phishing: false,
    why: 'Танил байгууллагын домэйн, тодорхой агуулга, яаравчлуулсан шаардлагагүй, PDF хавсралт хүлээгдэж байсан.'
  },
  {
    id: 'm2',
    fromName: 'ТанБанк Хамгаалалт',
    from: 'security@tanbank-verify.example.net',
    subject: 'ЯАРАЛТАЙ: Таны данс 24 цагийн дотор хаагдана!',
    body: 'Эрхэм харилцагч аа,\n\nТаны дансанд сэжигтэй үйлдэл илэрсэн. Дансаа хаалгахгүйн тулд доорх холбоосоор орж нэвтрэх нэр, нууц үг, картын мэдээллээ 24 цагийн дотор баталгаажуулна уу:\nhttp://tanbank-verify.example.net/login\n\nТанБанк',
    date: '2024-11-18 07:40',
    phishing: true,
    why: 'Айлгаж яаравчлуулсан гарчиг, банкны албан бус төстэй домэйн, нууц үг ба картын мэдээлэл асуусан. Банк ийм мэдээллийг имэйлээр хэзээ ч асуудаггүй.'
  },
  {
    id: 'm3',
    fromName: 'Бат (хамт олон)',
    from: 'bat@example.org',
    subject: 'Уулзалтын тэмдэглэл',
    body: 'Сайн уу,\n\nӨчигдрийн уулзалтын тэмдэглэлийг доор бичлээ:\n• Төслийн хугацаа — 12-р сарын 15\n• Дараагийн уулзалт — Пүрэв гараг\n\nБат',
    date: '2024-11-17 16:05',
    phishing: false,
    why: 'Танил хамт олны хаяг, хүлээгдэж байсан агуулга, холбоос эсвэл хувийн мэдээлэл шаардаагүй.'
  },
  {
    id: 'm4',
    fromName: 'Шагналын төв',
    from: 'winner-prize@example.biz',
    subject: 'Баяр хүргэе! Та iPhone хожлоо 🎉',
    body: 'Та манай сугалаанд ялагч боллоо! Шагналаа авахын тулд хавсралт файлыг нээж, 9 900₮ хүргэлтийн төлбөр төлнө үү.',
    date: '2024-11-16 22:31',
    attachment: 'prize_claim.exe',
    phishing: true,
    why: 'Оролцоогүй сугалаанд хожсон гэх, урьдчилгаа төлбөр шаардсан, .exe гүйцэтгэх файл хавсаргасан — хортой програм байх магадлал өндөр.'
  },
  {
    id: 'm5',
    fromName: 'IT дэмжлэг',
    from: 'it-support@examp1e.org',
    subject: 'Нууц үгийн хугацаа дууслаа',
    body: 'Таны имэйлийн нууц үгийн хугацаа өнөөдөр дуусна. Хуучин болон шинэ нууц үгээ энэ имэйлд хариу бичиж илгээнэ үү.',
    date: '2024-11-16 11:02',
    phishing: true,
    why: 'Домэйнд «l»-ийн оронд «1» орсон (examp1e.org), нууц үгийг имэйлээр илгээхийг шаардсан. Жинхэнэ IT алба нууц үг хэзээ ч асуудаггүй.'
  },
  {
    id: 'm6',
    fromName: 'Номин',
    from: 'nomin@example.org',
    subject: 'Тайлангийн загвар',
    body: 'Сайн байна уу,\n\nТайлангийн Word загварыг хавсаргав. Баасан гаригт амжуулж өгөөрэй.\n\nНомин',
    date: '2024-11-15 14:47',
    attachment: 'тайлан_загвар.docx',
    phishing: false,
    why: 'Танил хамт олон, урьдчилан ярилцсан ажлын агуулга, .docx баримт. Гэхдээ макро идэвхжүүлэхийг шаардвал болгоомжил.'
  }
];

const FILES = [
  { name: 'тайлан.docx', size: 0.4 },
  { name: 'төсөв.xlsx', size: 0.2 },
  { name: 'илтгэл.pptx', size: 6.5 },
  { name: 'видео_бичлэг.mp4', size: 48 }
];

const LIMIT_MB = 25;
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

interface Sent {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  files: string[];
  at: string;
}
interface State {
  verdicts: Record<string, boolean>;
  sent: Sent[];
}

const splitAddrs = (s: string) =>
  s
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function EmailLabPage() {
  const [st, setSt] = useState<State>(() => loadLab(KEY, { verdicts: {}, sent: [] }));
  const [tab, setTab] = useState<'inbox' | 'compose' | 'sent'>('inbox');
  const [openId, setOpenId] = useState<string>(INBOX[0].id);
  const [form, setForm] = useState({ to: '', cc: '', bcc: '', subject: '', body: '', files: [] as string[] });
  const [issues, setIssues] = useState<{ errors: string[]; warnings: string[] } | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => saveLab(KEY, st), [st]);

  const mail = INBOX.find((m) => m.id === openId)!;
  const verdict = st.verdicts[mail.id];

  const validate = () => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const to = splitAddrs(form.to);
    const all = [...to, ...splitAddrs(form.cc), ...splitAddrs(form.bcc)];
    if (all.length === 0) errors.push('Хүлээн авагч (To, Cc эсвэл Bcc) заавал байх ёстой.');
    const bad = all.filter((a) => !EMAIL_RE.test(a));
    if (bad.length) errors.push(`Буруу хаяг: ${bad.join(', ')} (жишээ: name@example.org)`);
    if (!form.subject.trim()) warnings.push('Гарчиг (Subject) хоосон байна — хүлээн авагч имэйлийн утгыг ойлгоход хэцүү.');
    if (/хавсар|хавсралт|attach/i.test(form.body) && form.files.length === 0) warnings.push('Захидалд хавсралт дурдсан ч файл хавсаргаагүй байна.');
    if (to.length >= 3 && splitAddrs(form.bcc).length === 0) warnings.push('Олон хүнд илгээхдээ хаягуудыг Bcc-д бичвэл хүлээн авагчид бие биеийн хаягийг харахгүй (нууцлал).');
    const size = form.files.reduce((s, f) => s + (FILES.find((x) => x.name === f)?.size ?? 0), 0);
    if (size > LIMIT_MB) errors.push(`Хавсралтын нийт хэмжээ ${size.toFixed(1)} МБ — ихэнх шуудангийн хязгаар ${LIMIT_MB} МБ. Том файлыг үүлэн хадгалалтын холбоосоор илгээнэ.`);
    return { errors, warnings, to };
  };

  const send = (force = false) => {
    const v = validate();
    if (v.errors.length || (!force && v.warnings.length)) {
      setIssues({ errors: v.errors, warnings: v.warnings });
      return;
    }
    setSt((s) => ({
      ...s,
      sent: [{ to: v.to, cc: splitAddrs(form.cc), bcc: splitAddrs(form.bcc), subject: form.subject.trim(), body: form.body, files: form.files, at: new Date().toISOString().slice(0, 16).replace('T', ' ') }, ...s.sent]
    }));
    setForm({ to: '', cc: '', bcc: '', subject: '', body: '', files: [] });
    setIssues(null);
    setNotice('Симуляцид «илгээгдлээ». Бодит имэйл илгээгдээгүй — «Илгээсэн» хавтаснаас харна уу.');
    setTab('sent');
  };

  const reply = (fw: boolean) => {
    setForm({
      to: fw ? '' : mail.from,
      cc: '',
      bcc: '',
      subject: `${fw ? 'Fw' : 'Re'}: ${mail.subject}`,
      body: `\n\n----- ${mail.fromName} <${mail.from}> бичсэн (${mail.date}) -----\n${mail.body}`,
      files: []
    });
    setIssues(null);
    setTab('compose');
  };

  const judged = INBOX.filter((m) => m.id in st.verdicts);
  const correct = judged.filter((m) => st.verdicts[m.id] === m.phishing).length;
  const tasks: LabTask[] = [
    { id: 'judge', text: `Ирсэн ${INBOX.length} захидал бүрийг «Аюулгүй» эсвэл «Фишинг» гэж ангил`, done: judged.length === INBOX.length },
    { id: 'correct', text: 'Бүх фишинг захидлыг зөв илрүүл', hint: 'Илгээгчийн домэйн, яаравчлуулах, нууц үг асуух зэргийг шалга', done: INBOX.filter((m) => m.phishing).every((m) => st.verdicts[m.id] === true) },
    { id: 'attach', text: 'instructor@example.org хаяг руу гарчигтай, «тайлан.docx» хавсаргасан захидал илгээ', done: st.sent.some((s) => s.to.includes('instructor@example.org') && s.subject && s.files.includes('тайлан.docx')) },
    { id: 'cc', text: 'Cc ашиглан хуулбар илгээ', done: st.sent.some((s) => s.cc.length > 0) },
    { id: 'bcc', text: '3-аас доошгүй хүнд Bcc ашиглан нэг захидал илгээ', done: st.sent.some((s) => s.bcc.length >= 3) },
    { id: 'reply', text: 'Аюулгүй захидалд хариу (Reply) бич', done: st.sent.some((s) => s.subject.startsWith('Re:')) }
  ];

  return (
    <LabShell
      title="Цахим шуудангийн симулятор"
      subtitle="Захидал бичих, хавсаргах, Cc/Bcc, фишинг таних — бодит имэйл хэзээ ч илгээхгүй"
      chapter={{ slug: 'email', label: 'Цахим шуудан' }}
      tasks={tasks}
      onReset={() => {
        setSt({ verdicts: {}, sent: [] });
        setForm({ to: '', cc: '', bcc: '', subject: '', body: '', files: [] });
        setIssues(null);
        setNotice('');
      }}
    >
      <Card className="space-y-3 p-3">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setNotice('');
          }}
          tabs={[
            { value: 'inbox', label: 'Ирсэн', count: INBOX.length - judged.length },
            { value: 'compose', label: 'Бичих' },
            { value: 'sent', label: 'Илгээсэн', count: st.sent.length }
          ]}
        />

        {tab === 'inbox' && (
          <div className="grid gap-3 md:grid-cols-[16rem_1fr]">
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200" aria-label="Ирсэн захидлууд">
              {INBOX.map((m) => {
                const v = st.verdicts[m.id];
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => setOpenId(m.id)} aria-current={m.id === openId} className={cx('block w-full p-2.5 text-left text-sm', m.id === openId ? 'bg-secondary-50' : 'hover:bg-slate-50')}>
                      <span className="flex items-center justify-between gap-2">
                        <span className={cx('truncate', v === undefined && 'font-semibold')}>{m.fromName}</span>
                        {v !== undefined && (v === m.phishing ? <Badge tone="green">Зөв</Badge> : <Badge tone="red">Буруу</Badge>)}
                      </span>
                      <span className="block truncate text-xs text-ink-muted">{m.subject}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <article className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-3" aria-label="Захидал">
              <header>
                <h2 className="font-semibold text-primary">{mail.subject}</h2>
                <p className="text-sm">
                  {mail.fromName} <span className="font-mono text-xs text-ink-muted">&lt;{mail.from}&gt;</span>
                </p>
                <p className="text-xs text-ink-muted">{mail.date}</p>
              </header>
              <p className="whitespace-pre-line text-sm">{mail.body}</p>
              {mail.attachment && (
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-sm">
                  <Paperclip className="h-4 w-4" aria-hidden /> {mail.attachment}
                </p>
              )}
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                <Button size="sm" variant={verdict === false ? 'secondary' : 'outline'} icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setSt((s) => ({ ...s, verdicts: { ...s.verdicts, [mail.id]: false } }))}>
                  Аюулгүй
                </Button>
                <Button size="sm" variant={verdict === true ? 'danger' : 'outline'} icon={<ShieldAlert className="h-4 w-4" />} onClick={() => setSt((s) => ({ ...s, verdicts: { ...s.verdicts, [mail.id]: true } }))}>
                  Фишинг гэж мэдээлэх
                </Button>
                <span className="flex-1" />
                <Button size="sm" variant="ghost" icon={<CornerUpLeft className="h-4 w-4" />} onClick={() => reply(false)} disabled={mail.phishing && verdict === true}>
                  Хариулах
                </Button>
                <Button size="sm" variant="ghost" icon={<Forward className="h-4 w-4" />} onClick={() => reply(true)} disabled={mail.phishing && verdict === true}>
                  Дамжуулах
                </Button>
              </div>
              {verdict !== undefined && (
                <p role="status" className={cx('rounded-xl p-3 text-sm', verdict === mail.phishing ? 'bg-success-50' : 'bg-danger-50')}>
                  <span className="font-semibold">{verdict === mail.phishing ? 'Зөв! ' : 'Буруу. '}</span>
                  Энэ бол {mail.phishing ? 'фишинг' : 'аюулгүй'} захидал. {mail.why}
                </p>
              )}
            </article>
            <p className="text-xs text-ink-muted md:col-span-2">
              Явц: {judged.length}/{INBOX.length} ангилсан, {correct} зөв. Бодит амьдралд сэжигтэй захидлын холбоос дээр дарахгүй, хавсралтыг нээхгүй, байгууллагынхаа IT/аюулгүй байдлын албанд мэдэгдэнэ.
            </p>
          </div>
        )}

        {tab === 'compose' && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <Input label="To (хүлээн авагч)" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} placeholder="instructor@example.org" hint="Олон хаягийг таслал эсвэл ; -ээр тусгаарлана" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Cc (хуулбар — бүгд харна)" value={form.cc} onChange={(e) => setForm({ ...form, cc: e.target.value })} />
              <Input label="Bcc (нууц хуулбар — бусад нь харахгүй)" value={form.bcc} onChange={(e) => setForm({ ...form, bcc: e.target.value })} />
            </div>
            <Input label="Гарчиг (Subject)" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            <Textarea label="Захидал" rows={7} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Хавсралт (виртуал файл)</legend>
              <div className="flex flex-wrap gap-2">
                {FILES.map((f) => {
                  const on = form.files.includes(f.name);
                  return (
                    <label key={f.name} className={cx('flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-sm', on ? 'border-secondary bg-secondary-50' : 'border-slate-300')}>
                      <input type="checkbox" checked={on} onChange={() => setForm({ ...form, files: on ? form.files.filter((x) => x !== f.name) : [...form.files, f.name] })} />
                      <Paperclip className="h-3.5 w-3.5" aria-hidden /> {f.name} <span className="text-xs text-ink-muted">({f.size} МБ)</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {issues && (issues.errors.length > 0 || issues.warnings.length > 0) && (
              <div role="alert" className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
                {issues.errors.map((e) => (
                  <p key={e} className="flex gap-1.5 text-danger">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {e}
                  </p>
                ))}
                {issues.warnings.map((w) => (
                  <p key={w} className="flex gap-1.5 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {w}
                  </p>
                ))}
                {issues.errors.length === 0 && (
                  <Button size="sm" variant="outline" className="mt-1" onClick={() => send(true)}>
                    Анхааруулгыг үл хэрэгсэн илгээх (симуляци)
                  </Button>
                )}
              </div>
            )}
            <div className="flex items-center gap-3">
              <Button type="submit" icon={<Send className="h-4 w-4" />}>
                Илгээх (симуляци)
              </Button>
              <span className="text-xs text-ink-muted">Энэ товч бодит имэйл илгээхгүй.</span>
            </div>
          </form>
        )}

        {tab === 'sent' && (
          <div className="space-y-2">
            {notice && (
              <p role="status" className="rounded-xl bg-success-50 p-3 text-sm">
                {notice}
              </p>
            )}
            {st.sent.length === 0 ? (
              <p className="flex items-center gap-2 p-6 text-sm text-ink-muted">
                <Inbox className="h-5 w-5" aria-hidden /> Илгээсэн захидал алга.
              </p>
            ) : (
              st.sent.map((s, i) => (
                <div key={i} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <p className="font-semibold">{s.subject || '(гарчиггүй)'}</p>
                  <p className="text-xs text-ink-muted">
                    To: {s.to.join(', ') || '—'}
                    {s.cc.length > 0 && ` · Cc: ${s.cc.join(', ')}`}
                    {s.bcc.length > 0 && ` · Bcc: ${s.bcc.length} хүн`} · {s.at}
                  </p>
                  {s.files.length > 0 && <p className="mt-1 text-xs">📎 {s.files.join(', ')}</p>}
                </div>
              ))
            )}
            <Button size="sm" variant="outline" icon={<PenSquare className="h-4 w-4" />} onClick={() => setTab('compose')}>
              Шинэ захидал
            </Button>
          </div>
        )}
      </Card>
    </LabShell>
  );
}
