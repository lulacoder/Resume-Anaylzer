'use client';

import { useState, type FormEvent } from 'react';
import { authenticate } from '@/lib/authenticate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function PasswordPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    setBusy(true);
    try {
      await authenticate({ action: 'password', password });
      window.location.replace('/dashboard');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not update your password.');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-6">
      <form onSubmit={submit} className="w-full space-y-5 rounded-2xl border bg-card p-8 shadow-sm">
        <h1 className="font-display text-3xl">Reset your password</h1>
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={6} required />
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button type="submit" disabled={busy}>Save password</Button>
      </form>
    </main>
  );
}
