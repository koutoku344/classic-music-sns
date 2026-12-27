import { ClerkProvider, useAuth, useClerk } from '@clerk/expo';
import { useHostedAuth } from '@clerk/expo/hosted-auth';
import { tokenCache } from '@clerk/expo/token-cache';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { fetch as uploadFetch } from 'expo/fetch';
import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { createMediaClient, MediaFlowError, parseApiOrigin } from './media-flow.ts';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
const apiOrigin = parseApiOrigin(process.env.EXPO_PUBLIC_SONOLII_API_ORIGIN?.trim());

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        {!publishableKey?.startsWith('pk_test_') || !apiOrigin ? (
          <Text style={styles.container}>検証用Clerk公開キー（pk_test_）と検証先APIのHTTPSオリジンを設定してください。</Text>
        ) : (
          <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
            <Session apiOrigin={apiOrigin} />
          </ClerkProvider>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Session({ apiOrigin }: { apiOrigin: string }) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const { startHostedAuth } = useHostedAuth();
  const { signOut } = useClerk();
  const [signInError, setSignInError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  if (!isLoaded) return <Text style={styles.container}>ログイン状態を確認中…</Text>;
  if (isSignedIn) return <Recorder key={userId} api={createMediaClient(apiOrigin, getToken)} signOut={() => signOut()} />;

  async function signIn() {
    setSigningIn(true);
    setSignInError('');
    try {
      await startHostedAuth({ mode: 'sign-in' });
    } catch {
      setSignInError('ログインできませんでした。ClerkのNative API設定と接続を確認してください。');
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>Sonolii STEP16-B</Text>
      <Text>テスト用アカウントでログインし、短い録音の保存を確認します。</Text>
      <Button title="Clerkでログイン" disabled={signingIn} onPress={() => void signIn()} />
      {signInError ? <Text accessibilityRole="alert">{signInError}</Text> : null}
    </ScrollView>
  );
}

type Api = ReturnType<typeof createMediaClient>;
type Recording = { uri: string; durationSeconds: number };

function Recorder({ api, signOut }: { api: Api; signOut: () => Promise<void> }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [checked, setChecked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sample, setSample] = useState<Recording | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>, fallback: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      if (cause instanceof MediaFlowError) {
        setError(cause.mediaId ? cause.message + ' メディアID: ' + cause.mediaId : cause.message);
        if (cause.mediaId) setSample(null);
      } else {
        setError(fallback);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function checkAuth() {
    return run(async () => {
      setChecked(false);
      setStatus('');
      await api.checkAuth();
      setChecked(true);
      setStatus('Workersでログインを確認しました。');
    }, 'APIの認証状態を確認できませんでした。');
  }

  function start() {
    return run(async () => {
      setSample(null);
      setSavedId(null);
      setStatus('');
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) throw new MediaFlowError('端末の設定でマイクの利用を許可してください。');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      setStatus('録音中。数秒録音してから停止してください。');
    }, '録音を開始できませんでした。');
  }

  function stop() {
    return run(async () => {
      const durationSeconds = recorder.getStatus().durationMillis / 1000;
      try {
        await recorder.stop();
        if (!recorder.uri || durationSeconds <= 0) throw new MediaFlowError('録音が短すぎるか、中断されました。');
        setSample({ uri: recorder.uri, durationSeconds });
        setStatus('録音を停止しました。音声を保存できます。');
      } finally {
        setRecording(false);
        await setAudioModeAsync({ allowsRecording: false });
      }
    }, '録音を停止または取得できませんでした。');
  }

  function save() {
    const current = sample;
    if (!current) return;
    return run(async () => {
      setStatus('音声を非公開で保存しています…');
      const file = new File(current.uri);
      const mediaId = await api.uploadAudio(
        { bytes: file.size, durationSeconds: current.durationSeconds },
        (url, headers) => uploadFetch(url, { method: 'PUT', headers, body: file, redirect: 'error' }),
      );
      setSavedId(mediaId);
      setSample(null);
      setStatus('保存しました。同じアカウントでWeb版のメディア管理を開いて再生してください。');
    }, '録音ファイルを読み込めませんでした。');
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>Sonolii STEP16-B</Text>
      <Text>検証先 {apiOrigin}</Text>
      <Button title="1. API認証を確認" disabled={busy || recording} onPress={() => void checkAuth()} />
      <Button title={recording ? '2. 録音を停止' : '2. 録音を開始'} disabled={busy || !checked}
        onPress={() => void (recording ? stop() : start())} />
      <Button title="3. 録音を非公開で保存" disabled={busy || recording || !sample} onPress={() => void save()} />
      {savedId ? (
        <>
          <Text selectable>メディアID {savedId}</Text>
          <Button title="再生URLの発行を確認" disabled={busy || recording}
            onPress={() => void run(async () => {
              await api.checkReadable(savedId);
              setStatus('再生URLを発行できました。実際の再生はWeb版で確認してください。');
            }, '再生URLを確認できませんでした。')} />
        </>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : <Text accessibilityLiveRegion="polite">{status}</Text>}
      <Button title="ログアウト" disabled={busy || recording} onPress={() => void run(signOut, 'ログアウトできませんでした。')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, gap: 16 },
  title: { fontSize: 22, fontWeight: '600' },
  error: { color: '#a42525' },
});
