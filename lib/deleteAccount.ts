import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type DeleteAccountResult =
  | { status: 'deleted' }
  | { status: 'pending_applications'; count: number }
  | { status: 'error' };

export async function deleteAccount(): Promise<DeleteAccountResult> {
  const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (!error) return data?.status === 'deleted' ? { status: 'deleted' } : { status: 'error' };

  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null);
    if (body?.status === 'pending_applications') {
      return { status: 'pending_applications', count: Number(body.count) };
    }
  }
  console.error('[deleteAccount] エラー:', error);
  return { status: 'error' };
}
