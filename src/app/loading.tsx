export default function Loading() {
  return (
    <main aria-label="Memuat halaman SatuDesa" className="min-h-screen bg-[#f7f5ef]">
      <div className="sticky top-0 z-10 border-b border-[#dce8e1] bg-white/90 px-5 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="skeleton-shimmer h-10 w-36" />
          <div className="hidden gap-3 md:flex"><div className="skeleton-shimmer h-8 w-16"/><div className="skeleton-shimmer h-8 w-16"/><div className="skeleton-shimmer h-8 w-16"/></div>
          <div className="skeleton-shimmer h-9 w-24"/>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
        <section className="space-y-6">
          <div className="skeleton-shimmer h-8 w-56"/>
          <div className="skeleton-shimmer h-14 w-full max-w-xl"/>
          <div className="skeleton-shimmer h-14 w-4/5 max-w-lg"/>
          <div className="skeleton-shimmer h-5 w-full max-w-md"/>
          <div className="skeleton-shimmer h-5 w-4/5 max-w-md"/>
          <div className="flex gap-3 pt-4"><div className="skeleton-shimmer h-12 w-40"/><div className="skeleton-shimmer h-12 w-36"/></div>
        </section>
        <section className="rounded-3xl border border-white bg-white p-5 shadow-xl">
          <div className="skeleton-shimmer mb-5 h-10 w-2/3"/>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({length:4}).map((_,i)=><div key={i} className="skeleton-shimmer h-28"/>)}</div>
          <div className="skeleton-shimmer mt-4 h-44"/>
        </section>
      </div>
    </main>
  );
}
