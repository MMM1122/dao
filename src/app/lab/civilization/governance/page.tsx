import type { Metadata } from "next";
import { GovernanceLab } from "@/components/civilization/GovernanceLab";

export const metadata: Metadata = { title: "治理 · Governance" };
export default function Page() { return <GovernanceLab />; }
