import Link from "next/link";

/** Sunucu tarafında açılan modal (URL parametresiyle). Kapatma = closeHref */
export function ModalShell({ title, subtitle, closeHref, children, wide = true }: { title: React.ReactNode; subtitle?: string; closeHref: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <Link href={closeHref} className="absolute inset-0" aria-label="Kapat" scroll={false} />
      <div className={`modal-panel relative max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-[#faf7f0] p-5 shadow-2xl sm:rounded-3xl sm:p-8 ${wide ? "sm:max-w-5xl" : "sm:max-w-lg"}`}>
        <Link href={closeHref} scroll={false} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-xl text-black/50 hover:bg-black/5" aria-label="Kapat">✕</Link>
        <h2 className="pr-10 text-2xl font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-black/55">{subtitle}</p>}
        <div className="mt-5 border-t border-black/10 pt-5">{children}</div>
      </div>
    </div>
  );
}
