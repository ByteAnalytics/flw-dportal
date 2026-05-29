import type { Metadata } from "next";
import "./globals.css";
import "swiper/css";
import "swiper/css/pagination";
import "swiper/css/navigation";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { Suspense } from "react";
import QueryProvider from "@/providers/QueryProvider";
import NextTopLoader from "nextjs-toploader";
import { EnvironmentHelper } from "@/lib/environment-utils";
import { AuthProvider } from "@/providers/AuthProvider";

export const metadata: Metadata = {
  title: EnvironmentHelper.getMetaTitle(),
  description: EnvironmentHelper.getMetaDescription("flw dportal"),
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const env = EnvironmentHelper.getCurrent();

  return (
    <html
      lang="en"
      className={`environment-${env}`}
      data-environment={env}
      suppressHydrationWarning
    >
      <body className="antialiased text-bl-base" suppressHydrationWarning>
        <NextTopLoader color="#AFEB2B" showSpinner={false} />
        <Suspense fallback={<div></div>}>
          <QueryProvider>
            <AuthProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </AuthProvider>
            <Toaster richColors position="top-right" closeButton />
          </QueryProvider>
        </Suspense>
      </body>
    </html>
  );
}
