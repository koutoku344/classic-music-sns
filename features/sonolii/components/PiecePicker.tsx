import { groupPieces } from '../lib/pieceSearch';
import { useId, useState, useMemo } from 'react';
import type { Piece } from '../types';
import type { SelectablePiece } from '../lib/practiceApi';
import { Search, X, Plus, Music2, ChevronDown, Clock } from 'lucide-react';

interface PiecePickerProps {
  pieces: Piece[];
  selectedPiece: Piece | null;
  onSelect: (piece: Piece | null) => void;
  label?: string;
  inline?: boolean;
  expanded?: boolean;
  onExpandedChange?: (open: boolean) => void;
  disabled?: boolean;
  allowFreeInput?: boolean;
  recentPieces?: Piece[];
  ownedPieces?: SelectablePiece[];
  defaultLibraryMode?: 'owned' | 'catalog';
}

type LibraryMode = 'owned' | 'catalog';

export default function PiecePicker({
  pieces,
  selectedPiece,
  onSelect,
  label = '曲',
  inline = false,
  expanded,
  onExpandedChange,
  disabled = false,
  allowFreeInput = true,
  recentPieces = [],
  ownedPieces: registeredPieces,
  defaultLibraryMode = 'catalog',
}: PiecePickerProps) {
  const ownedPieces = registeredPieces ?? [];
  const panelId = useId();
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded ?? localOpen;
  const setOpen = onExpandedChange ?? setLocalOpen;
  const [libraryMode, setLibraryMode] = useState<LibraryMode>(defaultLibraryMode);
  const [query, setQuery] = useState('');
  const [selectedComposer, setSelectedComposer] = useState<string | null>(null);
  const [showFreeInput, setShowFreeInput] = useState(false);
  const [freeComposer, setFreeComposer] = useState('');
  const [freeTitle, setFreeTitle] = useState('');

  const groups = useMemo(() => open && libraryMode === 'catalog'
    ? groupPieces(pieces, query) : [], [open, libraryMode, pieces, query]);

  const resetSearch = () => {
    setQuery('');
    setSelectedComposer(null);
    setShowFreeInput(false);
    setFreeComposer('');
    setFreeTitle('');
  };

  const handleClose = () => {
    setOpen(false);
    resetSearch();
  };

  const handleSelectPiece = (p: Piece) => {
    onSelect(p);
    handleClose();
  };

  const handleFreeConfirm = () => {
    if (freeComposer.trim() && freeTitle.trim()) {
      const manualPiece: SelectablePiece = {
        id: `free-${Date.now()}`,
        composer: freeComposer.trim(),
        title: freeTitle.trim(),
        status: 'practicing',
        source: 'manual',
      };
      handleSelectPiece(manualPiece);
    }
  };

  return (
    <div>
      {label && <p className="block text-sm font-medium text-ink-700 mb-1.5">{label}</p>}
      <div className="flex items-center gap-2">
        <button type="button" disabled={disabled} aria-expanded={open} aria-controls={open ? panelId : undefined}
          onClick={() => open ? handleClose() : setOpen(true)}
          className="min-w-0 flex-1 flex items-center gap-2 rounded-xl border border-ink-200 bg-white p-3 text-sm text-ink-700 hover:border-teal-400">
          <Music2 size={17} className="shrink-0 text-teal-600" />
          <span className="min-w-0 flex-1 truncate text-left">
            {selectedPiece ? selectedPiece.composer + ' / ' + selectedPiece.title : '曲を選択'}
          </span>
          {selectedPiece && <span className="text-xs text-teal-700">変更</span>}
          <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
        </button>
        {selectedPiece && (
          <button type="button" disabled={disabled} aria-label="曲の選択を解除" onClick={() => { onSelect(null); handleClose(); }}
            className="p-2 text-ink-500 hover:text-teal-700">
            <X size={18} />
          </button>
        )}
      </div>
      {open && (
        <>
          {!inline && <div className="fixed inset-0 z-50 bg-ink-900/40 animate-fade-in" onClick={handleClose} />}
          <div id={panelId} className={inline
            ? 'mt-2 rounded-xl border border-ink-100 bg-white'
            : 'fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl shadow-2xl animate-slide-up max-h-[85vh] flex flex-col'}>
            {!inline && (
              <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
                <h3 className="font-serif font-bold text-ink-900">曲を選択</h3>
                <button type="button" onClick={handleClose} aria-label="閉じる"><X size={20} /></button>
              </div>
            )}
            <div className={inline ? 'p-3' : 'overflow-y-auto px-5 py-4 flex-1'}>
              {showFreeInput ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-ink-700">手動入力</p>
                    <button type="button" onClick={() => setShowFreeInput(false)}
                      className="text-ink-400 hover:text-burgundy-500">
                      <X size={18} />
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-500 mb-1">作曲者</label>
                    <input
                      type="text"
                      value={freeComposer}
                      onChange={(e) => setFreeComposer(e.target.value)}
                      placeholder="例: J.S. Bach"
                      className="w-full px-3 py-2.5 bg-ink-50 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-500 mb-1">曲名</label>
                    <input
                      type="text"
                      value={freeTitle}
                      onChange={(e) => setFreeTitle(e.target.value)}
                      placeholder="例: Partita No.2 Sinfonia"
                      className="w-full px-3 py-2.5 bg-ink-50 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                    />
                  </div>
                  <button type="button"
                    onClick={handleFreeConfirm}
                    disabled={!freeComposer.trim() || !freeTitle.trim()}
                    className="w-full py-2.5 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    この曲で登録する
                  </button>
                </div>
              ) : (
                <>
                  {(registeredPieces !== undefined || defaultLibraryMode === 'owned') && (
                    <div className="flex gap-1 bg-ink-50 rounded-xl p-1 mb-3">
                      <button type="button"
                        aria-pressed={libraryMode === 'catalog'}
                        onClick={() => setLibraryMode('catalog')}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                          libraryMode === 'catalog'
                            ? 'bg-white shadow-sm text-ink-900'
                            : 'text-ink-500'
                        }`}
                      >
                        曲を探す
                      </button>
                      <button type="button"
                        aria-pressed={libraryMode === 'owned'}
                        onClick={() => setLibraryMode('owned')}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                          libraryMode === 'owned'
                            ? 'bg-white shadow-sm text-ink-900'
                            : 'text-ink-500'
                        }`}
                      >
                        登録した曲
                      </button>
                    </div>
                  )}
                  {/* Recent pieces */}
                  {recentPieces.length > 0 && libraryMode === 'owned' && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-ink-500 mb-2 flex items-center gap-1">
                        <Clock size={12} /> 最近使った曲
                      </p>
                      <div className="space-y-1">
                        {recentPieces.map((p) => (
                          <button type="button"
                            key={p.id}
                            onClick={() => handleSelectPiece(p)}
                            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg hover:bg-teal-50/50 transition-colors text-left"
                          >
                            <Music2 size={16} className="text-teal-600 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-serif text-ink-800 truncate">{p.title}</p>
                              <p className="text-xs font-serif italic text-ink-500 truncate">{p.composer}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                      <div className="border-t border-ink-100 my-4" />
                    </div>
                  )}

                  {libraryMode === 'owned' ? (
                    <div className="space-y-1 mb-3 max-h-64 overflow-y-auto">
                      {ownedPieces.map((p) => (
                        <button type="button" key={`${p.source}:${p.id}`} onClick={() => handleSelectPiece(p)}
                          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-left hover:bg-teal-50/50">
                          <Music2 size={16} className="text-teal-600 flex-shrink-0" />
                          <span className="text-sm text-ink-800"><span
                            className="italic text-ink-500">{p.composer}</span> / {p.title}</span>
                        </button>
                      ))}
                      {ownedPieces.length === 0 && (
                        <p className="py-4 text-sm text-ink-500 text-center">
                          登録した曲はまだありません。
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="relative mb-2">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                        <input type="search" aria-label="作曲者・曲名で検索" placeholder="作曲者・曲名で検索"
                          value={query} onChange={e => { setQuery(e.target.value); setSelectedComposer(null); }}
                          className="w-full rounded-xl border border-ink-200 bg-ink-50 py-3 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-ink-100">
                        {groups.map(([composer, matches]) => {
                          const searching = !!query.trim();
                          const visible = searching || selectedComposer === composer;
                          return (
                            <div key={composer}>
                              {searching ? (
                                <p className="px-3 pt-3 text-sm font-medium text-ink-700">{composer}</p>
                              ) : (
                                <button type="button" aria-expanded={visible}
                                  onClick={() => setSelectedComposer(visible ? null : composer)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-sm hover:bg-teal-50">
                                  <span className="flex-1 break-words font-serif">{composer}</span>
                                  <span className="text-xs text-ink-500">{matches.length}曲</span>
                                  <ChevronDown size={16} className={visible ? 'rotate-180' : ''} />
                                </button>
                              )}
                              {visible && matches.map(piece => (
                                <button type="button" key={piece.id} onClick={() => handleSelectPiece(piece)}
                                  className="flex w-full items-center gap-2 rounded-lg py-3 pl-5 pr-2 text-left text-sm text-teal-800 hover:bg-teal-50">
                                  <Music2 size={15} className="shrink-0" />{piece.title}
                                </button>
                              ))}
                            </div>
                          );
                        })}
                        {!groups.length && <p role="status" className="p-4 text-center text-sm text-ink-500">
                          {query.trim() ? '該当する曲がありません' : '表示できる曲がありません'}
                        </p>}
                      </div>
                    </>
                  )}

                  {allowFreeInput && (
                    <button type="button"
                      onClick={() => { if (selectedComposer) setFreeComposer(selectedComposer); setShowFreeInput(true); }}
                      className="mt-4 flex items-center gap-1.5 text-sm text-ink-500 hover:text-teal-700 font-medium"
                    >
                      <Plus size={16} /> 曲が見つからない場合は手動入力
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
