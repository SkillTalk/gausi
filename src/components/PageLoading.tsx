type Props = {
  label?: string;
  fullScreen?: boolean;
};

export function PageLoading({
  label = 'पेज खुल रहा है…',
  fullScreen = false,
}: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`flex flex-col items-center justify-center gap-4 px-4 ${
        fullScreen ? 'min-h-screen bg-[#F4F6FB]' : 'min-h-[50vh] py-16'
      }`}
    >
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand-600" />
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <div className="mt-2 w-full max-w-md space-y-3">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/80" />
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/60" />
      </div>
    </div>
  );
}
