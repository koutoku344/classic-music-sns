import {
  AuthRequest, CodeChallengeMethod, exchangeCodeAsync, makeRedirectUri, ResponseType, TokenResponse,
  type DiscoveryDocument,
} from 'expo-auth-session';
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

const oauthClientId = process.env.EXPO_PUBLIC_CLERK_OAUTH_CLIENT_ID?.trim();
const clerkOrigin = parseApiOrigin(process.env.EXPO_PUBLIC_CLERK_OAUTH_ORIGIN?.trim());
const apiOrigin = parseApiOrigin(process.env.EXPO_PUBLIC_SONOLII_API_ORIGIN?.trim());
const redirectUri = 'sonolii-step16b://oauth';
const runtimeRedirect = makeRedirectUri({ native: redirectUri, scheme: 'sonolii-step16b', path: 'oauth' });

async function oauthDiscovery(issuer: string): Promise<DiscoveryDocument> {
  const response = await fetch(issuer + '/.well-known/oauth-authorization-server');
  if (!response.ok) throw new Error('ClerkのOAuth設定を取得できませんでした。');
  const metadata = await response.json() as Record<string, unknown>;
  const authorizationEndpoint = metadata.authorization_endpoint;
  const tokenEndpoint = metadata.token_endpoint;
  if (typeof authorizationEndpoint !== 'string' || typeof tokenEndpoint !== 'string' ||
      new URL(authorizationEndpoint).origin !== issuer || new URL(tokenEndpoint).origin !== issuer) {
    throw new Error('ClerkのOAuth設定を確認してください。');
  }
  return { authorizationEndpoint, tokenEndpoint };
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        {runtimeRedirect !== redirectUri ? (
          <Text style={styles.container}>Sonolii専用の内部配布ビルドで開いてください。</Text>
        ) : !oauthClientId || !clerkOrigin || !apiOrigin ? (
          <Text style={styles.container}>ClerkのOAuthクライアントIDとClerk・Sonolii APIのURLを設定してください。</Text>
        ) : (
          <Session apiOrigin={apiOrigin} clerkOrigin={clerkOrigin} clientId={oauthClientId} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Session({ apiOrigin, clerkOrigin, clientId }: { apiOrigin: string; clerkOrigin: string; clientId: string }) {
  const tokens = useRef<TokenResponse | null>(null);
  const oauth = useRef<DiscoveryDocument | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  async function getToken() {
    const current = tokens.current;
    if (!current) return null;
    if (TokenResponse.isTokenFresh(current, -30)) return current.accessToken;
    if (!current.refreshToken || !oauth.current) {
      throw new MediaFlowError('ログインの有効期限が切れました。ログインし直してください。');
    }

    try {
      const refreshed = await current.refreshAsync({ clientId }, oauth.current);
      tokens.current = refreshed;
      return refreshed.accessToken;
    } catch {
      throw new MediaFlowError('ログインを更新できませんでした。ログインし直してください。');
    }
  }

  if (signedIn) {
    return <Recorder api={createMediaClient(apiOrigin, getToken)} signOut={async () => {
      tokens.current = null;
      oauth.current = null;
      setSignedIn(false);
    }} />;
  }

  async function signIn() {
    setSigningIn(true);
    setSignInError('');
    try {
      const discovery = await oauthDiscovery(clerkOrigin);
      const request = new AuthRequest({
        clientId,
        redirectUri,
        responseType: ResponseType.Code,
        usePKCE: true,
        codeChallengeMethod: CodeChallengeMethod.S256,
        scopes: ['openid'],
        extraParams: { resource: apiOrigin },
      });
      const result = await request.promptAsync(discovery);
      if (result.type === 'cancel' || result.type === 'dismiss') return;
      if (result.type !== 'success' || result.params.state !== request.state ||
          !result.params.code || !request.codeVerifier) {
        setSignInError('ClerkのOAuth認証を完了できませんでした。');
        return;
      }
      const token = await exchangeCodeAsync({
        clientId, redirectUri, code: result.params.code,
        extraParams: { code_verifier: request.codeVerifier },
      }, discovery);
      if (!token.accessToken || token.tokenType.toLowerCase() !== 'bearer') {
        setSignInError('API用のアクセストークンを取得できませんでした。');
        return;
      }
      tokens.current = token;
      oauth.current = discovery;
      setSignedIn(true);
    } catch {
      setSignInError('ログインできませんでした。ClerkのOAuth設定と通信を確認してください。');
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
