"use client";

import RecentActivityTable from "./AdminRecentActivityTable";
import TeamsSidebar from "./AdminTeams";
import { StatCard } from "@/components/shared/StatCard";
import { ApiResponse } from "@/types";
import { DashboardApiItem } from ".";
import { useGet } from "@/hooks/use-queries";
import { RecentActivity, TeamSummary } from "@/types/dashboard";
import { useMemo } from "react";

interface AdminActivityEntry {
  id: string;
  activity_type: string;
  user_email: string;
  process_name: string;
  status: "completed" | "failed" | "info";
  timestamp: string;
}

interface AdminActivityResponse {
  page: number;
  page_size: number;
  total: number;
  pages: number;
  data: AdminActivityEntry[];
}

const formatProcessLabel = (entry: AdminActivityEntry) => {
  if (entry.process_name) {
    return entry.process_name;
  }

  return entry.activity_type.replace(/_/g, " ");
};

const getEmailInitials = (email: string) => {
  const source = email.split("@")[0] ?? email;
  const parts = source
    .split(/[._-]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
};

const AdminDashboard = () => {
  const { data, isLoading: dashboardLoading } = useGet<
    ApiResponse<DashboardApiItem>
  >(["dashboard"], `/me/dashboard`, {
    staleTime: 0,
    refetchOnMount: "always",
  });
  const { data: adminActivityData, isLoading: activitiesLoading } = useGet<
    ApiResponse<AdminActivityResponse>
  >(["admin-dashboard-activities"], `/admin/activities?page=1&page_size=5`, {
    staleTime: 0,
    refetchOnMount: "always",
  });

  const dashboardData = data?.data;
  const recentActivities = useMemo<RecentActivity[]>(() => {
    const activities = adminActivityData?.data?.data ?? [];

    return activities.map((activity) => ({
      id: activity.id,
      user: {
        id: activity.user_email,
        name: activity.user_email,
        initials: getEmailInitials(activity.user_email),
      },
      process: formatProcessLabel(activity),
      status: activity.status,
      time: activity.timestamp,
    }));
  }, [adminActivityData]);

  const teams = useMemo<TeamSummary[]>(() => {
    const dashboardTeams = dashboardData?.teams ?? [];

    return dashboardTeams.map((team) => ({
      id: team.id,
      name: team.name,
      color: "",
      processes_count: team.process_count ?? 0,
      members_count: team.member_count ?? 0,
    }));
  }, [dashboardData?.teams]);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-[1.4rem] font-[700] text-[#111827]">Dashboard</h2>
        <p className="font-[500] text-sm text-[#6B7280] mt-1">
          Overview of operations automation
        </p>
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

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="w-full lg:flex-1 min-w-0">
          <RecentActivityTable
            activities={recentActivities}
            isLoading={dashboardLoading || activitiesLoading}
          />
        </div>
        <div className="w-full lg:w-[320px] shrink-0">
          <TeamsSidebar teams={teams} isLoading={dashboardLoading} />
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
