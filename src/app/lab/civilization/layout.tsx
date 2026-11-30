import type { ReactNode } from "react";
import { CivNav } from "@/components/civilization/common";

export default function CivilizationLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <CivNav />
      {children}
    </>
  );
}
