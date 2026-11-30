import type { Metadata } from "next";
import { Dashboard } from "@/components/civilization/Dashboard";

export const metadata: Metadata = { title: "控制台 · Control Panel" };
export default function Page() { return <Dashboard />; }
