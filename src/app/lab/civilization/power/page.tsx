import type { Metadata } from "next";
import { PowerLab } from "@/components/civilization/PowerLab";

export const metadata: Metadata = { title: "权力 · Power Distribution" };
export default function Page() { return <PowerLab />; }
