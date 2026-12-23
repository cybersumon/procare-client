import type { Metadata } from "next";
import "react-toastify/dist/ReactToastify.css";
import "./globals.css";

import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "ProCare — Healthcare Appointments",
  description: "ProCare connects patients with verified specialists and healthcare facilities.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
