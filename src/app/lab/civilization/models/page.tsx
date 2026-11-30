import type { Metadata } from "next";
import { ModelsLab } from "@/components/civilization/ModelsLab";

export const metadata: Metadata = { title: "演化模型 · Evolution Models" };
export default function Page() { return <ModelsLab />; }
