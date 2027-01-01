"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from "lucide-react";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Step = "email" | "otp" | "done";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendOtp(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Kode OTP gagal dikirim.");
      setStep("otp");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Terjadi kesalahan. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyAndUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    if (!/^\\d{6}$/.test(otp)) {
      setError("Masukkan kode OTP 6 digit dari email.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "recovery",
      });
      if (verifyError) throw new Error("Kode OTP salah atau sudah kedaluwarsa. Silakan minta kode baru.");

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setStep("done");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password gagal diperbarui. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="satudesa-auth-page flex min-h-screen items-center justify-center bg-[#f5f8ff] px-5 py-10">
      <section className="w-full max-w-md rounded-[28px] border border-white bg-white p-8 shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10">
        <Link href="/" className="mb-9 flex items-center gap-3">
          <SatuDesaLogo markClassName="h-10 w-10 shrink-0" />
        </Link>

        {step === "done" ? (
          <>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={25} />
            </span>
            <h1 className="mt-5 text-2xl font-bold text-slate-950">Password berhasil diperbarui</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">Sekarang Anda dapat masuk menggunakan password baru.</p>
            <Link href="/login" className="mt-7 block">
              <Button className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">Masuk ke SatuDesa</Button>
            </Link>
          </>
        ) : step === "email" ? (
          <>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Pemulihan akun</p>
            <h1 className="mt-3 text-2xl font-bold text-slate-950">Lupa kata sandi?</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">Masukkan email akun Anda. Kami akan mengirim kode OTP 6 digit untuk verifikasi.</p>
            <form onSubmit={sendOtp} className="mt-7 space-y-4">
              <div>
                <label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Alamat email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="email" type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="nama@email.com" className="h-12 rounded-xl pl-10" />
                </div>
              </div>
              <Button disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">
                {busy ? "Mengirim kode OTP..." : "Kirim kode OTP"}
              </Button>
            </form>
          </>
        ) : (
          <>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Verifikasi email</p>
            <h1 className="mt-3 text-2xl font-bold text-slate-950">Masukkan kode OTP</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">Kode 6 digit dikirim ke <span className="font-semibold text-slate-700">{email}</span>. Masukkan kode lalu buat password baru.</p>
            <form onSubmit={verifyAndUpdate} className="mt-7 space-y-4">
              <div>
                <label htmlFor="otp" className="mb-2 block text-xs font-semibold text-slate-700">Kode OTP</label>
                <div className="relative">
                  <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={event => setOtp(event.target.value.replace(/\\D/g, "").slice(0, 6))} required minLength={6} maxLength={6} pattern="[0-9]{6}" placeholder="000000" className="h-12 rounded-xl pl-10 text-center text-lg tracking-[.35em]" />
                </div>
              </div>
              <div>
                <label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-700">Password baru</label>
                <div className="relative">
                  <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} required minLength={10} maxLength={72} autoComplete="new-password" placeholder="Minimal 10 karakter" className="h-12 rounded-xl pl-10 pr-11" />
                  <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm" className="mb-2 block text-xs font-semibold text-slate-700">Konfirmasi password baru</label>
                <Input id="confirm" type="password" value={confirm} onChange={event => setConfirm(event.target.value)} required minLength={10} maxLength={72} autoComplete="new-password" placeholder="Ulangi password baru" className="h-12 rounded-xl" />
              </div>
              <Button disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">
                {busy ? "Memverifikasi dan menyimpan..." : "Verifikasi OTP & ganti password"}
              </Button>
              <button type="button" disabled={busy} onClick={() => sendOtp()} className="w-full text-center text-xs font-semibold text-blue-700 disabled:opacity-50">
                Kirim ulang kode OTP
              </button>
            </form>
          </>
        )}

        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700">{error}</p>}
        {step !== "done" && (
          <Link href="/login" className="mt-7 flex items-center justify-center gap-2 text-xs font-semibold text-blue-700">
            <ArrowLeft size={14} /> Kembali ke halaman masuk
          </Link>
        )}
      </section>
    </main>
  );
}
