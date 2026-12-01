"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const navigation = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/drivers/pending", label: "Driver Requests" },
  { href: "/admin/drivers/approved", label: "Approved Drivers" },
  { href: "/admin/drivers/rejected", label: "Rejected Drivers" },
];

export default function AdminShell({ admin, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    await fetch("/api/admin/session", { method: "DELETE" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 md:flex">
      <aside className="flex w-full shrink-0 flex-col bg-gray-950 p-5 text-white md:min-h-screen md:w-64 md:p-6">
        <Link href="/admin/dashboard" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-xl">🚌</span>
          <span><span className="block font-bold">CampusTransit</span><span className="text-xs text-gray-400">Admin portal</span></span>
        </Link>
        <nav aria-label="Admin navigation" className="mt-7 grid grid-cols-2 gap-2 md:flex md:flex-col">
          {navigation.map((item) => {
            const active = pathname === item.href || (item.href === "/admin/dashboard" && pathname === "/admin/dashboard");
            return <Link key={item.href} href={item.href} className={`rounded-lg px-3 py-2.5 text-sm ${active ? "bg-white text-gray-950" : "text-gray-300 hover:bg-gray-800 hover:text-white"}`}>{item.label}</Link>;
          })}
        </nav>
        <div className="mt-5 flex items-center justify-between border-t border-gray-800 pt-5 md:mt-auto">
          <div className="min-w-0"><p className="truncate text-sm font-medium">{admin.name}</p><p className="truncate text-xs text-gray-400">{admin.email}</p></div>
          <button onClick={signOut} disabled={isSigningOut} className="ml-3 rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-200 hover:bg-gray-800 disabled:opacity-60">{isSigningOut ? "Signing out…" : "Logout"}</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 sm:p-8">{children}</main>
    </div>
  );
}
