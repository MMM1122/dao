import type { Metadata } from "next";
import { CivilizationHome } from "@/components/civilization/CivilizationHome";

export const metadata: Metadata = { title: "文明运行时 · Civilization Runtime" };
export default function Page() { return <CivilizationHome />; }
