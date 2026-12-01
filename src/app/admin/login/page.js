"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/session").then((response) => {
      if (response.ok && !cancelled) router.replace("/admin/dashboard");
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [router]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      router.replace("/admin/dashboard");
    } catch (submitError) {
      setError(submitError.message || "Could not sign in. Try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5 py-10 text-gray-900">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-10">
        <Link href="/" className="text-sm text-gray-500 hover:text-black">← CampusTransit home</Link>
        <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-xl bg-gray-950 text-2xl text-white">🚌</div>
        <p className="mt-7 text-sm font-semibold text-black">CAMPUS TRANSIT ADMIN</p>
        <h1 className="mt-2 text-2xl font-bold">Admin sign in</h1>
        <p className="mt-2 text-sm text-gray-500">Sign in to review driver applications.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <label className="block text-sm font-medium">Email address
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-black focus:ring-2 focus:ring-gray-100" />
          </label>
          <label className="block text-sm font-medium">Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-black focus:ring-2 focus:ring-gray-100" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-black px-4 py-3 font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting ? "Signing in…" : "Sign in to admin dashboard"}
          </button>
        </form>
      </section>
    </main>
  );
}
