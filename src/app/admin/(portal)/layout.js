import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/adminSession";
import AdminShell from "./ui/AdminShell";

export default async function AdminPortalLayout({ children }) {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  return <AdminShell admin={admin}>{children}</AdminShell>;
}
