import type { Metadata } from "next";
import { CounterfactualLab } from "@/components/civilization/CounterfactualLab";

export const metadata: Metadata = { title: "反事实 · Counterfactual Civilization" };
export default function Page() { return <CounterfactualLab />; }
