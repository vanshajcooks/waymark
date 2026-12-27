export default function RoadmapsLoading() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-5">
      <div className="space-y-3">
        <div className="skeleton h-14 w-full" />
        <div className="skeleton h-44 w-full" />
      </div>
      <div className="space-y-4">
        <div className="skeleton h-28 w-full" />
        <div className="grid gap-3.5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-40 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
