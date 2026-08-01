import AppLayout from "@/components/dashboard/navigation/AppLayout";
import { AuthProvider } from "@/providers/AuthProvider";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <AppLayout>{children}</AppLayout>
    </AuthProvider>
  );
}
