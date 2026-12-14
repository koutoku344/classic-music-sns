import { userMessage } from '../lib/userMessage';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import type { ScreenName, Piece } from '../types';
import { searchUsers, type SearchUser } from '../lib/searchApi';
import { listRecruitments, type RecruitmentRow } from '../lib/recruitmentApi';
import { loadCatalog, type SelectablePiece } from '../lib/practiceApi';
import { listPosts, type PostRow } from '../lib/postApi';
import PostSummary from '../components/PostSummary';
import RecruitmentCard from '../components/RecruitmentCard';
import PiecePicker from '../components/PiecePicker';
import { Search as SearchIcon, SlidersHorizontal, ChevronDown, X } from 'lucide-react';

interface SearchProps {
  navigate: (s: ScreenName, params?: Record<string, string>) => void;
}

type Tab = 'users' | 'posts' | 'recruitments';

const labels = { instrument: '楽器', region: '地域', level: 'レベル', purpose: '目的' };
type Field = keyof typeof labels;
type Filters = Record<Field, string> & { piece: Piece | null };
const emptyFilters: Filters = { instrument: 'all', region: 'all', level: 'all', purpose: 'all', piece: null };
const fields: Record<Tab, Field[]> = {
  users: ['instrument', 'region'],
  posts: [],
  recruitments: ['instrument', 'region', 'level', 'purpose'],
};
const options = {
  instrument: ['Piano', 'Violin', 'Cello', 'Viola', 'Flute', 'Clarinet', 'Oboe', 'Trumpet', 'Guitar', 'その他'],
  region: ['東京', '大阪', '神奈川', '京都', '愛知', '兵庫', '福岡'],
  level: ['初級', '中級', '上級', '問わない'],
  purpose: ['アンサンブル', '発表会', '趣味で合わせ'],
};

export default function Search({ navigate }: SearchProps) {
  const [tab, setTab] = useState<Tab>('users');
  const [userQuery, setUserQuery] = useState('');
  const [keyword,setKeyword]=useState('');
  const [userRows,setUserRows]=useState<SearchUser[]>([]);
  const [userCursor,setUserCursor]=useState<string|null>(null);
  const [userBusy,setUserBusy]=useState(false);
  const [userError,setUserError]=useState('');
  const { isLoaded, getToken } = useAuth();
  const [applied, setApplied] = useState<Record<Tab, Filters>>({
    users: emptyFilters, posts: emptyFilters, recruitments: emptyFilters,
  });
  const [pickerVersion, setPickerVersion] = useState(0);
  const [draft, setDraft] = useState<Filters | null>(null);
  const current = applied[tab];
  const { instrument: userInstrument, region: userRegion } = applied.users;
  const { instrument: rInstrument, region: rRegion, purpose: rPurpose, level: rLevel } = applied.recruitments;
  const selectedPiece = current.piece;
  const tags: { key: keyof Filters; text: string }[] = fields[tab]
    .filter(key => current[key] !== 'all')
    .map(key => ({ key, text: current[key] }));
  if (selectedPiece) tags.push({ key: 'piece', text: selectedPiece.composer + ' / ' + selectedPiece.title });

  function applyFilters(next: Filters) {
    setApplied(previous => ({ ...previous, [tab]: next }));
    setDraft(null);
  }

  function removeFilter(key: keyof Filters) {
    const change = { [key]: emptyFilters[key] };
    setApplied(previous => ({ ...previous, [tab]: { ...previous[tab], ...change } }));
    setDraft(previous => previous && { ...previous, ...change });
  }

  // Ignore older pagination responses once a tab, query or applied filter changes.
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    setPostsMoreBusy(false);
  }, [tab, userQuery, keyword, current.instrument, current.region, current.level, current.purpose, selectedPiece?.id]);

  const [catalog, setCatalog] = useState<SelectablePiece[]>([]);
  const [postRows, setPostRows] = useState<PostRow[]>([]);
  const [recruitments,setRecruitments] = useState<RecruitmentRow[]>([]);
  const [recruitCursor,setRecruitCursor] = useState<string|null>(null);
  const [recruitBusy,setRecruitBusy] = useState(false);
  const [recruitError,setRecruitError] = useState('');
  const [postCursor, setPostCursor] = useState<string | null>(null);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsMoreBusy, setPostsMoreBusy] = useState(false);
  const [postsError, setPostsError] = useState('');
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    let active = true;
    void loadCatalog().then(rows => {
      if (active) setCatalog(rows);
    }).catch(e => {
      if (active) setCatalogError(userMessage(e, '曲の一覧を読み込めませんでした。'));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isLoaded || tab !== 'posts') return;
    let active = true;
    setPostsLoading(true);
    setPostsError('');
    setPostRows([]);
    setPostCursor(null);
    void listPosts(getToken, null, selectedPiece?.id ?? null, keyword)
      .then(data => {
        if (active) { setPostRows(data.posts); setPostCursor(data.nextCursor); }
      })
      .catch(e => {
        if (active) setPostsError(userMessage(e, '検索に失敗しました。'));
      })
      .finally(() => { if (active) setPostsLoading(false); });
    return () => { active = false; };
  }, [isLoaded, getToken, tab, selectedPiece?.id, keyword]);

  async function loadMorePosts() {
    if (!postCursor || postsMoreBusy) return;
    setPostsMoreBusy(true);
    const request = generation.current;
    try {
      const data = await listPosts(getToken, postCursor, selectedPiece?.id ?? null, keyword);
      if (generation.current !== request) return;
      setPostRows(previous => [...previous, ...data.posts.filter(
        item => !previous.some(p => p.id === item.id)
      )]);
      setPostCursor(data.nextCursor);
    } catch (e) {
      if (generation.current === request) setPostsError(userMessage(e, '追加の投稿を取得できませんでした。'));
    } finally {
      if (generation.current === request) setPostsMoreBusy(false);
    }
  }

  useEffect(()=>{
    if(!isLoaded||tab!=='users')return;
    let active=true;
    setUserBusy(true);setUserError('');setUserCursor(null);
    const timer=window.setTimeout(()=>{
      void searchUsers({keyword:userQuery,instrument:userInstrument,region:userRegion},getToken)
        .then(page=>{if(active){setUserRows(page.users);setUserCursor(page.nextCursor);}})
        .catch(e=>{if(active)setUserError(userMessage(e, '検索に失敗しました。'));})
        .finally(()=>{if(active)setUserBusy(false);});
    },250);
    return()=>{active=false;window.clearTimeout(timer);};
  },[isLoaded,getToken,tab,userQuery,userInstrument,userRegion]);
  async function moreUsers(){
    if(!userCursor||userBusy)return;
    setUserBusy(true);
    const request = generation.current;
    try{
      const data=await searchUsers({keyword:userQuery,instrument:userInstrument,region:userRegion,cursor:userCursor},getToken);
      if (generation.current !== request) return;
      setUserRows(prev=>[...prev,...data.users.filter(u=>!prev.some(x=>x.user_id===u.user_id))]);
      setUserCursor(data.nextCursor);
    }catch(e){if (generation.current === request) setUserError(userMessage(e, 'ユーザーを読み込めませんでした。'));}finally{if (generation.current === request) setUserBusy(false);}
  }

  const filteredRecruitments = recruitments;
  useEffect(() => {
    if (!isLoaded || tab !== 'recruitments') return;
    let active = true;
    setRecruitBusy(true);
    setRecruitError('');
    setRecruitments([]);
    setRecruitCursor(null);
    void listRecruitments(getToken, {
      instrument:rInstrument, region:rRegion, level:rLevel, purpose:rPurpose,
      pieceId:selectedPiece?.id??null,keyword
    }).then(data => {
      if(active){setRecruitments(data.recruitments);setRecruitCursor(data.nextCursor);}
    }).catch(e => {if(active)setRecruitError(userMessage(e, '募集を検索できませんでした。'));})
      .finally(()=>{if(active)setRecruitBusy(false);});
    return ()=>{active=false;};
  }, [isLoaded,getToken,tab,rInstrument,rRegion,rLevel,rPurpose,selectedPiece?.id,keyword]);

  async function loadMoreRecruitments(){
    if (!recruitCursor || recruitBusy)return;
    setRecruitBusy(true);
    const request = generation.current;
    try{
      const data=await listRecruitments(getToken,{cursor:recruitCursor,instrument:rInstrument,region:rRegion,level:rLevel,purpose:rPurpose,pieceId:selectedPiece?.id??null,keyword});
      if (generation.current !== request) return;
      setRecruitments(prev=>[...prev,...data.recruitments.filter(r=>!prev.some(x=>x.id===r.id))]);
      setRecruitCursor(data.nextCursor);
    }catch(e){if (generation.current === request) setRecruitError(userMessage(e, '追加の募集を読み込めませんでした。'));}
    finally{if (generation.current === request) setRecruitBusy(false);}
  }

  const selectCls = "w-full px-2 py-2 bg-ink-50 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-400";

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <h1 className="sr-only">検索</h1>

      <div className="flex gap-1 mb-5 bg-white rounded-xl border border-ink-100 p-1">
        {(['users', 'posts', 'recruitments'] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setDraft(null); setTab(t); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${tab === t ? 'bg-teal-600 text-white' : 'text-ink-600 hover:bg-ink-50'}`}
          >
            {t === 'users' ? 'ユーザー' : t === 'posts' ? '投稿' : '募集'}
          </button>
        ))}
      </div>

      <div className="mb-4 space-y-3">
        <div className="flex items-stretch gap-2">
          <div className="relative min-w-0 flex-1">
            <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input type="search" aria-label={tab === 'users' ? 'ユーザー名で検索' : '本文・作曲者・曲名で検索'}
              value={tab === 'users' ? userQuery : keyword}
              onChange={e => tab === 'users' ? setUserQuery(e.target.value) : setKeyword(e.target.value)}
              maxLength={tab === 'users' ? undefined : 100}
              placeholder={tab === 'users' ? 'ユーザー名で検索' : '本文・作曲者・曲名'}
              className="w-full pl-10 pr-2 py-3 bg-white border border-ink-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
          </div>
          <button type="button" aria-expanded={!!draft} aria-controls="search-filters"
            onClick={() => setDraft(draft ? null : current)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium ${draft || tags.length ? 'bg-teal-50 border-teal-200 text-teal-800' : 'bg-white border-ink-200 text-ink-700'}`}>
            <SlidersHorizontal size={16} /> 絞り込み
            <ChevronDown size={14} className={draft ? 'rotate-180' : ''} />
          </button>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="適用中の条件">
            {tags.map(({ key, text }) => (
              <button type="button" key={key} aria-label={text + 'の絞り込みを解除'}
                onClick={() => removeFilter(key)}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-teal-50 px-3 py-2 text-xs text-teal-800 hover:bg-teal-100">
                <span className="truncate">{text}</span><X size={14} className="shrink-0" />
              </button>
            ))}
          </div>
        )}
        <div id="search-filters" hidden={!draft}>
          {draft && (
            <div className="space-y-4 rounded-2xl border border-ink-100 bg-white p-4">
              {fields[tab].length > 0 && (
                <div className={tab === 'users' ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 sm:grid-cols-4 gap-3'}>
                  {fields[tab].map(key => (
                    <label key={key} className="min-w-0 space-y-1 text-xs text-ink-600">
                      <span className="block">{labels[key]}</span>
                      <select className={selectCls} value={draft[key]}
                        onChange={e => setDraft({ ...draft, [key]: e.target.value })}>
                        <option value="all">全て</option>
                        {options[key].map(value => <option key={value}>{value}</option>)}
                        {key === 'region' && <option>{tab === 'users' ? '非公開' : 'オンライン'}</option>}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              {tab !== 'users' && (
                <>
                  <PiecePicker inline key={pickerVersion} pieces={catalog} defaultLibraryMode="catalog" selectedPiece={draft.piece}
                    onSelect={piece => setDraft({ ...draft, piece })} label="曲で絞り込む" allowFreeInput={false} />
                  {catalogError && <p role="alert" className="text-sm text-red-600">{catalogError}</p>}
                </>
              )}
              <div className="flex items-center justify-end gap-3">
                <button type="button" onClick={() => { setDraft(emptyFilters); setPickerVersion(v => v + 1); }}
                  className="px-3 py-2 text-sm text-ink-600">リセット</button>
                <button type="button" onClick={() => applyFilters(draft)}
                  className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700">適用する</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {tab === 'users' && (
        <>
          {userError&&<p role="alert" className="text-red-600 text-sm">{userError}</p>}
          {userBusy&&<p className="text-sm text-ink-500">検索中...</p>}
          <div className="space-y-3">
            {userRows.map(u=><button key={u.user_id} type="button" onClick={()=>navigate('userProfile',{id:u.user_id})}
              className="w-full text-left bg-white rounded-xl border border-ink-100 p-4 flex gap-3 items-center">
              <ProfileImage userId={u.user_id} size={36} />
              <div><p className="font-medium text-sm">{u.display_name}</p>
                <p className="text-xs text-ink-500">{u.instruments?.join('・')||'楽器未設定'} · {u.region||'地域未設定'}</p>
              </div>
            </button>)}
            {!userBusy&&userRows.length===0&&!userError&&<p className="text-ink-400 text-center py-12">該当するユーザーがいません</p>}
            {userCursor&&<button onClick={()=>void moreUsers()} disabled={userBusy} className="w-full border rounded-lg p-3 text-sm text-teal-700">さらに表示</button>}
          </div>
        </>
      )}

      {tab === 'posts' && (
        <>
          <div className="space-y-4">
            {postsLoading && <p className="text-sm text-ink-500">投稿を検索中...</p>}
            {postsError && <p role="alert" className="text-sm text-red-600">{postsError}</p>}
            {!postsLoading && postRows.length === 0 && !postsError && (
              <div className="text-center py-20 text-ink-400">
                <p>該当する投稿がありません</p>
              </div>
            )}
            {postRows.map(post => (
              <PostSummary key={post.id} post={post} getToken={getToken}
                onOpen={() => navigate('postDetail', { id: post.id })} />
            ))}
            {postCursor && (
              <button type="button" onClick={() => void loadMorePosts()} disabled={postsMoreBusy}
                className="w-full border border-ink-200 rounded-xl p-3 text-sm text-teal-700 disabled:opacity-50">
                {postsMoreBusy ? '読み込み中…' : 'さらに投稿を表示'}
              </button>
            )}
          </div>
        </>
      )}

      {tab === 'recruitments' && (
        <>
          {recruitError && <p role="alert" className="text-sm text-red-600">{recruitError}</p>}
          {recruitBusy && <p className="text-sm text-ink-500">募集中の案件を検索しています...</p>}
          <div className="space-y-4">
            {filteredRecruitments.map((r) => (
              <RecruitmentCard
                key={r.id}
                recruitment={r}
                showCounts={false}
                onClick={() => navigate('recruitmentDetail', { id: r.id })}
                onUserClick={() => navigate('userProfile', { id: r.user_id })}
              />
            ))}
            {!recruitBusy && filteredRecruitments.length === 0 && !recruitError && (
              <div className="text-center py-20 text-ink-400">
                <p>該当する結果がありません</p>
              </div>
            )}
            {recruitCursor && <button type="button" onClick={() => void loadMoreRecruitments()} disabled={recruitBusy} className="w-full border border-ink-200 rounded-xl p-3 text-sm text-teal-700 disabled:opacity-50">{recruitBusy?'読み込み中…':'さらに募集を表示'}</button>}
          </div>
        </>
      )}
    </div>
  );
}
