import { zodResolver } from '@hookform/resolvers/zod';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
} from '@clinifotos/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from './auth-context';
import { AuthLayout } from './auth-layout';

const linkClass = 'font-medium text-brand-600 hover:underline';

export function LoginPage() {
  const { login } = useAuth();
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await login(values);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout title="Bem-vindo de volta" subtitle="Acesse o prontuário visual da sua clínica.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus {...form.register('email')} />
        </Field>
        <Field label="Senha" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...form.register('password')} />
        </Field>
        <Link to="/esqueci-senha" className={`${linkClass} -mt-1 self-end text-sm`}>
          Esqueci minha senha
        </Link>
        <Button type="submit" size="lg" loading={isSubmitting}>
          Entrar
        </Button>
        <p className="text-center text-sm text-midnight/60">
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className={linkClass}>
            Comece agora
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const form = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await registerAccount(values);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout title="Crie sua conta" subtitle="Comece grátis. Sem cartão de crédito.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Seu nome" error={errors.name?.message}>
          <Input autoComplete="name" autoFocus {...form.register('name')} />
        </Field>
        <Field label="Nome da clínica" error={errors.clinicName?.message}>
          <Input autoComplete="organization" {...form.register('clinicName')} />
        </Field>
        <Field label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field
          label="Senha"
          error={errors.password?.message}
          hint="Mínimo de 8 caracteres, com letras e números"
        >
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Checkbox
          label="Li e aceito os Termos de Uso e a Política de Privacidade."
          {...form.register('acceptTerms')}
        />
        {errors.acceptTerms && (
          <span className="-mt-2 text-xs text-red-600">{errors.acceptTerms.message}</span>
        )}
        <Button type="submit" size="lg" loading={isSubmitting}>
          Criar conta
        </Button>
        <p className="text-center text-sm text-midnight/60">
          Já tem conta?{' '}
          <Link to="/login" className={linkClass}>
            Entrar
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const form = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/forgot-password', values);
      setSent(true);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha.">
      {sent ? (
        <div className="rounded-2xl bg-brand-50 p-5 text-sm text-brand-800">
          Se o e-mail estiver cadastrado, você receberá o link em instantes.{' '}
          <Link to="/login" className={linkClass}>
            Voltar ao login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label="E-mail" error={form.formState.errors.email?.message}>
            <Input type="email" autoFocus {...form.register('email')} />
          </Field>
          <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
            Enviar link
          </Button>
          <Link to="/login" className={`${linkClass} text-center text-sm`}>
            Voltar ao login
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

const resetFormSchema = resetPasswordSchema
  .pick({ password: true })
  .extend({ confirm: z.string() })
  .refine((values) => values.password === values.confirm, {
    message: 'As senhas não conferem',
    path: ['confirm'],
  });

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const form = useForm<z.infer<typeof resetFormSchema>>({ resolver: zodResolver(resetFormSchema) });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ password }) => {
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), password });
      toast.success('Senha redefinida. Faça login com a nova senha.');
      navigate('/login');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout title="Nova senha">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Nova senha" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" autoFocus {...form.register('password')} />
        </Field>
        <Field label="Confirme a senha" error={errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting}>
          Salvar nova senha
        </Button>
      </form>
    </AuthLayout>
  );
}
