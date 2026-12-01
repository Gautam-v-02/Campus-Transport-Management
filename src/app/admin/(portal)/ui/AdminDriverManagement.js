"use client";

/* eslint-disable @next/next/no-img-element -- Authenticated document routes must bypass Next's image proxy. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const labels = {
  dashboard: "Dashboard",
  pending: "Driver Requests",
  approved: "Approved Drivers",
  rejected: "Rejected Drivers",
};

const dateText = (value) => value ? new Date(value).toLocaleString() : "—";

function StatusBadge({ status }) {
  const classes = status === "approved" ? "bg-emerald-100 text-emerald-800"
    : status === "pending" ? "bg-amber-100 text-amber-800"
      : status === "deactivated" ? "bg-gray-200 text-gray-700" : "bg-red-100 text-red-700";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${classes}`}>{status}</span>;
}

function DriverDetails({ driver, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="driver-details-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Driver application</p><h2 id="driver-details-title" className="mt-1 text-xl font-bold">{driver.name}</h2></div>
          <button onClick={onClose} aria-label="Close details" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">Close</button>
        </div>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-gray-500">Email</dt><dd className="mt-1 break-all font-medium">{driver.email}</dd></div>
          <div><dt className="text-gray-500">Phone</dt><dd className="mt-1 font-medium">{driver.phone}</dd></div>
          <div><dt className="text-gray-500">Employee ID</dt><dd className="mt-1 font-medium">{driver.employeeId || "—"}</dd></div>
          <div><dt className="text-gray-500">Driving licence</dt><dd className="mt-1 font-medium">{driver.licenseNumber || "—"}</dd></div>
          <div><dt className="text-gray-500">Registered</dt><dd className="mt-1 font-medium">{dateText(driver.createdAt)}</dd></div>
          <div><dt className="text-gray-500">Status</dt><dd className="mt-1"><StatusBadge status={driver.status} /></dd></div>
          {driver.verifiedAt && <div><dt className="text-gray-500">Approved</dt><dd className="mt-1 font-medium">{dateText(driver.verifiedAt)}</dd></div>}
          {driver.rejectedAt && <div><dt className="text-gray-500">Rejected</dt><dd className="mt-1 font-medium">{dateText(driver.rejectedAt)}</dd></div>}
          {driver.rejectionReason && <div className="sm:col-span-2"><dt className="text-gray-500">Rejection reason</dt><dd className="mt-1 font-medium">{driver.rejectionReason}</dd></div>}
        </dl>
        {driver.profilePhoto?.id && <div className="mt-5"><p className="mb-2 text-sm font-medium">Profile photo</p><img src={`/api/admin/drivers/${driver.id}/documents/photo`} alt={`${driver.name} profile`} className="h-28 w-28 rounded-xl border border-gray-200 object-cover" /></div>}
        {driver.licenseDocument?.id && <a href={`/api/admin/drivers/${driver.id}/documents/license`} target="_blank" rel="noreferrer" className="mt-5 inline-flex rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:border-black">View driving licence document</a>}
      </section>
    </div>
  );
}

function DriverTable({ drivers, section, onAction, busyId, onView }) {
  if (!drivers.length) return <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">No {labels[section].toLowerCase()} at the moment.</div>;
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500"><tr>
          <th className="px-4 py-3 font-semibold">Driver</th><th className="px-4 py-3 font-semibold">Phone</th><th className="px-4 py-3 font-semibold">Employee ID</th><th className="px-4 py-3 font-semibold">Licence</th><th className="px-4 py-3 font-semibold">Registered</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Actions</th>
        </tr></thead>
        <tbody className="divide-y divide-gray-100">
          {drivers.map((driver) => (
            <tr key={driver.id}>
              <td className="px-4 py-3"><div className="flex items-center gap-3">
                {driver.profilePhoto?.id ? <img src={`/api/admin/drivers/${driver.id}/documents/photo`} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-full bg-gray-100 font-semibold text-gray-600">{driver.name?.slice(0, 1).toUpperCase()}</span>}
                <span className="min-w-0"><span className="block font-semibold text-gray-900">{driver.name}</span><span className="block max-w-48 truncate text-xs text-gray-500">{driver.email}</span></span>
              </div></td>
              <td className="whitespace-nowrap px-4 py-3">{driver.phone || "—"}</td>
              <td className="px-4 py-3">{driver.employeeId || "—"}</td>
              <td className="px-4 py-3"><span className="block">{driver.licenseNumber || "—"}</span>{driver.licenseDocument?.id && <a href={`/api/admin/drivers/${driver.id}/documents/license`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-blue-700 underline">View document</a>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">{dateText(driver.createdAt)}</td>
              <td className="px-4 py-3"><StatusBadge status={driver.status} /></td>
              <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
                <button onClick={() => onView(driver)} className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold hover:border-black">Details</button>
                {section === "pending" && <>
                  <button onClick={() => onAction(driver, "approve")} disabled={busyId === driver.id} className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button>
                  <button onClick={() => onAction(driver, "reject")} disabled={busyId === driver.id} className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Reject</button>
                </>}
                {section === "rejected" && <button onClick={() => onAction(driver, "approve")} disabled={busyId === driver.id} className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button>}
                {section === "approved" && driver.status === "approved" && <button onClick={() => onAction(driver, "deactivate")} disabled={busyId === driver.id} className="rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">Deactivate</button>}
                <button onClick={() => onAction(driver, "delete")} aria-label={`Delete ${driver.name}`} disabled={busyId === driver.id} className="rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">Delete</button>
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminDriverManagement({ section }) {
  const [stats, setStats] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setError("");
    setIsLoading(true);
    try {
      const statsResponse = await fetch("/api/admin/drivers/stats", { cache: "no-store" });
      const statsData = await statsResponse.json();
      if (!statsResponse.ok) throw new Error(statsData.error || "Could not load dashboard data.");
      setStats(statsData);
      if (section !== "dashboard") {
        const response = await fetch(`/api/admin/drivers?status=${section}`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load driver applications.");
        setDrivers(result.drivers);
      }
    } catch (loadError) {
      setError(loadError.message || "Could not load driver applications.");
    } finally {
      setIsLoading(false);
    }
  }, [section]);

  // The effect starts a fetch; state changes happen only after the network resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function viewDetails(driver) {
    setSelected(driver);
    try {
      const response = await fetch(`/api/admin/drivers/${driver.id}`, { cache: "no-store" });
      const result = await response.json();
      if (response.ok) setSelected(result.driver);
    } catch { /* Keep the list details open if the detail request is unavailable. */ }
  }

  async function actOnDriver(driver, action) {
    if (action === "approve" && !window.confirm(`Approve ${driver.name}'s driver application?`)) return;
    if (action === "deactivate" && !window.confirm(`Deactivate ${driver.name}'s account? Their current session will stop working.`)) return;
    if (action === "delete" && !window.confirm(`Permanently delete ${driver.name}'s driver account? This frees the email, phone, Employee ID, and licence number for a new registration and deletes uploaded verification documents. Trip and report history will remain. This cannot be undone.`)) return;
    let reason;
    if (action === "reject") {
      reason = window.prompt(`Enter a rejection reason for ${driver.name}:`);
      if (reason === null) return;
      if (reason.trim().length < 3) { setError("Enter a rejection reason with at least 3 characters."); return; }
      if (!window.confirm(`Reject ${driver.name}'s application with this reason?`)) return;
    }
    setError("");
    setNotice("");
    setBusyId(driver.id);
    try {
      const response = await fetch(action === "delete" ? `/api/admin/drivers/${driver.id}` : `/api/admin/drivers/${driver.id}/${action}`, {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: action === "reject" ? { "Content-Type": "application/json" } : undefined,
        body: action === "reject" ? JSON.stringify({ reason }) : undefined,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Could not ${action} this driver.`);
      setNotice(action === "approve" ? `${driver.name} was approved.`
        : action === "reject" ? `${driver.name}'s application was rejected.`
          : action === "delete" ? result.cleanupWarning
            ? `${driver.name}'s account was deleted, but some related data could not be cleaned up.`
            : `${driver.name}'s account was permanently deleted. Its registration identifiers are available again.`
            : `${driver.name}'s account was deactivated.`);
      if (selected?.id === driver.id) setSelected(null);
      await load();
    } catch (actionError) {
      setError(actionError.message || `Could not ${action} this driver.`);
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">Driver management</p>
        <h1 className="mt-1 text-2xl font-bold">{labels[section]}</h1>
        <p className="mt-2 text-sm text-gray-600">{section === "dashboard" ? "Review driver registration activity and verification status." : `Review ${labels[section].toLowerCase()} and manage driver account access.`}</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      <section aria-label="Driver statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Total Drivers", "total"], ["Pending Requests", "pending"], ["Approved Drivers", "approved"], ["Rejected Drivers", "rejected"]].map(([label, key]) => (
          <div key={key} className="rounded-xl border border-gray-200 bg-white p-5"><p className="text-sm text-gray-500">{label}</p><p className="mt-2 text-3xl font-bold">{stats?.stats?.[key] ?? (isLoading ? "…" : "—")}</p></div>
        ))}
      </section>

      <section className="mt-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">{section === "dashboard" ? "Latest driver requests" : labels[section]}</h2><p className="mt-1 text-sm text-gray-500">{section === "dashboard" ? "The most recent applications waiting for verification." : `${drivers.length} driver account${drivers.length === 1 ? "" : "s"}`}</p></div>
          {section === "dashboard" && <Link href="/admin/drivers/pending" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold hover:border-black">View requests</Link>}
        </div>
        {isLoading ? <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500" role="status">Loading driver records…</div>
          : section === "dashboard" ? <DriverTable drivers={stats?.latest || []} section="dashboard" onAction={actOnDriver} busyId={busyId} onView={viewDetails} />
            : <DriverTable drivers={drivers} section={section} onAction={actOnDriver} busyId={busyId} onView={viewDetails} />}
      </section>
      {selected && <DriverDetails driver={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
