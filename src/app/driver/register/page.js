"use client";

import Link from "next/link";
import { useState } from "react";

const inputClass = "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black focus:ring-2 focus:ring-gray-100";
const passwordInputClass = inputClass.replace("mt-1.5 ", "");

export default function DriverRegistration() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setMessage("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/drivers/register", { method: "POST", body: new FormData(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your registration.");
      setMessage(result.message);
      form.reset();
    } catch (submitError) {
      setError(submitError.message || "Could not submit your registration.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5 py-10 text-gray-900">
      <section className="w-full max-w-3xl rounded-3xl bg-white p-7 shadow-xl sm:p-10">
        <Link href="/driver/login" className="text-sm text-gray-500 hover:text-black">← Back to driver sign in</Link>
        <p className="mt-7 text-sm font-semibold text-black">DRIVER MODULE</p>
        <h1 className="mt-2 text-2xl font-bold">Register as a driver</h1>
        <p className="mt-2 text-sm text-gray-500">Submit your details and licence for transport team verification.</p>

        {message ? (
          <div className="mt-7 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800" role="status">
            <p>{message}</p>
            <Link href="/driver/login" className="mt-4 inline-block font-semibold underline">Return to driver sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7 space-y-5" encType="multipart/form-data">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium">Full name<input name="name" type="text" autoComplete="name" required minLength={2} maxLength={100} className={inputClass} /></label>
              <label className="block text-sm font-medium">Email address<input name="email" type="email" autoComplete="email" required maxLength={254} className={inputClass} /></label>
              <label className="block text-sm font-medium">Mobile number<input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={24} className={inputClass} /></label>
              <label className="block text-sm font-medium">Employee ID / Driver ID<input name="employeeId" type="text" required minLength={2} maxLength={50} className={inputClass} /></label>
              <label className="block text-sm font-medium sm:col-span-2">Driving licence number<input name="licenseNumber" type="text" required minLength={4} maxLength={50} className={inputClass} /></label>
              <label className="block text-sm font-medium">Password
                <span className="relative mt-1.5 block">
                  <input name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={10} maxLength={200} className={`${passwordInputClass} pr-16`} />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-600 hover:text-black">{showPassword ? "Hide" : "Show"}</button>
                </span>
                <span className="mt-1 block text-xs text-gray-500">Use at least 10 characters.</span>
              </label>
              <label className="block text-sm font-medium">Confirm password
                <span className="relative mt-1.5 block">
                  <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" required minLength={10} maxLength={200} className={`${passwordInputClass} pr-16`} />
                  <button type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Hide confirmed password" : "Show confirmed password"} aria-pressed={showConfirmPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-600 hover:text-black">{showConfirmPassword ? "Hide" : "Show"}</button>
                </span>
              </label>
              <label className="block text-sm font-medium">Profile photo <span className="font-normal text-gray-500">(optional)</span><input name="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-medium" /><span className="mt-1 block text-xs text-gray-500">JPG, PNG, or WebP; up to 2 MB.</span></label>
              <label className="block text-sm font-medium">Driving licence document<input name="licenseDocument" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required className="mt-2 block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-medium" /><span className="mt-1 block text-xs text-gray-500">PDF, JPG, PNG, or WebP; up to 5 MB.</span></label>
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-black px-4 py-3 font-semibold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? "Submitting application…" : "Submit for verification"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
