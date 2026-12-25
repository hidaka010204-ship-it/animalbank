-- アカウント削除用の関数。Edge Function「delete-account」だけが呼び出す。
-- 1回の呼び出しがひとつのトランザクションなので、途中で失敗したら何も消えない。

-- 通報は内容を残して通報者だけを消すため、NULL を許可する
alter table public.reports alter column reporter_id drop not null;

create or replace function public.delete_account_data(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pending   integer;
  v_animals   text[];
  v_posts     text[];
  v_files     jsonb;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;

  -- 処理中に新しい申請が入らないよう、本人の動物をロックする
  perform 1 from public.animals where user_id = p_user_id for update;

  -- 他の人からの返事待ちの申請があれば、何も消さずに止める
  select count(*) into v_pending
  from public.adoptions ad
  join public.animals an on an.id::text = ad.animal_id -- adoptions.animal_id は text 型
  where an.user_id = p_user_id
    and ad.status = 'pending'
    and ad.user_id is distinct from p_user_id;

  if v_pending > 0 then
    return jsonb_build_object('status', 'pending_applications', 'count', v_pending);
  end if;

  select coalesce(array_agg(id::text), '{}') into v_animals
  from public.animals where user_id = p_user_id;
  select coalesce(array_agg(id::text), '{}') into v_posts
  from public.posts where user_id = p_user_id;

  -- 消すファイル: 本人がアップロードしたもの(owner_id は Supabase が記録する)と、
  -- 本人の投稿・動物のフォルダにあるもの
  select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket_id, 'path', name)), '[]'::jsonb)
  into v_files
  from storage.objects
  where (bucket_id in ('post-images', 'animal-images', 'profile-images')
         and owner_id = p_user_id::text)
     or (bucket_id = 'post-images'   and split_part(name, '/', 1) = any (v_posts))
     or (bucket_id = 'animal-images' and split_part(name, '/', 1) = any (v_animals));

  delete from public.adoptions
  where user_id = p_user_id
     or animal_id = any (v_animals);
  -- 今のアプリは使っていないが、本番にあって animals と利用者を参照している表
  delete from public.adoption_requests where animal_id::text = any (v_animals);
  delete from public.applications where user_id = p_user_id or animal_id::text = any (v_animals);
  delete from public.favorites    where user_id = p_user_id or animal_id::text = any (v_animals);
  delete from public.animals       where user_id = p_user_id;
  delete from public.posts         where user_id = p_user_id;
  delete from public.notifications where user_id = p_user_id;
  delete from public.profiles      where id = p_user_id;
  update public.reports set reporter_id = null where reporter_id = p_user_id;

  return jsonb_build_object('status', 'deleted', 'files', v_files);
end;
$$;

-- アプリの利用者が直接呼べないようにする。呼べると他人のデータを消せてしまう
revoke all on function public.delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_account_data(uuid) to service_role;
