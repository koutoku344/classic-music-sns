import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
test('STEP15 DM empty state follows the unified profile-first flow',()=>{
 const src=read('features/sonolii/screens/Messages.tsx');
 assert.match(src,/相手のプロフィールからメッセージを始められます/);
 assert.doesNotMatch(src,/募集の承認後に開始できます/);
 assert.match(src,/一致する会話がありません/);
 assert.match(src,/!error&&visible\.length===0/);
});
test('STEP15 review lists release-blocking mock data rather than silently approving it',()=>{
 const doc=read('docs/step15-ui-quality-review.md');
 assert.match(doc,/MyPage\.tsx/);
 assert.match(doc,/モック/);
 assert.match(doc,/iPhone Safari/);
 assert.match(doc,/Android Chrome/);
});

test('STEP15 MyPage avoids fabricated social, trophy, premium and recruitment data',()=>{
 const src=read('features/sonolii/screens/MyPage.tsx');
 assert.doesNotMatch(src,/from '\.\.\/data'/);
 assert.doesNotMatch(src,/me\.followers|me\.following|me\.trophies/);
 assert.doesNotMatch(src,/20GB・長期保存/);
 assert.match(src,/listMyRecruitments/);
 assert.match(src,/recruitmentsCursor/);
 assert.match(src,/自分が作成した募集はありません/);
});

test('STEP15 own recruitment route is authenticated and scoped to the owner',()=>{
 const index=read('backend/src/index.ts');
 const api=read('backend/src/recruitments.ts');
 assert.match(index,/url.pathname === "\/me\/recruitments"/);
 assert.match(api,/if\(!userId\)return resp\(\{error:"unauthorized"\},401,headers\)/);
 assert.match(api,/WHERE r.user_id=\$\{userId\}::uuid/);
});

test('STEP15 requested copy updates and community header cleanup',()=>{
 const community=read('features/sonolii/screens/Community.tsx');
 assert.doesNotMatch(community,/投稿 \{posts.length\}件（取得済み）/);
 assert.match(community,/status === "open"/);
 const post=read('features/sonolii/screens/CreatePost.tsx');
 assert.match(post,/コメント受付/);
 assert.doesNotMatch(post,/コメント受付（将来の交流機能用）/);
 const recruiting=read('features/sonolii/screens/CreateRecruitment.tsx');
 assert.match(recruiting,/label="演奏曲目"/);
 assert.match(recruiting,/募集内容<textarea required/);
});

test('STEP15 practice monthly charts and repertoire counters',()=>{
 const practice=read('features/sonolii/screens/Practice.tsx');
 const donut=read('features/sonolii/components/PracticeDonut.tsx');
 const mypage=read('features/sonolii/screens/MyPage.tsx');
 assert.match(practice,/monthBounds\(\s*currentMonth\.year\s*,\s*currentMonth\.month\s*\)/);
 assert.match(practice,/view === 'date'/);
 assert.match(practice,/<PracticeDonut items=\{chartItems\}/);
 assert.match(donut,/conic-gradient/);
 assert.match(donut,/aria-label/);
 assert.match(mypage,/練習中 \{myRepertoire.filter/);
 assert.doesNotMatch(mypage,/取得済み投稿数/);
});

test('STEP15 post images support previous, next and touch swipe',()=>{
 const src=read('features/sonolii/components/PostMediaView.tsx');
 assert.match(src,/aria-label="前の画像"/);
 assert.match(src,/aria-label="次の画像"/);
 assert.match(src,/onTouchStart/);
 assert.match(src,/onTouchEnd/);
 assert.doesNotMatch(src,/shownImages\.map/);
});

test('STEP15 saved recording has no blank panel and offers posting',()=>{
 const src=read('features/sonolii/screens/Recording.tsx');
 assert.match(src,/!savedId && <div/);
 assert.match(src,/navigate\('createPost', \{ audioMediaId: savedId \}\)/);
 assert.match(src,/保存して終了/);
 assert.doesNotMatch(src,/録音だけ保存して終了/);
});
test('STEP15 community shows feedback totals and share actions',()=>{
 const api=read('backend/src/posts.ts');
 const community=read('features/sonolii/screens/Community.tsx');
 assert.match(api,/AS like_count/);
 assert.match(api,/AS comment_count/);
 assert.match(community,/post.like_count/);
 assert.match(community,/post.comment_count/);
 assert.match(community,/ContentActions/);
 assert.equal(api.match(/AS like_count/g)?.length, 2);
 assert.equal(api.match(/AS comment_count/g)?.length, 2);
});

test('STEP15 help and pricing do not advertise nonexistent paid features',()=>{
 const help=read('features/sonolii/screens/Help.tsx');
 const pay=read('features/sonolii/screens/Subscription.tsx');
 assert.match(help,/最大200MB/);
 assert.doesNotMatch(help,/月3件まで/);
 assert.match(pay,/有料プランは準備中/);
 assert.doesNotMatch(pay,/¥980|¥1,980|録音の品質分析/);
});

test('STEP15 saved items are authenticated and post visibility is enforced',()=>{
 const api=read('backend/src/saved.ts');
 const index=read('backend/src/index.ts');
 const sql=read('db/migrations/027_saved_items.sql');
 const ui=read('features/sonolii/screens/MyPage.tsx');
 assert.match(index,/isSavedRoute\(url.pathname\)/);
 assert.match(index,/handleSaved\(request, sql, userId, headers\)/);
 assert.match(api,/f.status='accepted'/);
 assert.match(api,/WHERE s.user_id=\$\{userId\}::uuid/);
 assert.match(api,/ON CONFLICT DO NOTHING/);
 assert.match(sql,/PRIMARY KEY\(user_id,item_type,item_id\)/);
 assert.match(ui,/保存済み/);
 assert.match(ui,/listSaved\(getToken\)/);
});

test('STEP15 second UI review: compact sticky controls, labels and profile tabs',()=>{
 const community=read('features/sonolii/screens/Community.tsx');
 const mypage=read('features/sonolii/screens/MyPage.tsx');
 const other=read('features/sonolii/screens/UserProfile.tsx');
 const rec=read('features/sonolii/screens/Recording.tsx');
 assert.match(community,/sticky top-16/);
 assert.match(community,/justify-between gap-2/);
 assert.doesNotMatch(mypage,/postKind|label: '全て'/);
 assert.doesNotMatch(mypage,/key: 'recruitments', label: '募集'/);
 assert.match(other,/contentKind/);
 assert.match(rec,/演奏として投稿する/);
 for(const path of ['Search.tsx','CreatePost.tsx','CreatePractice.tsx']){
  assert.doesNotMatch(read('features/sonolii/screens/'+path),/（任意）/);
 }
});

test('STEP15 profile settings link belongs to profile card and only performances and recruitments use square tiles on MyPage',()=>{
 const mine=read('features/sonolii/screens/MyPage.tsx');
 const visitor=read('features/sonolii/screens/UserProfile.tsx');
 const tile=read('features/sonolii/components/ProfileTile.tsx');
 const card=mine.indexOf('community-entry mb-5 animate-slide-up');
 const settings=mine.indexOf('アカウント設定 <ChevronRight');
 assert.ok(card>=0 && settings>card && settings<mine.indexOf('<TrophyPanel'));
 assert.match(mine,/ProfileTile key=\{post.id\}/);
 assert.match(mine,/ProfileTile key=\{r.id\}/);
 assert.match(mine,/grid grid-cols-3 [^"]*">[\s\S]*?myPosts\.map[\s\S]*?myRecruitments\.map/);
 assert.doesNotMatch(mine,/getAllPractices|myPracticeRecords|showPractice|practiceDetail|練習記録/);
 assert.match(visitor,/ProfileTile key=\{post.id\}/);
 assert.match(visitor,/ProfileTile key=\{r.id\}/);
 assert.match(tile,/aspect-square/);
});

test('STEP15 saved posts and recruitments share the three-column grid and open their details', () => {
  const mine = read('features/sonolii/screens/MyPage.tsx');
  const grid = mine.slice(mine.indexOf('grid grid-cols-3'), mine.indexOf('{showPosts && postsLoading'));
  assert.match(grid, /savedItems\.map[\s\S]*?<ProfileTile/);
  assert.match(grid, /kind=\{item.item_type === 'post' \? 'performance' : 'recruitment'\}/);
  assert.match(grid, /navigate\('postDetail', \{ id: item.item_id/);
  assert.match(grid, /navigate\('recruitmentDetail', \{ id: item.item_id/);
});

test('STEP15 share precedes save inside both community cards and detail screens', () => {
  const actions = read('features/sonolii/components/ContentActions.tsx');
  const community = read('features/sonolii/screens/Community.tsx');
  const card = read('features/sonolii/components/RecruitmentCard.tsx');
  const recruitment = read('features/sonolii/screens/RecruitmentDetail.tsx');
  assert.match(actions, /\{children\}\s*<ShareButton[^>]*\/>\s*<SaveButton/);
  assert.match(actions, /'\/posts\/' : '\/recruitments\/'/);
  assert.match(community, /<ContentActions kind="post" id=\{post.id\}/);
  assert.match(community, /actions=\{<ContentActions kind="recruitment" id=\{item.id\}/);
  assert.match(card, /<\/div>\s*\{actions && [\s\S]*?<\/article>/);
  assert.match(recruitment, /<ContentActions kind="recruitment" id=\{row.id\}/);
});

test('STEP15 post details show interactive like and comment counts before sharing', () => {
  const post = read('features/sonolii/screens/PostDetail.tsx');
  const feedback = read('features/sonolii/components/PostFeedback.tsx');
  assert.match(post, /initialCommentCount=\{post.comment_count \?\? 0\}/);
  assert.doesNotMatch(post, /<SaveButton/);
  const row = feedback.slice(feedback.indexOf('<ContentActions'), feedback.indexOf('</ContentActions>'));
  assert.match(row, /togglePostLike\(\)[\s\S]*?<Heart size=\{16\}[\s\S]*?<MessageCircle size=\{16\} \/>\{commentCount\}/);
  assert.match(row, /commentsRef.current/);
  assert.match(feedback, /setCommentCount\(count => count \+ 1\)/);
  assert.match(feedback, /setCommentCount\(count => Math.max\(0, count - 1\)\)/);
});

test('STEP15 community hides application counts and keeps the link to recruitment details', () => {
  const community = read('features/sonolii/screens/Community.tsx');
  const card = read('features/sonolii/components/RecruitmentCard.tsx');
  const detail = read('features/sonolii/screens/RecruitmentDetail.tsx');
  assert.match(community, /<RecruitmentCard\s+[^>]*showCounts=\{false\}[\s\S]*?navigate\('recruitmentDetail', \{ id: item.id \}\)/);
  assert.match(card, /showCounts = true/);
  assert.match(card, /showCounts && \([\s\S]*?r\.applicants[\s\S]*?r\.instrument_counts[\s\S]*?\n  \)\}/);
  assert.match(detail, /row\.applicants/);
  assert.match(detail, /row\.instrument_counts/);
});

test('STEP15-E avatar writes use the authenticated id and reads respect profile visibility', () => {
  const api = read('backend/src/index.ts');
  const avatar = read('backend/src/avatar.ts');
  assert.match(api, /writeAvatar\(request, env.MEDIA_BUCKET, userId, headers\)/);
  assert.match(api, /readAvatar\(env.MEDIA_BUCKET, String\(row.user_id\), canSee, headers\)/);
  assert.match(avatar, /canSee \? await bucket.get/);
  assert.match(avatar, /private, no-store/);
  assert.match(avatar, /bucket.delete\(key\(userId\)\)/);
  assert.match(avatar, /bucket.put\(key\(userId\)/);
});

test('STEP15-E avatar editing is separate from profile updates and reflects saved visibility', () => {
  const settings = read('features/sonolii/screens/AccountSettings.tsx');
  const editor = read('features/sonolii/components/ProfileImageEditor.tsx');
  assert.match(settings, /savedVisibility !== visibility/);
  assert.match(editor, /disabled=\{busy \|\| visibilityPending\}/);
  assert.match(editor, /canvas.width = canvas.height = 384/);
  assert.match(editor, /画像を変更/);
  assert.match(editor, /method: 'PUT'/);
  assert.doesNotMatch(editor, /画像を削除|DELETE|画像を選択['<]/);
  assert.match(editor, /画像を保存/);
  assert.doesNotMatch(settings, /画像変更は準備中/);
});

test('STEP15-E profile images appear on profiles, posts, comments, recruitment and DM screens', () => {
  for (const name of ['MyPage', 'UserProfile', 'Community', 'PostDetail', 'RecruitmentDetail', 'Search', 'Notifications', 'Messages', 'Conversation']) {
    assert.match(read('features/sonolii/screens/' + name + '.tsx'), /<ProfileImage userId=/);
  }
  assert.match(read('features/sonolii/components/PostFeedback.tsx'), /!deleted && .*<ProfileImage/);
  assert.match(read('features/sonolii/components/RecruitmentCard.tsx'), /<ProfileImage userId=\{r.user_id\}/);
  assert.match(read('backend/src/messages.ts'), /pr.user_id AS partner_id/);
});

test('STEP15-F profile grids and saved performances supply media to the same tile', () => {
  const mine = read('features/sonolii/screens/MyPage.tsx');
  const visitor = read('features/sonolii/screens/UserProfile.tsx');
  for (const screen of [mine, visitor]) {
    assert.match(screen, /<ProfileTile key=\{post.id\}[^>]*postId=\{post.id\} media=\{post.media\}/);
  }
  assert.match(mine, /media=\{item.media\}/);
  const saved = read('backend/src/saved.ts');
  assert.match(saved, /pm.post_id=p.id AND m.upload_status='ready' AND m.deleted_at IS NULL/);
  assert.doesNotMatch(saved, /object_key|readUrl/);
});

test('STEP15-F covers use the first ordered image and the private post media reader', () => {
  const tile = read('features/sonolii/components/ProfileTile.tsx');
  assert.match(tile, /media_type === 'image'[\s\S]*a.display_order - b.display_order/);
  assert.match(tile, /imageId=\{images\[0\].id\}/);
  assert.match(tile, /postMediaReadUrl\(postId, imageId, getToken\)/);
  assert.match(tile, /IntersectionObserver/);
  assert.match(tile, /onError=\{\(\) => \{ setReady\(false\)/);
});

test('STEP15-G checks each category at and immediately below every monthly minimum', async () => {
  const { calculateTrophies, thresholds } = await import('../../backend/src/trophies.ts');
  const ranks = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
  for (const [type, limits] of Object.entries(thresholds)) {
    for (const [i, minimum] of limits.entries()) {
      const award = value => calculateTrophies({ expression: 0, exploration: 0, connection: 0, [type]: value })
        .find(item => item.type === type);
      const item = award(minimum);
      assert.equal(item.rank, ranks[i]);
      assert.equal(item.progress.percent, i === 4 ? 100 : 0);
      assert.equal(item.progress.nextRank, ranks[i + 1] ?? null);
      if (i) {
        const previous = award(minimum - 1);
        assert.equal(previous.rank, ranks[i - 1]);
        assert.equal(previous.progress.remaining, 1);
        assert.ok(previous.progress.percent < 100);
      }
    }
  }
});

test('STEP15-G progress is relative to the current level, capped at MAX', async () => {
  const { calculateTrophies } = await import('../../backend/src/trophies.ts');
  const awards = calculateTrophies({ expression: 1, exploration: 540, connection: 35 }, '2026-12');
  assert.deepEqual(awards.map(item => item.progress.percent), [50, 50, 50]);
  assert.deepEqual(awards.map(item => item.progress.remaining), [1, 360, 15]);
  const max = calculateTrophies({ expression: 25, exploration: 5000, connection: 101 });
  assert.ok(max.every(item => item.progress.percent === 100 && !item.progress.remaining && item.progress.target === null));
});

test('STEP15-G JST resets at midnight including rollover and leap years', async () => {
  const { japanMonth } = await import('../../backend/src/trophies.ts');
  assert.deepEqual(japanMonth(new Date('2026-12-31T14:59:59.999Z')), { start: '2026-12-01', end: '2027-01-01' });
  assert.deepEqual(japanMonth(new Date('2026-12-31T15:00:00Z')), { start: '2027-01-01', end: '2027-02-01' });
  assert.deepEqual(japanMonth(new Date('2028-02-29T13:00:00Z')), { start: '2028-02-01', end: '2028-03-01' });
});

test('STEP15-G representative badge only contains highest rank and tied categories', async () => {
  const { calculateTrophies, bestTrophy } = await import('../../backend/src/trophies.ts');
  const badge = (expression, exploration, connection) =>
    bestTrophy(calculateTrophies({ expression, exploration, connection }));
  assert.equal(bestTrophy(undefined), undefined);
  assert.deepEqual(badge(0, 0, 0), { rank: 'bronze', types: ['expression', 'exploration', 'connection'] });
  assert.deepEqual(badge(2, 0, 0), { rank: 'silver', types: ['expression'] });
  assert.deepEqual(badge(3, 900, 20), { rank: 'gold', types: ['exploration', 'connection'] });
  assert.deepEqual(badge(20, 2000, 50), { rank: 'diamond', types: ['expression'] });
});

test('STEP15-G queries current audio, practice minutes and outgoing post likes in one batch', async () => {
  const { loadTrophies } = await import('../../backend/src/trophies.ts');
  let calls = 0;
  const sql = async (parts, ids, ...bounds) => {
    calls++;
    assert.deepEqual(JSON.parse(ids), ['a', 'b']);
    assert.deepEqual(bounds, ['2026-12-01','2027-01-01','2026-12-01T00:00:00+09:00','2027-01-01T00:00:00+09:00']);
    const query = parts.join('?');
    assert.match(query, /m.media_type = 'audio'/);
    assert.match(query, /m.upload_status = 'ready' AND m.deleted_at IS NULL/);
    assert.match(query, /SUM\(r.duration_minutes\)/);
    assert.match(query, /r.practice_date >= b.first_day AND r.practice_date < b.next_month/);
    assert.match(query, /public.post_likes l JOIN authors a ON a.id = l.user_id/);
    assert.match(query, /l.user_id <> p.user_id/);
    assert.doesNotMatch(query, /post_comments|user_repertoire/);
    return [{ id: 'a', expression: 5, exploration: 2000, connection: 100 }];
  };
  assert.equal((await loadTrophies(sql, [])).size, 0);
  const result = await loadTrophies(sql, ['a', 'b', 'a'], new Date('2026-12-15'));
  assert.equal(calls, 1);
  assert.equal(result.has('b'), false);
  assert.deepEqual(result.get('a').map(a => a.rank), ['gold','platinum','diamond']);
  assert.equal(result.get('a')[0].progress.month, '2026-12');
});

test('STEP15-G public profile hides progress and restricted profiles have no trophies', () => {
  const api = read('backend/src/index.ts');
  const restricted = api.slice(api.indexOf('if (!canSee)'), api.indexOf('restricted: false'));
  assert.match(restricted, /restricted: true/);
  assert.doesNotMatch(restricted, /loadTrophies/);
  assert.match(api, /map\(\(\{ type, rank \}\) => \(\{ type, rank \}\)\)/);
  assert.doesNotMatch(read('features/sonolii/screens/PostDetail.tsx'), /TrophyMark|post\.badge/);
});

test('STEP15-H community hides rank badges and the feed skips trophy aggregation', () => {
  const community = read('features/sonolii/screens/Community.tsx');
  assert.doesNotMatch(community, /TrophyMark|post\.badge/);
  assert.match(community, /ProfileImage userId=\{post.user_id\}/);
  assert.match(community, /<ContentActions kind="post"/);
  const posts = read('backend/src/posts.ts');
  assert.match(posts, /post: \{ .*badge: bestTrophy/);
  assert.doesNotMatch(posts.slice(posts.indexOf('const visible = rows.slice')), /loadTrophies/);
  for (const screen of ['MyPage', 'UserProfile']) {
    assert.match(read('features/sonolii/screens/' + screen + '.tsx'), /<TrophyPanel/);
  }
});

test('STEP15-H retry and empty states remain separate', () => {
  for (const screen of ['Community','AccountSettings','Notifications','MediaManager','Messages','MyPage']) {
    assert.match(read('features/sonolii/screens/' + screen + '.tsx'), /<LoadError message=/);
  }
  const community = read('features/sonolii/screens/Community.tsx');
  assert.match(community, /showPosts && error && <LoadError/);
  assert.match(community, /!recruitLoading && !recruitError && !recruitCursor/);
  assert.match(read('features/sonolii/screens/Notifications.tsx'), /!error && items.length === 0/);
  assert.match(read('features/sonolii/screens/Conversation.tsx'), /!loading&&!error&&messages.length===0/);
  assert.match(read('features/sonolii/screens/AccountSettings.tsx'), /loadError \|\| loading \|\| saving/);
});

test('STEP15-H network diagnostics are hidden and useful validation is preserved', async () => {
  const { userMessage } = await import('../../features/sonolii/lib/userMessage.ts');
  const fallback = '保存できませんでした。';
  for (const raw of ['メッセージAPIエラー（HTTP 500）', 'Error: internal_server_error', 'R2への保存に失敗しました', 'Backend APIへ接続できません。CORS設定を確認してください。']) {
    assert.doesNotMatch(userMessage(new Error(raw), fallback), /API|HTTP|R2|CORS|internal_server_error/);
  }
  assert.match(userMessage(new Error('HTTP 401'), fallback), /ログイン/);
  assert.match(userMessage(new Error('HTTP 429'), fallback), /待って/);
  assert.match(userMessage(new TypeError('Failed to fetch'), fallback), /接続/);
  const validation = 'この曲はすでに登録されています。';
  assert.equal(userMessage(new Error(validation), fallback), validation);
});

test('STEP15-I timestamp follows the live clock until playback ends', async () => {
  const { commentTime } = await import('../../features/sonolii/lib/commentTime.ts');
  const audio = { currentTime: 0, played: { length: 0 }, ended: false, paused: true };
  assert.equal(commentTime(null), null);
  assert.equal(commentTime(audio), null);
  audio.played.length = 1;
  audio.paused = false;
  assert.equal(commentTime(audio), 0);
  audio.currentTime = 12.8;
  assert.equal(commentTime(audio), 12);
  audio.paused = true;
  assert.equal(commentTime(audio), 12);
  assert.equal(commentTime(audio, 12), 11);
  audio.ended = true;
  assert.equal(commentTime(audio), null);
});

test('STEP15-I feed and detail share inline submission, overlay and cover', () => {
  const media = read('features/sonolii/components/PostMediaView.tsx');
  assert.doesNotMatch(media, /音声を再読み込み|この位置にコメント/);
  assert.match(media, /absolute inset-x-0 bottom-0[\s\S]*audioRef=/);
  for (const path of ['PostMediaView','ProfileTile']) {
    assert.match(read('features/sonolii/components/' + path + '.tsx'), /<DefaultPostCover/);
  }
  const detail = read('features/sonolii/components/PostFeedback.tsx');
  assert.match(detail, /target \? null : commentTime/);
  assert.match(detail, /replyTarget\?\.id === item.id[\s\S]*<CommentComposer reply/);
  assert.match(detail, /<CommentComposer disabled=[\s\S]*<ContentActions[\s\S]*roots.map/);
  assert.match(read('features/sonolii/screens/Community.tsx'), /<CommentComposer[\s\S]*commentTime[\s\S]*await createFeedbackComment[\s\S]*onComment\(\)/);
  assert.match(read('backend/src/feedback.ts'), /child.deleted_at IS NULL\) AS reply_count/);
});

test('STEP15-I storage moves to account settings and the posts tab shows performances and recruitments', () => {
  const mine = read('features/sonolii/screens/MyPage.tsx');
  assert.doesNotMatch(mine, /getMediaUsage|key: 'practice'/);
  assert.match(mine, /const showPosts = filter === 'posts'/);
  assert.match(mine, /const showRecruitments = filter === 'posts'/);
  assert.match(read('features/sonolii/screens/AccountSettings.tsx'), /getMediaUsage\(getToken\)[\s\S]*navigate\('mediaManager'\)/);
});

test('STEP15-I search, community and detail use the current media player props', () => {
  for (const name of ['components/PostSummary', 'screens/Community', 'screens/PostDetail']) {
    const source = read('features/sonolii/' + name + '.tsx');
    assert.match(source, /<PostMediaView\b/, name);
    assert.doesNotMatch(source, /\b(?:onTimestampComment|onOpenTimestamp|onAudioTimeChange)\b/, name);
  }
});

test('STEP15-I detail media and feedback have distinct keys stable across seeks', () => {
  const detail = read('features/sonolii/screens/PostDetail.tsx');
  for (const [component, prefix] of [['PostMediaView', 'media'], ['PostFeedback', 'feedback']]) {
    assert.equal(detail.split('<' + component).length - 1, 1, component);
    const props = detail.split('<' + component)[1].split('/>')[0];
    assert.ok(props.includes('key={`' + prefix + '-${post.id}`}'), component);
  }
});

test('STEP15-J filters stay in the accordion until applied and tags remove individual conditions', () => {
  const search = read('features/sonolii/screens/Search.tsx');
  assert.match(search, /aria-expanded=\{!!draft\} aria-controls="search-filters"/);
  assert.match(search, /value=\{draft\[key\]\}/);
  assert.match(search, /selectedPiece=\{draft.piece\}/);
  assert.match(search, /applyFilters\(draft\)/);
  assert.match(search, /setDraft\(emptyFilters\)/);
  assert.match(search, /removeFilter\(key\)/);
  assert.match(search, /<RecruitmentCard[\s\S]*?showCounts=\{false\}/);
  assert.doesNotMatch(search, /独自登録曲の横断検索/);
});

test('STEP15-J search and creation screens expand the picker in place', () => {
  for (const screen of ['Search', 'CreatePost', 'CreatePractice', 'CreateRecruitment']) {
    assert.match(read('features/sonolii/screens/' + screen + '.tsx'), /<PiecePicker\s+inline\b/, screen);
  }
  const picker = read('features/sonolii/components/PiecePicker.tsx');
  assert.match(picker, /aria-expanded=\{open\}/);
  assert.match(picker, /!inline && <div className="fixed inset-0/);
  assert.doesNotMatch(read('features/sonolii/screens/CreatePost.tsx'), /setPanel\('piece'\)/);
});

test('Piece picker puts catalog first and keeps registered pieces available even when empty', () => {
  const picker = read('features/sonolii/components/PiecePicker.tsx');
  assert.match(picker, /defaultLibraryMode = 'catalog'/);
  assert.match(picker, /registeredPieces !== undefined/);
  const buttons = [...picker.matchAll(/setLibraryMode\('([a-z]+)'\)[^>]*>\s*([^<]+)<\/button>/g)];
  assert.deepEqual(buttons.map(([, mode, label]) => [mode, label.trim()]), [
    ['catalog', '曲を探す'], ['owned', '登録した曲'],
  ]);
  assert.doesNotMatch(picker, /自分の曲/);
});

test('STEP15-K catalog groups by composer and searches composer and title together', async () => {
  const { groupPieces } = await import('../../features/sonolii/lib/pieceSearch.ts');
  const first = { composer: 'J.S. Bach', title: 'Partita No.2', id: '1' };
  const second = { composer: 'J.S. Bach', title: 'English Suite', id: '2' };
  const third = { composer: 'F. Chopin', title: 'Etude', id: '3' };
  const catalog = [first, third, second];
  const all = groupPieces(catalog, ' ');
  assert.deepEqual(all, [['J.S. Bach', [first, second]], ['F. Chopin', [third]]]);
  assert.deepEqual(groupPieces(catalog, 'bach'), [all[0]]);
  assert.equal(groupPieces(catalog, 'ＰＡＲＴＩＴＡ')[0][1][0], first);
  assert.deepEqual(groupPieces(catalog, ' Suite　BACH '), [['J.S. Bach', [second]]]);
  assert.deepEqual(groupPieces(catalog, 'chopin partita'), []);
});

test('STEP15-K all five screens use inline piece search without a search mode switch', () => {
  const picker = read('features/sonolii/components/PiecePicker.tsx');
  assert.match(picker, /作曲者・曲名で検索/);
  assert.doesNotMatch(picker, /作曲者から探す|曲名から探す|setSearchMode/);
  assert.match(picker, /setSelectedComposer\(visible \? null : composer\)/);
  for (const name of ['CreatePost', 'CreatePractice', 'CreateRecruitment', 'Search', 'Repertoire']) {
    assert.match(read('features/sonolii/screens/' + name + '.tsx'), /<PiecePicker inline/, name);
  }
});

test('STEP15-K post and practice share a single open section and protect active audio', () => {
  for (const name of ['CreatePost', 'CreatePractice']) {
    const source = read('features/sonolii/screens/' + name + '.tsx');
    assert.match(source, /expanded=\{picker === 'audio'\}/);
    assert.match(source, /expanded=\{picker === 'piece'\}/);
    assert.match(source, /<PiecePicker inline disabled=\{audioBusy(?: \|\| saving)?\}/);
  }
  const audio = read('features/sonolii/components/PracticeAudioPicker.tsx');
  assert.match(audio, /今すぐ録音[\s\S]*ファイルから選択[\s\S]*保存済み音声から選択/);
  assert.match(audio, /preparing \|\| recording \|\| uploading/);
  assert.match(audio, /onChange\(id\);[\s\S]*?onExpandedChange\(false\)/);
  assert.doesNotMatch(audio, /音声は非公開で保存されます/);
  assert.match(audio, /contextLabel === '投稿' [^}]+: '音声'/);
});

test('STEP15-L standalone marks are removed while required fields retain validation', () => {
  const screen = name => read('features/sonolii/screens/' + name + '.tsx');
  for (const name of ['CreateRecruitment', 'CreatePractice', 'AccountSettings']) {
    assert.doesNotMatch(screen(name), />※<|\s※"/, name);
  }
  assert.match(screen('CreatePractice'), /label="練習した曲"/);
  assert.match(screen('CreatePractice'), /id="practice-date" required/);
  assert.match(screen('CreatePractice'), /id="practice-minutes" required/);
  assert.match(screen('AccountSettings'), /id="profile-name" required/);
});

test('STEP15-M MyPage uses two named icon buttons and defaults to posts', () => {
  const page = read('features/sonolii/screens/MyPage.tsx');
  assert.match(page, /useViewState<'posts' \| 'saved'>\('filter', 'posts'\)/);
  assert.match(page, /label: '投稿', Icon: Grid3X3/);
  assert.match(page, /label: '保存済み', Icon: Bookmark/);
  assert.match(page, /title=\{label\} aria-label=\{label\}/);
  assert.match(page, /aria-pressed=\{filter === key\}/);
});

test('STEP15-M pulling down at the top reloads the messages page', async () => {
  const { canStartRefresh, isRefreshSwipe } = await import('../../features/sonolii/lib/messageSwipe.ts');
  assert.equal(canStartRefresh({ scrollTop: 200 }), false);
  assert.equal(canStartRefresh({ scrollTop: 0 }), true);
  assert.equal(canStartRefresh({ scrollTop: -20 }), true);
  const start = { clientX: 100, clientY: 250 };
  assert.equal(isRefreshSwipe(start, { clientX: 105, clientY: 150 }), false);
  assert.equal(isRefreshSwipe(start, { clientX: 100, clientY: 305 }), false);
  assert.equal(isRefreshSwipe(start, { clientX: 100, clientY: 350 }), true);
  assert.equal(isRefreshSwipe(start, { clientX: 230, clientY: 350 }), false);
  const messages = read('features/sonolii/screens/Messages.tsx');
  assert.doesNotMatch(messages, /RefreshCw|aria-label="再読み込み"/);
  assert.match(messages, /isRefreshSwipe\(origin,[\s\S]*window\.location\.reload\(\)/);
  assert.match(messages, /document.visibilityState === 'visible'/);
});

test('STEP15-P straight menu accents and separate double rules on community entries', () => {
  const feed = read('features/sonolii/screens/Community.tsx');
  const card = read('features/sonolii/components/RecruitmentCard.tsx');
  const css = read('app/globals.css');
  assert.match(feed, /aria-pressed=\{filter === item\} className="community-filter"/);
  assert.match(feed, /aria-expanded=\{showCreateMenu\} className="toolbar-submit [^"]+"/);
  assert.match(feed, /<article[^]*?className="community-entry /);
  assert.match(feed, /<RecruitmentCard\s+[^>]*\bcommunity\s/);
  assert.match(card, /community = false/);
  assert.match(card, /community \? "community-entry" : "bg-white/);
  assert.match(css, /\.community-filter::after[^}]*dashed/);
  assert.match(css, /\.community-filter\[aria-pressed="true"\]::after[^}]*solid/);
  assert.match(css, /\.community-entry\s*\{[^}]*border-inline-start: 4px solid/);
  assert.match(css, /\.community-entry::before\s*\{[^}]*inset-block: 14px 0;[^}]*width: 1px/);
  assert.doesNotMatch(css, /\.community-entry::after/);
  assert.match(css, /\.community-filters::before[^}]*width: 4px/);
  assert.match(css, /\.community-filters::before\s*\{[^}]*box-shadow: 7px 0/);
});

test('STEP15-P outline play icon and thin sliders retain native range controls', () => {
  const player = read('features/sonolii/components/CommunityAudio.tsx');
  const css = read('app/globals.css');
  assert.match(player, /<Play [^>]*fill="none"/);
  assert.match(player, /type="range" aria-label="再生位置"/);
  assert.match(css, /::-webkit-slider-runnable-track\s*\{[^}]*height: 2px/);
  assert.match(css, /::-moz-range-track\s*\{[^}]*height: 2px/);
  assert.match(css, /::-webkit-slider-thumb\s*\{[^}]*border-radius: 50%/);
  assert.match(css, /::-moz-range-thumb\s*\{[^}]*border-radius: 50%/);
});

test('STEP15-R feed and detail use one overlay player with the comment clock', () => {
  const feed = read('features/sonolii/screens/Community.tsx');
  const media = read('features/sonolii/components/PostMediaView.tsx');
  const player = read('features/sonolii/components/CommunityAudio.tsx');
  assert.match(feed, /<PostMediaView [^>]*audioRef=\{audioRef\}[^]*commentTime\(audioRef.current/);
  assert.match(media, /<CommunityAudio [^>]*audioRef=\{audioRef \?\? localAudio\}/);
  assert.doesNotMatch(media, /<audio\b/);
  assert.match(read('features/sonolii/screens/PostDetail.tsx'), /<PostMediaView [^]*?audioRef=\{audioRef\}[^]*?seekToSeconds=\{seekSeconds\}/);
  assert.match(media, /audio.currentTime = seekToSeconds/);
  assert.equal(player.split('<audio ').length - 1, 1);
  assert.match(player, /<audio ref=\{audioRef\}/);
  assert.match(player, /audioRef.current.currentTime = e.target.valueAsNumber/);
  assert.doesNotMatch(player, /\bcontrols\b/);
});

test('STEP15-O community comments use a single underline and retain the send action', () => {
  const feed = read('features/sonolii/screens/Community.tsx');
  const composer = read('features/sonolii/components/CommentComposer.tsx');
  assert.match(feed, /<CommentComposer send=/);
  assert.match(composer, /className="flex items-end gap-1 border-b [^"]*"/);
  assert.match(composer, /<textarea[^]*<button type="submit"[^]*<Send /);
});

test('STEP15-O likes start with viewer state and toggle without navigating away', () => {
  const posts = read('backend/src/posts.ts');
  const feed = read('features/sonolii/screens/Community.tsx');
  assert.match(posts, /FROM public\.post_likes mine\s+WHERE mine\.post_id = p\.id AND mine\.user_id = \$\{userId\}::uuid\) AS liked_by_me/);
  assert.match(feed, /aria-pressed=\{!!post.liked_by_me\}[^]*disabled=\{pendingLikes.has\(post.id\)\}/);
  assert.match(feed, /event.stopPropagation\(\); void toggleLike\(post\)/);
  assert.match(feed, /await setPostLiked\(id, liked, getToken\)[^]*await getPostLikes\(id, getToken\)/);
  assert.match(feed, /liked_by_me: status.likedByMe, like_count: status.likeCount/);
});

test('STEP15-Q calendar month totals exclude adjacent months and end weeks on Sunday', async () => {
  const { practiceWeeks, shortTime } = await import('../../features/sonolii/lib/practiceWeeks.ts');
  const rows = [
    { id: 'old', practice_date: '2025-12-31', duration_minutes: 90 },
    { id: 'first', practice_date: '2026-01-01', duration_minutes: 20 },
    { id: 'a', practice_date: '2026-01-28', duration_minutes: 25 },
    { id: 'b', practice_date: '2026-01-28', duration_minutes: 45 },
    { id: 'future', practice_date: '2026-02-01', duration_minutes: 30 },
  ];
  const weeks = practiceWeeks(rows, '2026-01-28');
  assert.deepEqual(weeks.map(w => w.length), [4,7,7,7,6]);
  assert.deepEqual(weeks.map(w => w[0].date), ['2026-01-01','2026-01-05','2026-01-12','2026-01-19','2026-01-26']);
  assert.equal(weeks[0][1].minutes, 0);
  assert.equal(weeks[4][2].minutes, 70);
  assert.deepEqual(weeks.flat().flatMap(d => d.rows.map(r => r.id)), ['first','a','b']);
  assert.deepEqual([0,45,60,70].map(shortTime), ['0m','45m','1h','1h10m']);
  assert.equal(weeks.at(-1).at(-1).date, '2026-01-31');
  assert.equal(practiceWeeks([], '2024-02-01').flat().at(-1).date, '2024-02-29');
});

test('Calendar weeks cover 4 to 6 rows including months beginning on Sunday', async () => {
  const { practiceWeeks } = await import('../../features/sonolii/lib/practiceWeeks.ts');
  assert.deepEqual(practiceWeeks([], '2021-02-14').map(w => w.length), [7,7,7,7]);
  assert.deepEqual(practiceWeeks([], '2026-03-15').map(w => w.length), [1,7,7,7,7,2]);
  for (let year = 2024; year <= 2030; year++) {
    for (let m = 1; m <= 12; m++) {
      const prefix = year + '-' + String(m).padStart(2, '0') + '-';
      const weeks = practiceWeeks([], prefix + '15');
      const length = new Date(Date.UTC(year, m, 0)).getUTCDate();
      assert.deepEqual(weeks.flat().map(d => d.date),
        Array.from({ length }, (_, i) => prefix + String(i + 1).padStart(2, '0')));
      for (const week of weeks.slice(0, -1)) assert.equal(new Date(week.at(-1).date).getUTCDay(), 0);
      for (const week of weeks.slice(1)) assert.equal(week[0].weekday, 0);
    }
  }
});

test('STEP15-Q daily bars open a single record or expose all sessions and preserve history', () => {
  const page = read('features/sonolii/screens/Practice.tsx');
  const chart = read('features/sonolii/components/PracticeWeeks.tsx');
  assert.match(page, /isSignedIn && \(\s*<PracticeWeeks[^]*?view=\{view\}[^]*?navigate\('practiceDetail', \{ id \}\)/);
  assert.match(page, /history \? \([^]*?shiftMonth\(-1\)[^]*?\) : \([^]*?練習時間の実績/);
  assert.match(page, /getAllPractices\(getToken, from, to\)/);
  assert.match(chart, /曲名の凡例/);
  assert.match(chart, /disabled=\{!rows.length\}/);
  assert.match(chart, /if \(rows.length === 1\) openRecord\(rows\[0\].id\)/);
  assert.match(chart, /active.rows.map[^]*openRecord\(row.id\)/);
});

test('STEP15-R screen sections, detail views and search results use the shared double rule', () => {
  for (const screen of ['PostDetail', 'PracticeDetail', 'RecruitmentDetail', 'Recording',
    'CreatePost', 'CreatePractice', 'CreateRecruitment', 'MyPage', 'UserProfile', 'Search',
    'Repertoire', 'Messages', 'Notifications', 'AccountSettings', 'Settings', 'MediaManager',
    'Help', 'Terms', 'Privacy', 'Subscription', 'Landing']) {
    assert.match(read('features/sonolii/screens/' + screen + '.tsx'), /community-entry/, screen);
  }
  assert.match(read('features/sonolii/components/PostSummary.tsx'), /community-entry/);
  assert.match(read('features/sonolii/screens/Search.tsx'), /<RecruitmentCard[^>]*\bcommunity\s/);
});

test('STEP15-R switching views exposes selection and audio previews share controls', () => {
  for (const screen of ['Search', 'MyPage', 'UserProfile', 'MediaManager', 'Auth']) {
    assert.match(read('features/sonolii/screens/' + screen + '.tsx'), /aria-pressed=[^]{1,160}community-filter/, screen);
  }
  for (const path of ['screens/Recording', 'screens/PracticeDetail', 'screens/MediaManager', 'components/PracticeAudioPicker']) {
    const source = read('features/sonolii/' + path + '.tsx');
    assert.match(source, /<AudioPreview key=/);
    assert.doesNotMatch(source, /<audio controls/);
  }
});

test('STEP15-S compact actions and form labels match the practice and community menus', () => {
  const screen = name => read('features/sonolii/screens/' + name + '.tsx');
  assert.match(screen('Community'), /toolbar-submit bg-teal-600[^"]*">\s*作成\s*<\/button>/);
  const practice = screen('Practice');
  assert.match(practice, /aria-pressed=\{!history\} className="community-filter">\s*練習管理/);
  assert.match(practice, /aria-pressed=\{history\} className="community-filter">\s*過去の練習/);
  assert.match(practice, /toolbar-submit bg-teal-600[^"]*">\s*練習記録/);
  assert.match(read('features/sonolii/components/PracticeWeeks.tsx'), /\{minutes\}分<\/span>/);
  assert.doesNotMatch(practice, /p\.count|過去の練習を見る/);
  assert.match(screen('CreatePractice'), /editId \? '変更を保存' : '記録'/);
  assert.doesNotMatch(screen('CreatePractice'), /練習を記録/);
  assert.match(screen('CreatePost'), /aria-pressed=\{prefs.includes\(pref\)\}[^]*?border rounded-xl text-sm/);
  for (const name of ['CreatePost', 'CreateRecruitment']) assert.match(screen(name), /:\s*'投稿'\}/);
  assert.match(screen('MyPage'), /管理 <ChevronRight/);
});

test('STEP15-S profile save returns to MyPage only after a successful response', () => {
  const settings = read('features/sonolii/screens/AccountSettings.tsx');
  const save = settings.slice(settings.indexOf('async function saveProfile'), settings.indexOf('const toggleInstrument'));
  assert.match(save, /method: 'PATCH'[^]*if \(!res.ok\) throw [^;]+;\s*navigate\('myPage', \{ intent: 'complete' \}\);\s*\} catch/);
  assert.doesNotMatch(save.slice(save.indexOf('catch')), /navigate\(/);
  assert.match(settings, /saving \? '保存中...' : '保存'/);
  assert.doesNotMatch(settings, /「保存する」/);
});

test('STEP15-T weekly piece bars use the selected month, keep distinct IDs and link every session', async () => {
  const { practiceWeeks, groupPracticePieces } = await import('../../features/sonolii/lib/practiceWeeks.ts');
  const records = ['02-28','03-01','03-02','03-08','03-08','03-09'].map((date, i) => ({
    id: String(i), practice_date: '2026-' + date, composer_name: 'Bach', piece_title: 'Suite',
    piece_id: i === 4 ? null : 'x', user_piece_id: i === 4 ? 'x' : null, duration_minutes: 15,
  }));
  const weeks = practiceWeeks(records, '2026-03-01');
  const pieces = groupPracticePieces(weeks[1].flatMap(day => day.rows));
  assert.deepEqual(pieces.map(p => p.minutes), [30,15]);
  assert.deepEqual(pieces[0].rows.map(row => row.id), ['2','3']);
  assert.equal(pieces[0].label, 'Bach / Suite');
  assert.equal(groupPracticePieces(weeks[5].flatMap(day => day.rows)).length, 0);
});

test('STEP15-T post images use a direct multiple file picker and new audio waits for confirmation', () => {
  const post = read('features/sonolii/screens/CreatePost.tsx');
  const images = read('features/sonolii/components/PostImagePicker.tsx');
  const audio = read('features/sonolii/components/PracticeAudioPicker.tsx');
  assert.doesNotMatch(post, /'image' &&|setPanel\('image'\)|メッセージ・音声・画像のいずれか/);
  assert.doesNotMatch(images, /listPastImages|保存済み画像/);
  assert.match(images, /type="file"[^>]*multiple/);
  assert.match(images, /input.current\?\.click\(\)/);
  assert.match(post, /onStageFile=\{setDraftAudio\}/);
  assert.match(post, /保存して入力画面に戻る/);
  assert.doesNotMatch(post.slice(post.indexOf('function closeAudio'), post.indexOf('async function commitAudio')), /uploadAudio|setAudioId|setPiece\(/);
  assert.match(post, /draftAudio instanceof File \? await uploadAudio\(draftAudio, getToken\) : draftAudio/);
  assert.match(audio, /if \(onStageFile\) \{[^]*stageFile\(file\);[^]*return;[^]*await uploadAudio/);
});

test('STEP15-T compact actions and accessible headings', () => {
  const screen = name => read('features/sonolii/screens/' + name + '.tsx');
  assert.match(read('app/globals.css'), /\.toolbar-submit \{[^}]*height: 36px;[^}]*font-weight: 600/);
  assert.match(screen('Search'), /h-9 [^"]+">適用<\/button>/);
  assert.match(screen('Notifications'), /toolbar-submit[^>]*>\s*全て既読/);
  for (const page of ['Messages', 'AccountSettings', 'Repertoire']) assert.match(screen(page), /<h1 className="sr-only">/);
  assert.doesNotMatch(screen('Recording'), /WebMでは標準プレイヤー/);
});

async function historyFixture(t, initial) {
  const nav = await import('../../features/sonolii/lib/navigation.ts');
  const entries = [];
  let position = -1;
  const history = {
    get state() { return entries[position].state; },
    replaceState(state) { entries[position].state = structuredClone(state); },
  };
  globalThis.window = { history, get location() { return entries[position].url; } };
  t.after(() => {
    nav.cancelPending();
    nav.clearViews();
    delete globalThis.window;
  });
  function replace(href) {
    entries[position] = { url: new URL(href, 'https://example.org'), state: { routerData: 1 } };
    nav.enterScreen();
    assert.equal(history.state.routerData, 1);
  }
  const router = {
    push(href) { entries.splice(++position); replace(href); },
    replace,
    back() {
      assert.ok(position > 0, 'never go back outside the app');
      position--;
      nav.cancelPending();
      nav.enterScreen();
    },
  };
  router.push(initial);
  return {
    ...nav,
    go: (href, intent) => nav.transition(router, href, intent),
    back: fallback => nav.backTo((href, params) => nav.transition(router, href, params.intent), fallback),
    path: () => window.location.pathname + window.location.search,
    depth: () => position,
  };
}

test('STEP15-U practice history survives detail, edit and back, but a fresh visit starts clean', async t => {
  const h = await historyFixture(t, '/practice');
  const choices = { history: true, month: { year: 2026, month: 10 }, view: 'piece',
    'index:2026-10-01': 2, 'selected:2026-10-01': 'bach' };
  for (const [name, value] of Object.entries(choices)) h.rememberView(name, value);
  h.go('/practice/123');
  h.go('/practice/123/edit');
  h.go('/practice/123', 'complete');
  assert.equal(h.depth(), 1);
  h.back('/practice');
  assert.equal(h.path(), '/practice');
  for (const [name, value] of Object.entries(choices)) assert.deepEqual(h.readView(name), value);
  h.go('/posts');
  h.go('/practice');
  assert.equal(h.readView('history'), undefined);
  const practice = read('features/sonolii/screens/Practice.tsx');
  for (const key of ['period', 'view', 'history', 'month']) assert.ok(practice.includes("('" + key + "', "));
  assert.match(read('features/sonolii/components/PracticeWeeks.tsx'), /useViewState\('index:'[^]*useViewState\('selected:'/);
});

test('STEP15-U account and media backtrack through the actual source, including repeated settings visits', async t => {
  const h = await historyFixture(t, '/my-page');
  h.rememberView('filter', 'saved');
  h.go('/settings/account');
  h.go('/settings/media');
  h.back('/settings');
  assert.equal(h.path(), '/settings/account');
  h.back('/settings');
  assert.equal(h.path(), '/my-page');
  assert.equal(h.readView('filter'), 'saved');
  h.go('/settings');
  h.go('/settings/account');
  h.back('/settings');
  assert.equal(h.path(), '/settings');
  h.back('/my-page');
  assert.equal(h.depth(), 0);
});

test('STEP15-U direct entry replaces the fallback and completed forms do not reopen', async t => {
  const h = await historyFixture(t, '/settings/account');
  h.back('/settings');
  assert.equal(h.depth(), 0);
  assert.equal(h.path(), '/settings');
  h.go('/search');
  h.go('/recruitments/new');
  h.go('/recruitments/1', 'complete');
  h.back('/posts');
  assert.equal(h.path(), '/search');
  h.go('/posts/42?from=notifications');
  h.go('/posts/42/edit');
  h.go('/posts/42', 'complete');
  assert.equal(h.path(), '/posts/42?from=notifications');
  h.back('/posts');
  assert.equal(h.path(), '/search');
});

test('STEP15-U screen back controls use the shared history handler', () => {
  for (const name of ['AccountSettings', 'Conversation', 'CreatePost', 'CreatePractice',
    'CreateRecruitment', 'Help', 'MediaManager', 'PostDetail', 'PracticeDetail', 'Privacy',
    'Recording', 'RecruitmentDetail', 'Repertoire', 'Settings', 'Subscription', 'Terms', 'UserProfile']) {
    assert.match(read('features/sonolii/screens/' + name + '.tsx'), /onClick=\{\(\)\s*=>[^]*?backTo\(navigate,/, name);
  }
});

test('STEP15-U2 restores views by browser entry key after router state loss and document reload', async t => {
  const storage = new Map();
  const entries = [{ key: 'external-or-unmanaged', url: '/other' }];
  let position = 0;
  globalThis.window = {
    history: { state: null, replaceState(value) { this.state = value; } },
    navigation: {
      get currentEntry() { return { key: entries[position].key, index: position }; },
      entries: () => entries.map(({ key }) => ({ key })),
    },
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
    get location() { return new URL(entries[position].url, 'https://example.org'); },
  };
  t.after(() => { delete globalThis.window; });
  let documentId = 0;
  const mount = async () => {
    window.history.state = { router: true };
    const nav = await import('../../features/sonolii/lib/navigation.ts?document=' + ++documentId);
    nav.enterScreen();
    window.history.state = { router: 'rewritten' };
    return nav;
  };
  const router = {
    push(url) { entries.splice(++position, Infinity, { key: crypto.randomUUID(), url }); },
    replace(url) { entries[position].url = url; },
    back() { assert.ok(position > 1); position--; },
  };
  router.push('/practice');
  let nav = await mount();
  nav.rememberView('history', true);
  nav.rememberView('month', { year: 2026, month: 10 });
  nav.rememberView('index:2026-10-01', 2);
  nav.transition(router, '/practice/123');
  nav = await mount();
  nav.transition(router, '/practice', 'back');
  assert.equal(position, 1, 'back should pop rather than replace the detail');
  nav = await mount();
  assert.equal(nav.readView('history'), true);
  assert.deepEqual(nav.readView('month'), { year: 2026, month: 10 });
  assert.equal(nav.readView('index:2026-10-01'), 2);
  for (const source of ['/my-page', '/settings']) {
    nav.transition(router, source);
    nav = await mount();
    nav.transition(router, '/settings/account');
    nav = await mount();
    nav.transition(router, '/settings', 'back');
    assert.equal(window.location.pathname, source);
    nav = await mount();
  }
  router.push('/unmanaged');
  router.push('/settings/account');
  nav = await mount();
  nav.transition(router, '/settings', 'back');
  assert.equal(window.location.pathname, '/settings');
});

test('STEP15-V restricted profile responses only include the public display name and route metadata', () => {
  const api = read('backend/src/index.ts');
  const profile = api.slice(api.indexOf('if (publicGet) {'));
  const restricted = profile.match(/if \(!canSee\) \{\s*return reply\(\s*\{\s*profile: \{([^}]+)\}/);
  assert.ok(restricted);
  assert.deepEqual([...restricted[1].matchAll(/(\w+):/g)].map(match => match[1]),
    ['user_id', 'display_name', 'restricted']);
  assert.match(read('features/sonolii/screens/UserProfile.tsx'), /!profile.restricted && \(\s*<p[^>]+>\{\[\.\.\.\(profile.instruments/);
});

test('STEP15-V sign-out ends the session and the recording route passes the selected audio', () => {
  const settings = read('features/sonolii/screens/Settings.tsx');
  assert.match(settings, /await signOut\(\);\s*clearViews\(\);\s*window.location.replace\('\/'\)/);
  assert.match(settings, /catch \{[^}]*setSignOutError[^}]*setSigningOut\(false\)/);
  assert.doesNotMatch(read('features/sonolii/screens/AccountSettings.tsx'), /メール・パスワード|type="password"|通知設定/);
  assert.match(read('app/_components/RouteScreen.tsx'), /next === "createPost" && params\?\.audioMediaId[^]*?\/posts\/new\?audioMediaId=\$\{encodeURIComponent\(params.audioMediaId\)\}/);
});

test('STEP15-V message refresh preserves older pages and removes duplicates', async () => {
  const { mergeMessages } = await import('../../features/sonolii/lib/messageHistory.ts');
  const rows = Array.from({ length: 35 }, (_, i) => ({
    id: String(i).padStart(2, '0'), sender_id: 'sender', body: 'Test',
    created_at: new Date(Date.UTC(2026, 11, 19, 0, i)).toISOString(),
  }));
  const newest = rows.slice(33);
  const history = rows.slice(0, 34);
  assert.deepEqual(mergeMessages(history, newest), rows);
  assert.deepEqual(mergeMessages(rows, rows.slice(0, 30).reverse()), rows);
  const screen = read('features/sonolii/screens/Conversation.tsx');
  assert.match(screen, /listNewMessages\(conversationId, getToken, newestId\)/);
  assert.match(screen, /setMessages\(previous => mergeMessages\(previous, page.messages\)\)/);
});

test('STEP15-V unread status is scoped to the signed-in user and independent of the list limit', async () => {
  const { handleMessages, isMessageRoute } = await import('../../backend/src/messages.ts');
  const id = '00000000-0000-4000-8000-000000000001';
  const request = new Request('https://example.org/conversations/unread');
  assert.equal(isMessageRoute('/conversations/unread'), true);
  const guest = await handleMessages(request, () => assert.fail('guest must never query the database'), null, {});
  assert.equal(guest.status, 401);
  for (const unread of [true, false]) {
    const result = await handleMessages(request, (strings, ...params) => {
      assert.match(strings.join('?'), /SELECT EXISTS/);
      assert.doesNotMatch(strings.join('?'), /LIMIT|OFFSET/);
      assert.ok(params.length && params.every(value => value === id));
      return [{ unread }];
    }, id, {});
    assert.deepEqual(await result.json(), { unread });
  }
});

test('STEP15-V DM catch-up pages forward without moving the older-history cursor', async () => {
  const { handleMessages } = await import('../../backend/src/messages.ts');
  const owner = '00000000-0000-4000-8000-000000000001';
  const conversation = '00000000-0000-4000-8000-000000000002';
  const anchor = '00000000-0000-4000-8000-000000000003';
  const rows = Array.from({ length: 31 }, (_, i) => ({ id: 'message-' + i }));
  const api = 'https://example.org/conversations/' + conversation;
  let queries = 0;
  const res = await handleMessages(new Request(api + '/messages?after=' + anchor), (strings, ...params) => {
    queries++;
    assert.ok(params.includes(owner) && params.includes(conversation));
    if (queries === 1) return [{ member: 1 }];
    assert.ok(params.includes(anchor));
    assert.match(strings.join('?'), /\(dm.created_at, dm.id\) >/);
    assert.match(strings.join('?'), /THEN dm.created_at END ASC/);
    return rows;
  }, owner, {});
  assert.deepEqual(await res.json(), { messages: rows.slice(0, 30), nextCursor: rows[29].id });
  assert.equal(queries, 2);
});

test('MyPage follow counts and lists are scoped to the signed-in account and accepted follows', async () => {
  const { handleFollow, isFollowRoute, isPublicFollowRead } = await import('../../backend/src/follows.ts');
  const owner = '00000000-0000-4000-8000-000000000001';
  const person = '00000000-0000-4000-8000-000000000002';
  const follow = '00000000-0000-4000-8000-000000000003';
  const next = '00000000-0000-4000-8000-000000000004';
  const origin = 'https://example.org';

  for (const path of ['/me/follow-counts', '/me/followers', '/me/following']) {
    assert.equal(isFollowRoute(path), true);
    assert.equal(isPublicFollowRead('GET', path), false);
    const guest = await handleFollow(new Request(origin + path), () => assert.fail('unauthenticated request queried the database'), null, {});
    assert.equal(guest.status, 401);
  }

  const counts = await handleFollow(new Request(origin + '/me/follow-counts'), (strings, ...values) => {
    const sql = strings.join('?');
    assert.match(sql, /WHERE f.followee_id = \?::uuid AND f.status = 'accepted'/);
    assert.match(sql, /WHERE f.follower_id = \?::uuid AND f.status = 'accepted'/);
    assert.deepEqual(values, [owner, owner]);
    return [{ followers: 24, following: 8 }];
  }, owner, {});
  assert.deepEqual(await counts.json(), { followers: 24, following: 8 });

  for (const [kind, ownerColumn, personColumn, nameColumn] of [
    ['followers', 'followee_id', 'follower_id', 'follower_name'],
    ['following', 'follower_id', 'followee_id', 'followee_name'],
  ]) {
    const url = origin + '/me/' + kind + '?limit=1';
    const at = '2026-12-19T08:00:00.123456Z';
    const item = { id: follow, [personColumn]: person, [nameColumn]: '利用者', status: 'accepted' };
    const list = await handleFollow(new Request(url), (strings, ...values) => {
      const sql = strings.join('?');
      assert.ok(sql.includes('WHERE f.' + ownerColumn + ' = ?::uuid'));
      assert.match(sql, /f.status = 'accepted'/);
      assert.deepEqual(values, [owner, null, null, null, 2]);
      return [{ ...item, cursor_at: at }, { id: next, cursor_at: '2026-12-19T08:00:00.123455Z' }];
    }, owner, {});
    const page = await list.json();
    assert.deepEqual(page, { [kind]: [item], nextCursor: at + '|' + follow });
    const second = await handleFollow(new Request(url + '&cursor=' + encodeURIComponent(page.nextCursor)), (_strings, ...values) => {
      assert.deepEqual(values, [owner, at, at, follow, 2]);
      return [];
    }, owner, {});
    assert.deepEqual(await second.json(), { [kind]: [], nextCursor: null });
  }
  const other = await handleFollow(new Request(origin + '/users/' + person + '/followers'), () => assert.fail('another user’s list is owner-only'), owner, {});
  assert.equal(other.status, 404);
});

test('the MyPage counts link to both real routes and list entries open the existing user profile', () => {
  const myPage = read('features/sonolii/screens/MyPage.tsx');
  const list = read('features/sonolii/screens/FollowList.tsx');
  const shell = read('app/_components/RouteScreen.tsx');
  for (const kind of ['followers', 'following']) {
    assert.ok(shell.includes(kind + ': "/my-page/' + kind + '"'));
    assert.ok(read('app/my-page/' + kind + '/page.tsx').includes('screen="' + kind + '"'));
  }
  assert.match(myPage, /getFollowCounts\(getToken, signal\)/);
  assert.match(myPage, /onClick=\{\(\) => navigate\(kind\)\}/);
  assert.match(list, /navigate\('userProfile', \{ id: person.userId \}\)/);
  assert.match(list, /backTo\(navigate, 'myPage'\)/);
});

test('STEP15-X guest route mounts keep navigation and an account change clears choices', async t => {
  const h = await historyFixture(t, '/search');
  h.syncViewOwner(null);
  h.rememberView('tab', 'recruitments');
  h.rememberView('region', '大阪');
  h.go('/recruitments/123');
  h.syncViewOwner(null);
  h.back('/posts');
  h.syncViewOwner(null);
  assert.equal(h.path(), '/search');
  assert.equal(h.readView('tab'), 'recruitments');
  assert.equal(h.readView('region'), '大阪');

  h.syncViewOwner('owner-a');
  assert.equal(h.readView('region'), undefined);
  h.rememberView('tab', 'saved');
  h.syncViewOwner('owner-b');
  assert.equal(h.readView('tab'), undefined);
  h.rememberView('tab', 'posts');
  h.syncViewOwner(null);
  assert.equal(h.readView('tab'), undefined);

  const routes = read('app/_components/RouteScreen.tsx');
  assert.match(routes, /if \(isLoaded\) syncViewOwner\(userId \?\? null\)/);
  assert.doesNotMatch(routes, /!isSignedIn\) clearViews/);
});

test('STEP15-Y media failures use actionable copy and help matches the recording flow', async () => {
  const { userMessage } = await import('../../features/sonolii/lib/userMessage.ts');
  const fallback = '音声を保存できませんでした。もう一度お試しください。';
  assert.equal(userMessage(new Error('音声ファイルは200MB以下にしてください。'), fallback), '音声ファイルは200MB以下にしてください。');
  assert.equal(userMessage(new Error('R2への保存に失敗しました（HTTP 503）。'), fallback), fallback);
  for (const name of ['PracticeAudioPicker', 'PostImagePicker']) {
    const picker = read('features/sonolii/components/' + name + '.tsx');
    assert.match(picker, /setError\(userMessage\(e,/);
    assert.doesNotMatch(picker, /setError\(e instanceof Error \? e\.message|>R2に/);
  }
  const help = read('features/sonolii/screens/Help.tsx');
  const recording = read('features/sonolii/screens/Recording.tsx');
  assert.match(help, /「演奏として投稿する」/);
  assert.match(recording, /演奏として投稿する/);
  assert.doesNotMatch(recording, /R2に保存/);
  assert.match(read('features/sonolii/components/ProfileImageEditor.tsx'), /ページ下部の「保存」/);
});
