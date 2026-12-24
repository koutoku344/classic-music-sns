import type { ReactNode } from 'react';
import type { TokenGetter } from '../lib/mediaApi';
import type { SavedKind } from '../lib/savedApi';
import ShareButton from './ShareButton';
import SaveButton from './SaveButton';

type Props = {
  kind: SavedKind;
  id: string;
  getToken: TokenGetter;
  children?: ReactNode;
};

export default function ContentActions({ kind, id, getToken, children }: Props) {
  const post = kind === 'post';
  return (
    <div role="group" aria-label={post ? '投稿の反応' : '募集の操作'}
      className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-500">
      {children}
      <ShareButton path={(post ? '/posts/' : '/recruitments/') + id} label={post ? '投稿' : '募集'} />
      <SaveButton kind={kind} id={id} getToken={getToken} />
    </div>
  );
}
