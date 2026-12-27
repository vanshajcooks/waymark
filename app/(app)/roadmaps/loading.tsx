export default function RoadmapsLoading() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-6">
      <div className="space-y-4">
        <div className="skeleton h-52 w-full" />
        <div className="skeleton h-32 w-full" />
      </div>
      <div className="space-y-5">
        <div className="skeleton h-32 w-full" />
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-44 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
