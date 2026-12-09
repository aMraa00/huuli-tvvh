import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useRegisterMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { useAppDispatch } from '@/store';
import { setSession } from '@/store/authSlice';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Нэр хамгийн багадаа 2 тэмдэгт'),
  email: z.string().email('Имэйл хаяг буруу'),
  password: z
    .string()
    .min(8, 'Хамгийн багадаа 8 тэмдэгт')
    .regex(/[A-Za-zА-Яа-яӨөҮүЁё]/, 'Үсэг орсон байх ёстой')
    .regex(/\d/, 'Тоо орсон байх ёстой')
});

type Form = z.infer<typeof schema>;

export default function RegisterPage() {
  useDocumentTitle('Бүртгүүлэх');
  const nav = useNavigate();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const res = await registerUser(values).unwrap();
      dispatch(setSession(res));
      toast('success', 'Бүртгэл амжилттай!');
      nav('/dashboard', { replace: true });
    } catch (e) {
      toast('error', errorMessage(e, 'Бүртгүүлэхэд алдаа гарлаа'));
    }
  });

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Бүртгүүлэх" subtitle="Явц, тэмдэглэл, SRS, шалгалтын түүх хадгалагдана." />
      <Card>
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <Input label="Нэр" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Имэйл" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input
            label="Нууц үг"
            type="password"
            autoComplete="new-password"
            hint="8+ тэмдэгт, үсэг болон тоо"
            error={errors.password?.message}
            {...register('password')}
          />
          <Button type="submit" block loading={isLoading}>
            Бүртгүүлэх
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-ink-muted">
          Аль хэдийн бүртгэлтэй юу?{' '}
          <Link to="/login" className="font-medium text-secondary hover:underline">
            Нэвтрэх
          </Link>
        </p>
      </Card>
    </div>
  );
}
