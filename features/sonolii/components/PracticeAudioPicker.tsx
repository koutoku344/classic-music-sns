import { userMessage } from '../lib/userMessage';
import { AudioPreview } from './CommunityAudio';
import { useId, useEffect, useRef, useState } from 'react';
import { ChevronDown, Mic, Upload, Library, StopCircle, RotateCcw, X } from 'lucide-react';
import { audioReadUrl, listPastAudio, uploadAudio } from '../lib/mediaApi';
import { withWebmDuration } from '../lib/webmDuration';
import type { MediaRow, TokenGetter } from '../lib/mediaApi';

type Props = {
  getToken: TokenGetter;
  value: string | null;
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  onStageFile?: (file: File | null) => void;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  contextLabel?: '投稿' | '練習記録';
};

const MAX_SECONDS = 30 * 60;

export default function PracticeAudioPicker({ getToken, value, expanded, onExpandedChange, onChange, onStageFile, disabled = false, onBusyChange, contextLabel = '練習記録' }: Props) {
  const panelId = useId();
  const [mode, setMode] = useState<'record' | 'file' | 'past' | null>(null);
  const [preparing, setPreparing] = useState(false);
  const mounted = useRef(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [recorded, setRecorded] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [recordPreview, setRecordPreview] = useState('');
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [past, setPast] = useState<MediaRow[]>([]);
  const [loadingPast, setLoadingPast] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedParts = useRef<Blob[]>([]);
  const recordStartedRef = useRef(0);
  const playbackUrlRef = useRef('');
  const getTokenRef = useRef(getToken);
  const onBusyChangeRef = useRef(onBusyChange);
  onBusyChangeRef.current = onBusyChange;
  getTokenRef.current = getToken;

  const busy = preparing || recording || uploading;
  useEffect(() => {
    onBusyChangeRef.current?.(busy);
  }, [busy]);

  useEffect(() => () => onBusyChangeRef.current?.(false), []);

  function endCapture() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
    timerRef.current = null;
    stopTimeoutRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }

  function clearPreview() {
    if (playbackUrlRef.current) URL.revokeObjectURL(playbackUrlRef.current);
    playbackUrlRef.current = '';
    setPreview('');
  }

  function stop() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      endCapture();
      if (playbackUrlRef.current) URL.revokeObjectURL(playbackUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!recorded) { setRecordPreview(''); return; }
    const url = URL.createObjectURL(recorded);
    setRecordPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [recorded]);

  useEffect(() => {
    let active = true;
    if (!value) {
      clearPreview();
      return () => { active = false; };
    }
    clearPreview();
    (async () => {
      try {
        const url = await audioReadUrl(value, getTokenRef.current);
        if (active) setPreview(url);
      } catch {
        if (active) setError('選択した音声のプレビューを取得できません。');
      }
    })();
    return () => { active = false; };
  }, [value]);

  function stageFile(file: File) {
    setRecorded(file);
    onStageFile?.(file);
    setError('');
  }

  function clearRecording() {
    onStageFile?.(null);
    setRecorded(null);
    setRecordedSeconds(0);
    setSeconds(0);
    setError('');
  }

  async function startRecording() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('このブラウザでは録音できません。Chrome等の対応ブラウザでお試しください。');
      return;
    }
    setPreparing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const type = types.find(t => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      recorderRef.current = recorder;
      recordedParts.current = [];
      recorder.ondataavailable = e => {
        if (e.data.size > 0) recordedParts.current.push(e.data);
      };
      recorder.onstop = () => {
        setRecordedSeconds(Math.max(1, Math.round((Date.now() - recordStartedRef.current) / 1000)));
        endCapture();
        setRecording(false);
        const mime = recorder.mimeType.split(';')[0];
        const ext = mime === 'audio/mp4' ? 'm4a' : 'webm';
        const blob = new Blob(recordedParts.current, { type: mime });
        recordedParts.current = [];
        if (blob.size < 1 || blob.size > 200_000_000) {
          setError('録音データが空、または200MBを超えています。');
          return;
        }
        const original = new File([blob], `recording-${Date.now()}.${ext}`, { type: mime });
        const elapsedMs = Math.max(1, Date.now() - recordStartedRef.current);
        setPreparing(true);
        void withWebmDuration(original, elapsedMs)
          .then(stageFile)
          .catch(() => stageFile(original))
          .finally(() => setPreparing(false));
      };
      recorder.onerror = () => {
        setError('録音中にエラーが発生しました。再度お試しください。');
        endCapture();
        setRecording(false);
      };
      recorder.start(1000);
      if (recorded) clearRecording();
      recordStartedRef.current = Date.now();
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds(Math.min(MAX_SECONDS, Math.floor((Date.now() - recordStartedRef.current) / 1000)));
      }, 1000);
      stopTimeoutRef.current = setTimeout(stop, MAX_SECONDS * 1000);
    } catch {
      endCapture();
      setRecording(false);
      setError('マイクの利用を許可してください。録音はHTTPS環境で利用できます。');
    } finally {
      setPreparing(false);
    }
  }

  function selectAudio(id: string) {
    setRecorded(null);
    onChange(id);
    setError('');
    setMode(null);
    onExpandedChange(false);
  }

  async function saveFile(file: File) {
    if (uploading || disabled) return;
    if (onStageFile) {
      if (!file.size || file.size > 200_000_000) {
        setError('音声ファイルは200MB以下にしてください。');
        return;
      }
      stageFile(file);
      setRecordedSeconds(0);
      setMode(null);
      onExpandedChange(false);
      return;
    }
    setUploading(true);
    setError('');
    try {
      const id = await uploadAudio(file, getToken);
      selectAudio(id);
      setRecorded(null);
      setPast([]);
    } catch (e) {
      setError(userMessage(e, '音声を保存できませんでした。もう一度お試しください。'));
    } finally {
      setUploading(false);
    }
  }

  async function loadPast() {
    if (loadingPast) return;
    setLoadingPast(true);
    setError('');
    try {
      setPast(await listPastAudio(getToken));
    } catch (e) {
      setError(userMessage(e, '過去の録音を読み込めませんでした。もう一度お試しください。'));
    } finally {
      setLoadingPast(false);
    }
  }

  const minutes = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  function sourceButton(source: 'record' | 'file' | 'past', Icon: typeof Mic, title: string, hint: string) {
    const active = mode === source;
    return (
      <button type="button" disabled={disabled || busy} aria-expanded={active}
        onClick={() => {
          setMode(active ? null : source);
          setError('');
          if (!active && source === 'past') void loadPast();
        }}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-teal-50 ${active ? 'bg-teal-50 text-teal-800' : 'text-ink-800'}`}>
        <Icon size={18} className="shrink-0 text-teal-700" />
        <span className="flex-1">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block mt-0.5 text-xs text-ink-500">{hint}</span>
        </span>
        <ChevronDown size={16} className={active ? 'rotate-180' : ''} />
      </button>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink-800">{contextLabel === '投稿' ? '音声（任意・最大1件）' : '音声'}</h2>
        {value && (
          <button type="button" disabled={disabled || busy}
            onClick={() => { onChange(null); setError(''); }}
            className="text-xs text-red-600 disabled:opacity-50">紐づけを解除</button>
        )}
      </div>
      {onStageFile && <p className="text-xs text-ink-500">新しい音声は「保存して入力画面に戻る」で保存されます。</p>}
      <button type="button" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
        disabled={disabled || busy} onClick={() => onExpandedChange(!expanded)}
        className="flex w-full items-center gap-2 line-field p-3 text-sm text-ink-700 hover:border-teal-400">
        <Mic size={17} className="text-teal-600" />
        <span className="flex-1 text-left">{value || (onStageFile && recorded) ? '音声を変更' : '音声を選択'}</span>
        <ChevronDown size={16} className={expanded ? 'rotate-180' : ''} />
      </button>
      {expanded && (
        <div id={panelId} className="divide-y divide-ink-100">
          <div>
            {sourceButton('record', Mic, '今すぐ録音', recorded && recordedSeconds ? '未保存の録音を確認する' : 'マイクを使って録音する')}
            {mode === 'record' && (
              <div className="p-3 space-y-2">
                <p className="text-xs text-ink-500">録音は30分で自動停止します。</p>
                {recording ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono text-red-700">● {minutes}</span>
                    <button type="button" onClick={stop} className="text-sm text-red-700 flex items-center gap-1"><StopCircle size={16}/>停止</button>
                  </div>
                ) : (!recorded || !recordedSeconds) && (
                  <button type="button" onClick={() => void startRecording()} disabled={disabled || busy}
                    className="px-3 py-2 rounded-lg bg-teal-600 text-white text-sm disabled:opacity-50">録音を開始</button>
                )}
                {recorded && recordedSeconds > 0 && !recording && (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-ink-700">録音完了・プレビュー</p>
                    <p className="text-xs text-ink-500">
                      録音時間 {Math.floor(recordedSeconds / 60)}:{String(recordedSeconds % 60).padStart(2, '0')}
                      {' ・ '}{(recorded.size / 1_000_000).toFixed(1)}MB
                    </p>
                    {recordPreview && <AudioPreview key={recordPreview} src={recordPreview} />}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={uploading || disabled}
                        onClick={() => void startRecording()}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ink-200 text-sm disabled:opacity-50">
                        <RotateCcw size={16} /> 録り直す
                      </button>
                      <button type="button" disabled={uploading || disabled} onClick={clearRecording}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ink-200 text-sm disabled:opacity-50">
                        <X size={16} /> クリア
                      </button>
                      {!onStageFile && <button type="button" disabled={uploading || disabled} onClick={() => void saveFile(recorded)}
                        className="px-3 py-2 text-sm rounded-lg bg-teal-600 text-white disabled:opacity-50">
                        {uploading ? '保存中...' : 'この音声を保存して選択'}
                      </button>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <div>
            {sourceButton('file', Upload, 'ファイルから選択', '端末内の音声ファイルを読み込む')}
            {mode === 'file' && (
              <div className="p-3 space-y-2">
                <p className="text-xs text-ink-500">MP3・M4A・WAV・WebM / 200MB以下</p>
                <input type="file" accept=".mp3,.m4a,.wav,.webm" disabled={uploading || disabled}
                  onChange={e => { const f = e.target.files?.[0]; if (f) void saveFile(f); e.target.value = ''; }}
                  className="block w-full text-sm" />
              </div>
            )}
          </div>
          <div>
            {sourceButton('past', Library, '保存済み音声から選択', '以前に録音・保存した音声を使う')}
            {mode === 'past' && (
              <div className="p-3 space-y-2 max-h-52 overflow-y-auto">
                {loadingPast && <p className="text-xs text-ink-500">読み込み中...</p>}
                {!loadingPast && past.length === 0 && <p className="text-xs text-ink-500">保存済み音声がありません。</p>}
                {past.map(item => (
                  <button type="button" key={item.id} disabled={disabled || busy}
                    onClick={() => selectAudio(item.id)}
                    className={`w-full text-left p-2 rounded-lg text-xs border ${value === item.id ? 'border-teal-500 bg-teal-50' : 'border-ink-200'}`}>
                    {new Date(item.created_at).toLocaleString('ja-JP')} ・ {(item.size_bytes / 1_000_000).toFixed(1)}MB
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {preparing && <p role="status" className="text-sm text-ink-600">録音を準備しています…</p>}
      {uploading && <p role="status" className="text-sm text-ink-600">音声をアップロードしています。画面を閉じずにお待ちください。</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {onStageFile && recorded && (!expanded || mode !== 'record' || !recordedSeconds) && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 truncate">{recorded.name}（未保存）</span>
            <button type="button" disabled={busy || disabled} onClick={clearRecording} className="text-red-600">解除</button>
          </div>
          {recordPreview && <AudioPreview key={recordPreview} src={recordPreview} />}
        </div>
      )}
      {value && <div className="space-y-2">
        <p className="text-xs text-teal-700">音声を選択中（{contextLabel}の保存で紐づけ確定）</p>
        {preview && <AudioPreview key={preview} src={preview} />}
      </div>}
    </section>
  );
}
