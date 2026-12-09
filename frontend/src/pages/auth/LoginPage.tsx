import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useLoginMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { useAppDispatch } from '@/store';
import { setSession } from '@/store/authSlice';

const schema = z.object({
  email: z.string().email('Имэйл хаяг буруу'),
  password: z.string().min(1, 'Нууц үгээ оруулна уу')
});

type Form = z.infer<typeof schema>;

export default function LoginPage() {
  useDocumentTitle('Нэвтрэх');
  const [params] = useSearchParams();
  const next = params.get('next') || '/dashboard';
  const nav = useNavigate();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const res = await login(values).unwrap();
      dispatch(setSession(res));
      toast('success', `Сайн байна уу, ${res.user.fullName}!`);
      nav(next.startsWith('/') ? next : '/dashboard', { replace: true });
    } catch (e) {
      toast('error', errorMessage(e, 'Нэвтрэхэд алдаа гарлаа'));
    }
  });

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Нэвтрэх" subtitle="Бүртгэлтэй хэрэглэгчээр нэвтэрнэ үү." />
      <Card>
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <Input label="Имэйл" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input label="Нууц үг" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <Button type="submit" block loading={isLoading}>
            Нэвтрэх
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-ink-muted">
          Бүртгэлгүй юу?{' '}
          <Link to="/register" className="font-medium text-secondary hover:underline">
            Бүртгүүлэх
          </Link>
        </p>
      </Card>
    </div>
  );
}
