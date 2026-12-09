import { useState } from 'react';
import { Button, Card, Input, PageHeader, Segmented, Select } from '@/components/ui';
import { useAuth, useDocumentTitle, useToast } from '@/hooks';
import { useAppDispatch, useAppSelector } from '@/store';
import { setAnimations, setReader, setTheme } from '@/store/uiSlice';
import { useChangePasswordMutation, useUpdateMeMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { clearOfflinePack, downloadOfflinePack, getPackMeta } from '@/lib/sync';
import { useEffect } from 'react';
import type { PackMeta } from '@/lib/sync';
import { formatDate } from '@/lib/format';
import { LinkButton } from '@/components/ui';

export default function SettingsPage() {
  useDocumentTitle('Тохиргоо');
  const { isAuthed, user } = useAuth();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const reader = useAppSelector((s) => s.ui.reader);
  const animations = useAppSelector((s) => s.ui.animations);
  const theme = useAppSelector((s) => s.ui.theme);
  const [updateMe, upd] = useUpdateMeMutation();
  const [changePw, pw] = useChangePasswordMutation();
  const [name, setName] = useState(user?.fullName ?? '');
  const [minutes, setMinutes] = useState(user?.dailyGoal.minutes ?? 30);
  const [cards, setCards] = useState(user?.dailyGoal.cards ?? 20);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pack, setPack] = useState<PackMeta | null>(null);
  const [packing, setPacking] = useState(false);

  useEffect(() => {
    void getPackMeta().then((m) => setPack(m ?? null));
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.fullName);
      setMinutes(user.dailyGoal.minutes);
      setCards(user.dailyGoal.cards);
    }
  }, [user]);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader title="Тохиргоо" />

      <Card className="space-y-3">
        <h2 className="font-semibold">Апп-ын загвар</h2>
        <Segmented
          label="Апп-ын загвар"
          value={theme}
          onChange={(t) => dispatch(setTheme(t))}
          options={[
            { value: 'system', label: 'Систем' },
            { value: 'light', label: 'Цайвар' },
            { value: 'dark', label: 'Бараан' }
          ]}
        />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Уншигч</h2>
        <div>
          <p className="mb-1 text-sm">Загвар</p>
          <Segmented
            label="Загвар"
            value={reader.theme}
            onChange={(theme) => dispatch(setReader({ theme }))}
            options={[
              { value: 'light', label: 'Цайвар' },
              { value: 'sepia', label: 'Сепиа' },
              { value: 'dark', label: 'Бараан' }
            ]}
          />
        </div>
        <label className="block text-sm">
          Үсгийн хэмжээ ({reader.fontSize}px)
          <input
            type="range"
            min={16}
            max={26}
            value={reader.fontSize}
            onChange={(e) => dispatch(setReader({ fontSize: Number(e.target.value) }))}
            className="mt-1 w-full"
          />
        </label>
        <label className="flex min-h-touch items-center gap-2 text-sm">
          <input type="checkbox" checked={animations} onChange={(e) => dispatch(setAnimations(e.target.checked))} />
          Хөдөлгөөн
        </label>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Офлайн багц</h2>
        <p className="text-sm text-ink-muted">Хууль, түүх, нэр томьёо, флаш карт. Шалгалт/хослуулах/нөхөх офлайн биш.</p>
        {pack ? (
          <p className="text-xs text-ink-muted">
            Татсан: {formatDate(pack.savedAt, true)} · {Object.entries(pack.counts).map(([k, v]) => `${k}:${v}`).join(', ')}
          </p>
        ) : (
          <p className="text-xs text-ink-muted">Багц хараахан татагдаагүй.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            loading={packing}
            onClick={() => {
              setPacking(true);
              void downloadOfflinePack()
                .then((m) => {
                  setPack(m);
                  toast('success', 'Офлайн багц татагдлаа');
                })
                .catch((e) => toast('error', e instanceof Error ? e.message : 'Алдаа'))
                .finally(() => setPacking(false));
            }}
          >
            Татах / шинэчлэх
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              void clearOfflinePack().then(() => {
                setPack(null);
                toast('info', 'Офлайн багц устгалаа');
              })
            }
          >
            Устгах
          </Button>
        </div>
      </Card>

      {isAuthed ? (
        <>
          <Card className="space-y-3">
            <h2 className="font-semibold">Профайл</h2>
            <Input label="Нэр" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Өдрийн зорилго (мин)" type="number" min={5} max={480} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
            <Input label="Өдрийн карт" type="number" min={0} max={500} value={cards} onChange={(e) => setCards(Number(e.target.value))} />
            <Select
              label="TTS хурд"
              value={String(reader.ttsRate)}
              onChange={(e) => dispatch(setReader({ ttsRate: Number(e.target.value) }))}
            >
              <option value="0.8">0.8×</option>
              <option value="1">1×</option>
              <option value="1.2">1.2×</option>
              <option value="1.5">1.5×</option>
            </Select>
            <Button
              loading={upd.isLoading}
              onClick={() =>
                void updateMe({
                  fullName: name,
                  dailyGoal: { minutes, cards },
                  preferences: { readerTheme: reader.theme, fontSize: reader.fontSize, lineHeight: reader.lineHeight, animations, ttsRate: reader.ttsRate }
                })
                  .unwrap()
                  .then(() => toast('success', 'Хадгаллаа'))
                  .catch((e) => toast('error', errorMessage(e)))
              }
            >
              Хадгалах
            </Button>
          </Card>
          <Card className="space-y-3">
            <h2 className="font-semibold">Нууц үг солих</h2>
            <Input label="Одоогийн" type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            <Input label="Шинэ" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            <Button
              loading={pw.isLoading}
              onClick={() =>
                void changePw({ currentPassword: curPw, newPassword: newPw })
                  .unwrap()
                  .then(() => {
                    setCurPw('');
                    setNewPw('');
                    toast('success', 'Нууц үг солигдлоо');
                  })
                  .catch((e) => toast('error', errorMessage(e)))
              }
            >
              Солих
            </Button>
          </Card>
        </>
      ) : (
        <Card className="text-center">
          <p className="mb-3 text-sm text-ink-muted">Профайл тохиргоо хадгалахын тулд нэвтэрнэ үү.</p>
          <LinkButton to="/login">Нэвтрэх</LinkButton>
        </Card>
      )}
    </div>
  );
}
