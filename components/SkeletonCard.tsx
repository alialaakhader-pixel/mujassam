export default function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line/70 bg-surface">
      <div className="mj-shimmer aspect-square w-full" />
      <div className="space-y-2 p-3">
        <div className="mj-shimmer h-3.5 w-3/4 rounded" />
        <div className="mj-shimmer h-3 w-1/3 rounded" />
      </div>
    </div>
  );
}
