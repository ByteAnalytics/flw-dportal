"use client";

import { useRouter } from "nextjs-toploader/app";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/shared/StatCard";
import { RecentActivitiesTable, RecentActivity } from "./RecentActivities";
import { ApiResponse } from "@/types";
import { useGet } from "@/hooks/use-queries";
import { UserDashboardSkeleton } from "@/skeleton";
import { useAuthStore } from "@/stores/auth-store";
import AdminDashboard from "./AdminDashboard";
import { isAdminUser } from "@/lib/auth";

export interface DashboardApiItem {
  stats: {
    team_members_count: number;
    processes_count: number;
    executed_today_count: number;
    api_connections_count: number;
  };
  recent_activities: RecentActivity[];
  teams: {
    id: string;
    name: string;
    member_count: number;
    process_count: number;
  }[];
}

const Dashboard = () => {
  const router = useRouter();

  const { user, isHydrated, isLoading: authLoading } = useAuthStore((s) => s);
  const displayName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  const isAdmin = isAdminUser(user);

  const { data, isLoading: dashboardLoading } = useGet<
    ApiResponse<DashboardApiItem>
  >(["dashboard"], `/me/dashboard`, {
    staleTime: 0,
    refetchOnMount: "always",
    enabled: !isAdmin,
  });

  const dashboardData = data?.data;

  const handleRun = () => {
    router.push(`/dashboard/run-process`);
  };

  if (!isHydrated || authLoading) return <UserDashboardSkeleton />;

  if (isAdmin) return <AdminDashboard />;

  if (dashboardLoading) return <UserDashboardSkeleton />;

  return (
    <div className="min-h-screen">
      <div className="flex flex-wrap gap-4 items-center justify-between mb-8">
        <div className="mb-6">
          <h1 className="text-[1.4rem] font-bold text-gray-900">
            {displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          <p className="text-InfraMuted font-[500] text-sm mt-0.5">
            Here are your team&apos;s processes and recent activity
          </p>
        </div>

        <Button
          onClick={() => handleRun()}
          className="ms-auto bg-[#E8A020] hover:bg-[#D4911A] h-[40px] text-[12px] font-semibold px-4 rounded-[8px] flex items-center gap-1.5"
        >
          <Play className="w-3 h-3 fill-white" />
          Run a process
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-8">
        <StatCard
          title="My Processes"
          value={dashboardData?.stats?.processes_count?.toString() ?? "0"}
        />
        <StatCard
          title="Executions Today"
          value={dashboardData?.stats?.executed_today_count?.toString() ?? "0"}
        />
        <StatCard
          title="API Connections"
          value={dashboardData?.stats?.api_connections_count?.toString() ?? "0"}
        />
        <StatCard
          title="Team Members"
          value={dashboardData?.stats?.team_members_count?.toString?.() ?? "0"}
        />
      </div>
      <RecentActivitiesTable />
    </div>
  );
};

export default Dashboard;
