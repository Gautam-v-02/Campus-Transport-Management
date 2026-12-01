import { notFound } from "next/navigation";
import AdminDriverManagement from "../../ui/AdminDriverManagement";

const sections = new Set(["pending", "approved", "rejected"]);

export default async function DriverStatusPage({ params }) {
  const { status } = await params;
  if (!sections.has(status)) notFound();
  return <AdminDriverManagement section={status} />;
}
