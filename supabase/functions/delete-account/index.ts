// ログイン中の本人のアカウントとデータを消す。
// 対象は、検証済みのログイン情報から決める。リクエスト本文の値は使わない。
import { withSupabase } from 'npm:@supabase/server@1.10.0';

type StoredFile = { bucket: string; path: string };

const REMOVE_BATCH = 100;

function fail(step: string, error: { message: string }) {
  console.error(`[delete-account] ${step}:`, error.message);
  return Response.json({ status: 'error' }, { status: 500 });
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ status: 'method_not_allowed' }, { status: 405 });
    }
    const userId = ctx.userClaims?.id;
    if (!userId) return Response.json({ status: 'unauthorized' }, { status: 401 });

    const admin = ctx.supabaseAdmin;

    const { data, error } = await admin.rpc('delete_account_data', { p_user_id: userId });
    if (error) return fail('データの削除', error);
    if (data.status === 'pending_applications') {
      return Response.json({ status: data.status, count: data.count }, { status: 409 });
    }

    const pathsByBucket = new Map<string, string[]>();
    for (const { bucket, path } of data.files as StoredFile[]) {
      pathsByBucket.set(bucket, [...(pathsByBucket.get(bucket) ?? []), path]);
    }
    for (const [bucket, paths] of pathsByBucket) {
      for (let i = 0; i < paths.length; i += REMOVE_BATCH) {
        const batch = paths.slice(i, i + REMOVE_BATCH);
        const { error: removeError } = await admin.storage.from(bucket).remove(batch);
        if (removeError) return fail(`写真の削除 ${bucket} ${batch.join(', ')}`, removeError);
      }
    }

    // 最後に消す。ここまでで失敗しても、本人がログインしてやり直せる
    const { error: userError } = await admin.auth.admin.deleteUser(userId);
    if (userError) return fail('アカウントの削除', userError);

    return Response.json({ status: 'deleted' });
  }),
};
