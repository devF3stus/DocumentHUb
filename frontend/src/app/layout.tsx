import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { RecentProvider } from "@/features/recent/RecentProvider";
import { PendingFilesProvider } from "@/lib/pendingFiles";
import { UnsavedChangesProvider } from "@/lib/unsavedChanges";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DocumentHub — Intelligent Document Processing",
  description: "Free, privacy-first web-based document processing platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-canvas text-text">
        <ThemeProvider>
          <RecentProvider>
            <PendingFilesProvider>
              <UnsavedChangesProvider>{children}</UnsavedChangesProvider>
            </PendingFilesProvider>
          </RecentProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
