"use client";

import React, { useMemo } from "react";
import { Brand } from "@/components/shared/Brand";
import AlertModal from "@/components/shared/AlertModal";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { navItems } from "@/constants/navigation";
import { AppSidebar } from "./AppSidebar";
import { MobileNav } from "./MobileNavigation";
import AppHeader from "./AppHeader";
import { useIdleWarning } from "@/hooks/use-idle-warning";

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  count?: number;
}

interface SidebarData {
  navMain: readonly NavItem[];
  logoIcon: React.ComponentType<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

interface AppLayoutProps {
  children: React.ReactNode;
}

const WARNING_DELAY_MS = 180000;
const IDLE_TIMEOUT_MS = 300000;
const COUNTDOWN_SECONDS = 120;

export default function AppLayout({ children }: AppLayoutProps) {
  const {
    isWarningOpen,
    formattedCountdown,
    handleContinue,
    handleAutoLogout,
  } = useIdleWarning();

  const sidebarData: SidebarData = useMemo(
    () => ({
      navMain: navItems,
      logoIcon: Brand,
    }),
    [],
  );

  return (
    <SidebarProvider>
      <AppSidebar data={sidebarData} />

      <SidebarInset className="w-full md:w-[900px]">
        <AppHeader />
        <main className="bg-[#FFFAFA] rounded-xl px-4 md:px-8 py-6 h-full">
          {children}
        </main>
      </SidebarInset>

      <MobileNav items={sidebarData.navMain} />

      <AlertModal
        isOpen={isWarningOpen}
        setIsOpen={() => undefined}
        description={`No activity detected. You will be logged out in ${formattedCountdown}.`}
        leftAction={{
          label: "Logout",
          onClick: handleAutoLogout,
          className: "border border-[#D1D5DB] bg-white text-[#111827]",
        }}
        rightAction={{
          label: "Continue",
          onClick: handleContinue,
          className: "bg-[#006F37]",
        }}
      />
    </SidebarProvider>
  );
}
