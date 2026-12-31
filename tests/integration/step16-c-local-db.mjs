import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { handleRecruitments } from '../../backend/src/recruitments.ts';
import { handleOperations, pruneResolvedCases } from '../../backend/src/operations.ts';
import { handleSaved } from '../../backend/src/saved.ts';
import { submitReport } from '../../backend/src/reports.ts';
import { handleUserSearch } from '../../backend/src/search.ts';
import { handleNotifications } from '../../backend/src/notifications.ts';

const modulePath = process.argv[2];
if (!modulePath) throw new Error('Pass the absolute path to the installed PGlite dist/index.js.');
const { PGlite } = await import(pathToFileURL(modulePath));
const db = await PGlite.create();
try {
  await db.exec(`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      clerk_user_id text NOT NULL UNIQUE,
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    );
  `);
  const migrations = new URL('../../db/migrations/', import.meta.url);
  for (const file of (await readdir(migrations)).sort()) {
    if (file === '011_verify_posts.sql' || !file.endsWith('.sql')) continue;
    try {
      if (file === '037_remove_account_deletion_email.sql') {
        await db.exec(`
          WITH legacy AS (
            INSERT INTO account_deletion_requests(clerk_user_id,status)
            VALUES ('user_legacy','processing') RETURNING id
          )
          INSERT INTO account_deletion_jobs(request_id,user_id,email,phase)
          SELECT id,gen_random_uuid(),'legacy@example.invalid','notify' FROM legacy;
        `);
      }
      await db.exec(await readFile(new URL(file, migrations), 'utf8'));
    }
    catch (error) { throw new Error(file + ': ' + error.message); }
  }

  const query = (statement, ...values) => db.query(statement, values).then(result => result.rows);
  const sql = (parts, ...values) => {
    const statement = parts.map((part, i) => part + (i < values.length ? '$' + (i + 1) : '')).join('');
    return { statement, values, then(resolve, reject) { return query(statement, ...values).then(resolve, reject); } };
  };
  sql.transaction = queries => db.transaction(async transaction => {
    const results = [];
    for (const { statement, values } of queries) results.push((await transaction.query(statement, values)).rows);
    return results;
  });
  assert.deepEqual(await query("SELECT status,clerk_user_id FROM account_deletion_requests"), [
    { status: 'completed', clerk_user_id: null },
  ]);
  assert.deepEqual(await query("SELECT count(*)::integer AS count FROM account_deletion_jobs"), [{ count: 0 }]);
  assert.deepEqual(await query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema='public' AND table_name='account_deletion_jobs' AND column_name='email'
  `), []);

  const request = (path, method = 'GET', body) =>
    new Request('https://example.invalid' + path, { method, body: body ? JSON.stringify(body) : undefined });
  const operations = (path, user, operator = false, method, body) =>
    handleOperations(request(path, method, body), sql, {}, user, operator, {}, input => input.json());

  const rows = await query("INSERT INTO users(clerk_user_id) VALUES ('user_a'),('user_b'),('user_staff') RETURNING id");
  const [owner, follower, staff] = rows.map(row => row.id);
  await query("INSERT INTO profiles(user_id,display_name,visibility) VALUES ($1,'A','followers'),($2,'B','public'),($3,'Staff','public')", owner, follower, staff);
  await query("INSERT INTO follows(follower_id,followee_id,status,accepted_at) VALUES ($1,$2,'accepted',now())", follower, owner);
  await query("UPDATE profiles SET instruments=ARRAY['Piano'],region='大阪' WHERE user_id=$1", owner);
  const findOwner = async (viewer, filters = '') => {
    const response = await handleUserSearch(request('/users/search?q=A' + filters), sql, {}, viewer ?? undefined);
    assert.equal(response.status, 200);
    return (await response.json()).users.find(user => user.user_id === owner);
  };
  for (const viewer of [null, staff]) {
    const match = await findOwner(viewer);
    assert.deepEqual(match, { user_id: owner, display_name: 'A', instruments: [], region: null, restricted: true });
    assert.equal(await findOwner(viewer, '&instrument=Piano'), undefined);
    assert.equal(await findOwner(viewer, '&region=' + encodeURIComponent('大阪')), undefined);
  }
  assert.deepEqual((await findOwner(follower, '&instrument=Piano')).instruments, ['Piano']);

  const [{ id: recruitment }] = await query(`
    INSERT INTO recruitments(user_id,instruments,regions,level,purpose,description)
    VALUES ($1,ARRAY['Piano'],ARRAY['東京'],'問わない','アンサンブル','Fixture recruitment') RETURNING id
  `, owner);
  const path = '/recruitments/' + recruitment;
  const recruitmentStatus = async viewer => (await handleRecruitments(request(path), sql, viewer, {})).status;
  assert.equal(await recruitmentStatus(null), 404);
  assert.equal(await recruitmentStatus(staff), 404);
  assert.equal(await recruitmentStatus(follower), 200);
  assert.equal(await recruitmentStatus(owner), 200);
  await query("INSERT INTO public.saved_items(user_id,item_type,item_id) VALUES ($1,'recruitment',$2)", follower, recruitment);
  const saved = async () => (await (await handleSaved(request('/me/saved'), sql, follower, {})).json()).items;
  assert.equal((await saved()).length, 1);
  await query("UPDATE profiles SET visibility='private' WHERE user_id=$1", owner);
  assert.equal(await recruitmentStatus(follower), 404);
  assert.equal((await saved()).length, 0);
  assert.equal((await findOwner(follower)).restricted, true);
  assert.equal((await findOwner(owner)).region, '大阪');
  await query("UPDATE profiles SET visibility='followers' WHERE user_id=$1", owner);
  const reportedRecruitment = { targetType: 'recruitment', targetId: recruitment, reason: 'spam' };
  assert.equal((await submitReport(sql, staff, reportedRecruitment)).status, 404);
  const result = await submitReport(sql, follower, reportedRecruitment);
  assert.equal(result.status, 200);
  const reportPath = '/admin/reports/' + result.body.report.id;
  for (const route of ['/admin/access', '/admin/reports', '/admin/support', reportPath]) {
    assert.equal((await operations(route, follower)).status, 404);
  }
  const access = await operations('/admin/access', null, true);
  assert.deepEqual(await access.json(), { operator: true });
  assert.equal(access.headers.get('cache-control'), 'no-store');
  assert.equal((await operations('/admin/access', staff, true, 'POST')).status, 404);
  const reportList = await (await operations('/admin/reports', staff, true)).json();
  assert.equal(reportList.reports[0].reporter_name, 'B');
  assert.equal(reportList.reports[0].reported_name, 'A');
  assert.equal(reportList.reports[0].body, null);

  assert.equal((await operations(reportPath, follower)).status, 404);
  assert.equal((await operations(reportPath, staff, true, 'DELETE')).status, 404);
  for (const [action, expected] of [['hide', 404], ['restore', 200], ['suspend', 404], ['unsuspend', 200], ['no_action', 200]]) {
    assert.equal((await operations(reportPath + '/actions', staff, true, 'POST', { action, reason: 'fixture' })).status, 200);
    assert.equal(await recruitmentStatus(follower), expected);
    if (action === 'suspend') assert.equal(await findOwner(follower), undefined);
  }
  assert.equal((await (await operations('/admin/reports?status=pending', staff, true)).json()).reports.length, 0);
  assert.equal((await (await operations('/admin/reports?status=no_action', staff, true)).json()).reports.length, 1);
  assert.equal((await operations(reportPath, staff, true, 'DELETE')).status, 200);

  const response = await operations('/me/support', follower, false, 'POST', { category: 'bug', body: 'question' });
  assert.equal(response.status, 201);
  const { thread } = await response.json();
  const personal = '/me/support/' + thread.id;
  const staffPath = '/admin/support/' + thread.id;
  assert.equal((await operations(personal, staff)).status, 404);
  assert.equal((await operations(staffPath, staff)).status, 404);
  const { threads } = await (await operations('/admin/support', staff, true)).json();
  assert.equal(threads[0].requester_name, 'B');
  assert.equal(threads[0].requester_id, follower);
  assert.equal(threads[0].preview, 'question');
  const adminDetail = await (await operations(staffPath, staff, true)).json();
  assert.equal(adminDetail.thread.requester_name, 'B');
  assert.equal(adminDetail.thread.messages[0].body, 'question');
  assert.equal((await operations(staffPath + '/messages', staff, true, 'POST', { body: 'reply' })).status, 201);
  const noticePath = '/me/notifications';
  const notices = async user =>
    (await (await handleNotifications(request(noticePath), sql, user, {})).json()).notifications;
  const [supportNotice] = (await notices(follower)).filter(item => item.type === 'support_reply');
  assert.equal(supportNotice.supportThreadId, thread.id);
  assert.equal(supportNotice.actorId, null);
  assert.doesNotMatch(JSON.stringify(supportNotice), /"body"/);
  assert.ok(!(await notices(owner)).some(item => item.type === 'support_reply'));
  assert.equal((await handleNotifications(request(noticePath + '/' + supportNotice.id + '/read', 'POST'), sql, owner, {})).status, 404);
  const afterReply = await (await operations('/me/support', follower)).json();
  assert.equal(afterReply.threads[0].preview, 'reply');
  assert.equal(afterReply.threads[0].requester_id, null);
  const history = await (await operations(personal, follower)).json();
  assert.deepEqual(history.thread.messages.map(message => message.staff), [false, true]);
  assert.equal((await operations(staffPath + '/close', staff, true, 'POST')).status, 200);
  assert.equal((await (await operations('/admin/support?status=open', staff, true)).json()).threads.length, 0);
  assert.equal((await (await operations('/admin/support?status=closed', staff, true)).json()).threads.length, 1);
  assert.equal((await operations(personal + '/messages', follower, false, 'POST', { body: 'late' })).status, 404);
  await query("UPDATE public.support_threads SET closed_at=now()-interval '1 year 1 day' WHERE id=$1", thread.id);
  await pruneResolvedCases(sql);
  assert.equal((await operations(personal, follower)).status, 404);
  assert.ok(!(await notices(follower)).some(item => item.id === supportNotice.id));

  const [{ id: conversation }] = await query(
    'INSERT INTO conversations(user_a_id,user_b_id) VALUES ($1,$2) RETURNING id', ...[owner, follower].sort(),
  );
  const [{ id: message }] = await query(
    "INSERT INTO direct_messages(conversation_id,sender_id,body) VALUES ($1,$2,'remove'),($1,$3,'retain') RETURNING id",
    conversation, owner, follower,
  );
  const reportedMessage = { targetType: 'message', targetId: message, reason: 'spam' };
  assert.equal((await submitReport(sql, staff, reportedMessage)).status, 404);
  const dm = await submitReport(sql, follower, reportedMessage);
  const detail = await (await operations('/admin/reports/' + dm.body.report.id, staff, true)).json();
  assert.equal(detail.report.body, 'remove');
  assert.equal(detail.report.reporter_name, 'B');
  assert.equal(detail.report.reported_name, 'A');
  assert.equal(detail.report.reporter_profile_id, follower);
  assert.equal(detail.report.reported_profile_id, owner);
  assert.doesNotMatch(JSON.stringify(detail), /retain/);

  await query('SELECT public.block_user($1,$2)', owner, follower);
  assert.equal(await findOwner(follower), undefined);
  assert.equal(await findOwner(null) !== undefined, true);
  assert.equal(await recruitmentStatus(follower), 404);
  await assert.rejects(query(
    "INSERT INTO direct_messages(conversation_id,sender_id,body) VALUES ($1,$2,'blocked')", conversation, follower,
  ), /interaction_unavailable/);
  const objectKey = `users/${owner}/media/test-audio`;
  const otherObjectKey = `users/${follower}/media/keep-audio`;
  const objects = new Set([objectKey, otherObjectKey, `avatars/${owner}.jpg`]);
  await query(
    "INSERT INTO public.media(user_id,object_key,media_type,mime_type,size_bytes) VALUES ($1,$2,'audio','audio/mp4',100)",
    owner, objectKey,
  );
  let clerkDeletes = 0;
  let failStorageOnce = true;
  const env = {
    ACCOUNT_DELETION_ENABLED: 'true',
    CLERK_SECRET_KEY: 'sk_test_fixture',
    MEDIA_BUCKET: {
      delete: async key => {
        if (failStorageOnce) {
          failStorageOnce = false;
          throw new Error('mock temporary storage failure');
        }
        objects.delete(key);
      },
      list: async ({ prefix }) => ({
        objects: [...objects].filter(key => key.startsWith(prefix)).map(key => ({ key })),
        truncated: false,
      }),
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (resource, options) => {
    const request = new Request(resource, options);
    assert.equal(request.method, 'DELETE');
    assert.equal(new URL(request.url).pathname, '/v1/users/user_a');
    clerkDeletes++;
    return clerkDeletes === 1
      ? Response.json({ id: 'user_a', deleted: true, object: 'user' })
      : Response.json({ errors: [{ code: 'resource_not_found', message: 'User not found' }] }, { status: 404 });
  };
  try {
    const { getAccountDeletionReceipt, processAccountDeletions, requestAccountDeletion } = await import('../../backend/src/account-deletion.ts');
    const session = { clerkId: 'user_a', factorAge: [0] };
    assert.equal((await requestAccountDeletion(sql, env, session, false, {})).status, 400);
    assert.equal((await requestAccountDeletion(sql, env, { ...session, factorAge: [6] }, true, {})).status, 403);
    const accepted = await requestAccountDeletion(sql, env, session, true, {});
    assert.equal(accepted.status, 202);
    const { request: { id: queueId } } = await accepted.json();
    const duplicate = await requestAccountDeletion(sql, env, session, true, {});
    assert.equal((await duplicate.json()).request.id, queueId);
    const receipt = await getAccountDeletionReceipt(sql, 'user_a', {});
    assert.equal(receipt.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await receipt.json(), { request: { id: queueId, status: 'requested' } });
    assert.deepEqual(await (await getAccountDeletionReceipt(sql, 'user_b', {})).json(), { request: null });
    let failFinishOnce = true;
    const workerSql = (parts, ...values) => {
      if (failFinishOnce && parts[0].includes('finish_account_deletion_data')) {
        failFinishOnce = false;
        return Promise.reject(new Error('mock temporary database failure'));
      }
      return sql(parts, ...values);
    };
    const runDue = async () => {
      await query("UPDATE account_deletion_jobs SET next_run_at=now() WHERE request_id=$1", queueId);
      await processAccountDeletions(workerSql, env);
    };
    const progress = async () => (await query(
      'SELECT r.status,j.phase FROM account_deletion_requests r LEFT JOIN account_deletion_jobs j ON j.request_id=r.id WHERE r.id=$1',
      queueId,
    ))[0];
    await processAccountDeletions(sql, env);
    assert.deepEqual(await progress(), { status: 'requested', phase: 'storage' });
    await runDue();
    assert.deepEqual(await progress(), { status: 'processing', phase: 'storage' });
    assert.equal(clerkDeletes, 0);
    await runDue();
    assert.deepEqual(objects, new Set([otherObjectKey]));
    assert.deepEqual(await progress(), { status: 'processing', phase: 'verify_storage' });
    await runDue();
    assert.deepEqual(await progress(), { status: 'processing', phase: 'account' });
    await runDue();
    assert.deepEqual(await progress(), { status: 'processing', phase: 'account' });
    assert.equal(clerkDeletes, 1);
    await runDue();
    assert.deepEqual(await progress(), { status: 'completed', phase: null });
    assert.equal(clerkDeletes, 2);
    await processAccountDeletions(sql, env);
    assert.equal(clerkDeletes, 2);
    assert.equal((await query("SELECT count(*)::integer AS count FROM account_deletion_token_blocks WHERE clerk_user_id='user_a'"))[0].count, 1);
    assert.deepEqual(await query('SELECT clerk_user_id FROM account_deletion_requests WHERE id=$1', queueId), [{ clerk_user_id: null }]);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal((await query('SELECT id FROM users WHERE id=$1', owner)).length, 0);
  assert.deepEqual(await query('SELECT body FROM direct_messages WHERE conversation_id=$1', conversation), [{ body: 'retain' }]);
  console.log('STEP16-C database, recruitment, moderation, support, blocking and account deletion checks passed.');
} finally { await db.close(); }
