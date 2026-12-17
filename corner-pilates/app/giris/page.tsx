import { Flash, Logo, Submit } from "@/components/ui";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const { err } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Flash err={err} />
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <form action={login} className="card space-y-4">
          <div>
            <h1 className="h1">Hoş geldin</h1>
            <p className="muted">Derslerini, devamsızlığını ve gelişimini buradan takip et.</p>
          </div>
          <div>
            <label className="label" htmlFor="id">Telefon numarası</label>
            <input id="id" name="id" type="text" className="input" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" placeholder="05xx xxx xx xx" required />
            <p className="mt-1 text-[11px] text-black/40">Yönetici: kullanıcı adı olarak <b>admin</b> yazın.</p>
          </div>
          <div>
            <label className="label" htmlFor="password">Şifre</label>
            <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
          </div>
          <Submit className="btn-primary w-full py-3">Giriş yap</Submit>
          <p className="text-center text-xs text-black/45">Şifreni bilmiyorsan stüdyodan iste.</p>
        </form>
      </div>
    </main>
  );
}
