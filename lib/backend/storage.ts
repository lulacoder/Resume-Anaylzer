import type { SupabaseClient } from '@supabase/supabase-js';
import { BackendError } from '../../backend/execute.mjs';
import type { Publish } from './gemini';

interface Query {
  table: string;
  columns: string;
  id: string;
  order: string;
  limit: number;
}
interface Write {
  table: string;
  values: Record<string, unknown>;
  version?: number;
}

export function storage(client: SupabaseClient, userId: string, publish: Publish) {
  let path: string | undefined;
  let resumeId: string | undefined;
  let committed = false;

  async function read({ table, id, columns, order, limit }: Query) {
    let query = client.from(table).select(columns).eq('user_id', userId);
    if (id) query = query.eq(table === 'resumes' || table === 'analyses' ? 'id' : 'analysis_id', id);
    if (order) query = query.order(order, { ascending: false });
    const { data, error } = await query.limit(limit);
    if (error) throw new BackendError(503, 'Could not load saved data.');
    return table === 'analysis_chat_messages' ? data.reverse() : data;
  }

  async function save({ table, values, version }: Write) {
    const row = { ...values, user_id: userId, ...(version ? { version_number: version } : {}) };
    const db = client.from(table);
    const query = table === 'analysis_coach_profiles' || table === 'analysis_chat_sessions'
      ? db.upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'analysis_id,user_id' })
      : db.insert(row);
    const columns = table === 'resumes' ? 'id' : '*';
    const { data, error } = await query.select(columns).single();
    if (error?.code === '23505') throw new BackendError(409, 'Version already exists.');
    if (error || !data) throw new BackendError(503, 'Could not save data. Please retry.');
    if (table === 'resumes') resumeId = data.id;
    if (table === 'analyses') committed = true;
    return data;
  }

  async function upload(file: File) {
    publish({ type: 'stage', stage: 'uploading' });
    const name = file.name.replace(/[^a-zA-Z0-9.-]/g, '_').slice(-180) || 'resume.pdf';
    const key = userId + '/' + crypto.randomUUID() + '_' + name;
    const { error } = await client.storage.from('resumes').upload(key, file, { contentType: 'application/pdf' });
    if (error) throw new BackendError(503, 'Could not store the resume.');
    path = key;
    publish({ type: 'stage', stage: 'saving' });
    return { path, name };
  }

  async function cleanup() {
    if (committed || !path) return;
    if (resumeId) {
      // A lost insert response may hide a committed analysis. Avoid deleting it via cascade.
      const { data, error } = await client.from('analyses').select('id')
        .eq('user_id', userId).eq('resume_id', resumeId).limit(1);
      if (error || data.length) return;
      const deletion = await client.from('resumes').delete().eq('id', resumeId).eq('user_id', userId);
      if (deletion.error) return;
    }
    const { error } = await client.storage.from('resumes').remove([path]);
    if (error) console.error('Resume cleanup failed');
  }
  return { read, save, upload, cleanup };
}
