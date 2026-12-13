export default function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-800">
      <span className="flex-1 min-w-32">{message}</span>
      <button type="button" onClick={retry}
        className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50 focus-visible:outline-teal-600">
        再読み込み
      </button>
    </div>
  );
}
