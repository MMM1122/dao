import type { Metadata } from "next";
import { NotebookView } from "@/components/layout/NotebookView";

export const metadata: Metadata = { title: "笔记 · Notebook" };

export default function Page() {
  return <NotebookView />;
}
