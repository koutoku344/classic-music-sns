import { useOperatorAccess } from '../lib/useOperatorAccess';
import { followLabels, getFollowCounts, type FollowCounts } from '../lib/followApi';
import { useViewState } from '../lib/useViewState';
import LoadError from '../components/LoadError';
import { userMessage } from '../lib/userMessage';
import { TrophyPanel, type MonthlyTrophy } from '../components/Trophies';
import ProfileImage from '../components/ProfileImage';
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import type { ScreenName, Piece } from '../types';
import { listMyRecruitments, type RecruitmentRow } from '../lib/recruitmentApi';
import { listUserPosts, type PostRow } from '../lib/postApi';
import ProfileTile from '../components/ProfileTile';
import { listSaved, type SavedItem } from '../lib/savedApi';
import { API_BASE, toPiece } from '../lib/repertoireApi';
import type { RepertoireResponse } from '../lib/repertoireApi';
import {
  Grid3X3,
  BookOpen,
  ChevronRight,
  Bookmark,
} from 'lucide-react';

type ProfileResponse = {
  profile: {
    user_id: string;
    display_name: string;
    bio: string;
    instruments: string[];
    region: string;
    visibility: string;
    trophies?: MonthlyTrophy[];
  } | null;
};

interface MyPageProps {
  navigate: (s: ScreenName, params?: Record<string, string>) => void;
}

const statusLabels: Record<string, string> = {
  practicing: '練習中',
  repertoire: 'レパートリー',
  performed: '演奏済',
};

const statusColors: Record<string, string> = {
  practicing: 'bg-gold-100 text-gold-700',
  repertoire: 'bg-teal-100 text-teal-700',
  performed: 'bg-sage-100 text-sage-700',
};

export default function MyPage({ navigate }: MyPageProps) {
  const [filter, setFilter] = useViewState<'posts' | 'saved'>('filter', 'posts');
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const operatorAccess = useOperatorAccess();
  const [profile, setProfile] = useState<ProfileResponse['profile']>(null);
  const [profileError, setProfileError] = useState('');
  const [followCounts, setFollowCounts] = useState<FollowCounts | null>(null);
  const [followCountsError, setFollowCountsError] = useState(false);
  const [followCountsRetry, setFollowCountsRetry] = useState(0);
  const [myRepertoire, setMyRepertoire] = useState<Piece[]>([]);
  const [repertoireError, setRepertoireError] = useState('');
  const [repertoireRetry, setRepertoireRetry] = useState(0);
  const [repertoireLoading, setRepertoireLoading] = useState(true);
  const [savedRetry, setSavedRetry] = useState(0);
  const [savedItems,setSavedItems]=useState<SavedItem[]>([]);
  const [savedLoading,setSavedLoading]=useState(false);
  const [savedError,setSavedError]=useState('');
  const [myRecruitments,setMyRecruitments]=useState<RecruitmentRow[]>([]);
  const [recruitmentsLoading,setRecruitmentsLoading]=useState(false);
  const [recruitmentsError,setRecruitmentsError]=useState('');
  const [recruitmentsCursor,setRecruitmentsCursor]=useState<string|null>(null);
  const [recruitmentsMoreBusy,setRecruitmentsMoreBusy]=useState(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFollowCountsError(false);
    void getFollowCounts(getToken, signal)
      .then(counts => { if (!signal.aborted) setFollowCounts(counts); })
      .catch(() => { if (!signal.aborted) setFollowCountsError(true); });
    return () => controller.abort();
  }, [isLoaded, isSignedIn, getToken, followCountsRetry]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setProfile(null);
      setProfileError('');
      return;
    }

    let active = true;

    (async () => {
      try {
        setProfileError('');
        const token = await getToken();
        if (!token) throw new Error('ログインが必要です');

        const res = await fetch(`${API_BASE}/me/profile?trophies=1`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`取得失敗 HTTP ${res.status}`);

        const data = (await res.json()) as ProfileResponse;
        if (active) setProfile(data.profile);
      } catch (error) {
        if (active) setProfileError('プロフィールを読み込めませんでした。もう一度お試しください。');
      }
    })();

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setMyRepertoire([]);
      setRepertoireError('');
      setRepertoireLoading(!isLoaded);
      return;
    }

    let active = true;

    (async () => {
      setRepertoireLoading(true);
      setRepertoireError('');
      try {
        const token = await getToken();
        if (!token) throw new Error('ログインが必要です');

        const res = await fetch(`${API_BASE}/me/repertoire`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`取得失敗 HTTP ${res.status}`);

        const data = (await res.json()) as RepertoireResponse;
        if (!Array.isArray(data.repertoire)) {
          throw new Error('レパートリーの応答形式が不正です');
        }
        if (active) setMyRepertoire(data.repertoire.map(toPiece));
      } catch (error) {
        if (active) {
          setMyRepertoire([]);
          setRepertoireError('レパートリーを読み込めませんでした。もう一度お試しください。');
        }
      } finally {
        if (active) setRepertoireLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, getToken, repertoireRetry]);


  const [myPosts, setMyPosts] = useState<PostRow[]>([]);
  const [postsCursor, setPostsCursor] = useState<string | null>(null);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsMoreBusy, setPostsMoreBusy] = useState(false);
  const [postsError, setPostsError] = useState('');

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !profile?.user_id) {
      setMyPosts([]);
      setPostsCursor(null);
      setPostsLoading(false);
      return;
    }
    let active = true;
    setPostsLoading(true);
    setPostsError('');
    void listUserPosts(profile.user_id, getToken)
      .then(page => {
        if (active) { setMyPosts(page.posts); setPostsCursor(page.nextCursor); }
      })
      .catch(e => { if (active) setPostsError('投稿を読み込めませんでした。もう一度お試しください。'); })
      .finally(() => { if (active) setPostsLoading(false); });
    return () => { active = false; };
  }, [isLoaded, isSignedIn, profile?.user_id, getToken]);

  async function loadMorePosts() {
    if (!postsCursor || !profile?.user_id || postsMoreBusy) return;
    setPostsMoreBusy(true);
    try {
      const page = await listUserPosts(profile.user_id, getToken, postsCursor);
      setMyPosts(current => [...current, ...page.posts.filter(
        p => !current.some(existing => existing.id === p.id)
      )]);
      setPostsCursor(page.nextCursor);
    } catch (e) {
      setPostsError('追加の投稿を読み込めませんでした。もう一度お試しください。');
    } finally {
      setPostsMoreBusy(false);
    }
  }

  useEffect(()=>{
    if(!isLoaded||!isSignedIn||!profile?.user_id){
      setMyRecruitments([]);setRecruitmentsCursor(null);setRecruitmentsLoading(false);setRecruitmentsError('');
      return;
    }
    let active=true;
    setRecruitmentsLoading(true);setRecruitmentsError('');setMyRecruitments([]);setRecruitmentsCursor(null);
    (async()=>{
      try{
        const result=await listMyRecruitments(getToken);
        if(active){setMyRecruitments(result.recruitments);setRecruitmentsCursor(result.nextCursor);}
      }catch(e){
        if(active)setRecruitmentsError('募集を読み込めませんでした。もう一度お試しください。');
      }finally{if(active)setRecruitmentsLoading(false);}
    })();
    return()=>{active=false;};
  },[isLoaded,isSignedIn,profile?.user_id,getToken]);

  async function loadMoreRecruitments(){
    if(!recruitmentsCursor||recruitmentsMoreBusy)return;
    setRecruitmentsMoreBusy(true);
    try{
      const result=await listMyRecruitments(getToken,recruitmentsCursor);
      setMyRecruitments(old=>[...old,...result.recruitments.filter(r=>!old.some(x=>x.id===r.id))]);
      setRecruitmentsCursor(result.nextCursor);
    }catch(e){setRecruitmentsError('追加の募集を読み込めませんでした。もう一度お試しください。');}
    finally{setRecruitmentsMoreBusy(false);}
  }

  useEffect(()=>{
    if(!isSignedIn||filter!=='saved'){setSavedItems([]);return;}
    let active=true;
    setSavedLoading(true);setSavedError('');
    void listSaved(getToken).then(items=>{if(active)setSavedItems(items);})
      .catch(()=>{if(active)setSavedError('保存済みの一覧を読み込めませんでした。');})
      .finally(()=>{if(active)setSavedLoading(false);});
    return()=>{active=false;};
  },[isSignedIn,getToken,filter,savedRetry]);

  const showPosts = filter === 'posts';
  const showRecruitments = filter === 'posts';

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <div className="community-entry mb-5 animate-slide-up">
        <div className="flex flex-wrap items-start gap-3 sm:gap-4 mb-4">
          <ProfileImage userId={profile?.user_id} size={80} />
          <div className="flex-1 min-w-24">
            <h1 className="font-serif text-xl font-bold text-ink-900">
              {profile?.display_name || 'プロフィール未設定'}
            </h1>
            <p className="text-sm text-ink-400 mt-1">
              {[
                ...(profile?.instruments || []),
                ...(profile?.region && profile.region !== '非公開' ? [profile.region] : []),
              ].join(' · ')}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 flex-col items-end gap-2">
            <button type="button" onClick={() => navigate('accountSettings')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-700 hover:text-teal-800">
              アカウント設定 <ChevronRight size={14} aria-hidden="true" />
            </button>
            {operatorAccess === 'allowed' && <a href="/admin"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-700 hover:text-teal-800">
              全体管理 <ChevronRight size={14} aria-hidden="true" />
            </a>}
          </div>
        </div>

        {isSignedIn && (
          <div className="mb-3">
            <div className="flex flex-wrap items-center gap-x-5">
              {(['followers', 'following'] as const).map(kind => (
                <button key={kind} type="button" onClick={() => navigate(kind)}
                  className="touch-target inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm text-ink-600 hover:text-teal-700 focus-visible:outline-teal-600">
                  <span className="font-semibold tabular-nums text-ink-900">
                    {followCounts?.[kind].toLocaleString('ja-JP') ?? '—'}
                  </span>
                  {followLabels[kind]}
                </button>
              ))}
            </div>
            {followCountsError && <LoadError message="フォロー人数を読み込めませんでした。"
              retry={() => setFollowCountsRetry(count => count + 1)} />}
          </div>
        )}
        <p className="text-sm text-ink-700 leading-relaxed mb-4">{profile?.bio || ''}</p>
        {profile && <TrophyPanel items={profile.trophies} mine />}
        {profileError && (
          <p role="alert" className="text-xs text-red-600">{profileError}</p>
        )}

      </div>

      <div className="community-entry mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-serif text-base font-semibold text-ink-900 flex flex-wrap items-center gap-2">
            <BookOpen size={18} className="text-teal-600" /> レパートリー {!repertoireLoading && !repertoireError && isSignedIn && <span className="text-xs font-normal text-ink-500 ml-1">レパートリー {myRepertoire.filter(p => p.status === "repertoire").length}件 / 練習中 {myRepertoire.filter(p => p.status === "practicing").length}件</span>}
          </h2>
          <button
            onClick={() => navigate('repertoire')}
            className="flex items-center gap-0.5 text-xs text-teal-700 font-medium hover:text-teal-800"
          >
            管理 <ChevronRight size={14} />
          </button>
        </div>
        {repertoireLoading && (
          <p role="status" className="text-sm text-ink-400 mb-2">レパートリーを読み込み中…</p>
        )}
        {repertoireError && (
          <LoadError message={repertoireError} retry={() => setRepertoireRetry(n => n + 1)} />
        )}
        {!repertoireLoading && !repertoireError && myRepertoire.length === 0 && (
          <p className="text-sm text-ink-400">登録されたレパートリーはありません</p>
        )}
        <div className="flex flex-wrap gap-2">
          {myRepertoire.map((p) => (
            <span
              key={p.id}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${statusColors[p.status]}`}
            >
              {p.composer} / {p.title}
              <span className="ml-1.5 opacity-70">· {statusLabels[p.status]}</span>
            </span>
          ))}
        </div>
      </div>

      <div role="group" aria-label="投稿と保存済み" className="flex gap-3 mb-4">
        {([
          { key: 'posts', label: '投稿', Icon: Grid3X3 },
          { key: 'saved', label: '保存済み', Icon: Bookmark },
        ] as const).map(({ key, label, Icon }) => (
          <button key={key} type="button" title={label} aria-label={label}
            aria-pressed={filter === key} onClick={() => setFilter(key)}
            className="community-filter flex-1">
            <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
          </button>
        ))}
      </div>
      {filter==='saved'&&<div className="space-y-2 mb-5">
        {savedLoading&&<p className="text-sm text-ink-500">保存した項目を読み込み中…</p>}
        {savedError && <LoadError message={savedError} retry={() => setSavedRetry(n => n + 1)} />}
        {!savedLoading&&!savedError&&savedItems.length===0&&<p className="text-sm text-ink-500">保存した投稿や募集はまだありません。</p>}
      </div>}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {filter === 'saved' && !savedLoading && !savedError && savedItems.map(item => (
          <ProfileTile
            key={item.item_type + ':' + item.item_id}
            postId={item.item_type === 'post' ? item.item_id : undefined}
            media={item.media}
            kind={item.item_type === 'post' ? 'performance' : 'recruitment'}
            compact
            title={item.title || (item.item_type === 'post' ? '演奏投稿' : 'アンサンブル募集')}
            onClick={() => item.item_type === 'post'
              ? navigate('postDetail', { id: item.item_id, from: 'my-page' })
              : navigate('recruitmentDetail', { id: item.item_id })}
          />
        ))}
        {showPosts && postsLoading && <p className="text-sm text-ink-500 col-span-full">投稿を読み込み中…</p>}
        {showPosts && postsError && <p role="alert" className="text-sm text-red-600 col-span-full">{postsError}</p>}
        {showPosts && !postsLoading && myPosts.length === 0 && !postsError && (
          <p className="text-sm text-ink-500 col-span-full">まだ投稿がありません。</p>
        )}
        {showPosts && myPosts.map(post => (
          <ProfileTile key={post.id} kind="performance" postId={post.id} media={post.media} compact title={post.piece_title || post.body || '演奏投稿'}
            subtitle={post.composer_name || undefined}
            onClick={() => navigate('postDetail', { id: post.id, from: 'my-page' })}/>
        ))}
        {showPosts && postsCursor && (
          <button type="button" onClick={() => void loadMorePosts()} disabled={postsMoreBusy}
            className="col-span-full rounded-lg border border-ink-200 text-teal-700 py-3 text-sm disabled:opacity-50">
            {postsMoreBusy ? '読み込み中…' : 'さらに投稿を表示'}
          </button>
        )}

        {showRecruitments && recruitmentsLoading && <p className="text-sm text-ink-500 col-span-full">募集を読み込み中…</p>}
        {showRecruitments && recruitmentsError && <p role="alert" className="text-sm text-red-600 col-span-full">{recruitmentsError}</p>}
        {showRecruitments && !recruitmentsLoading && !recruitmentsError && myRecruitments.length===0 &&
          <p className="text-sm text-ink-500 col-span-full">自分が作成した募集はありません。</p>}
        {showRecruitments && myRecruitments.map(r=>
          <ProfileTile key={r.id} kind="recruitment" compact title={r.piece_title || r.description || 'アンサンブル募集'}
            subtitle={r.status==='open'?'募集中':'募集終了'}
            onClick={()=>navigate('recruitmentDetail',{id:r.id})}/>)}
        {showRecruitments && recruitmentsCursor && <button type="button" className="col-span-full border border-ink-200 rounded-lg p-3 text-sm text-teal-700" disabled={recruitmentsMoreBusy} onClick={()=>void loadMoreRecruitments()}>{recruitmentsMoreBusy?"読み込み中…":"さらに募集を表示"}</button>}
      </div>
    </div>
  );
}
