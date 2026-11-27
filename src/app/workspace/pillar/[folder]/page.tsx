import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getFolderMeta } from "@/features/mango-space/constants";
import { PillarWindowClient } from "@/features/mango-space/PillarWindowClient";
import type { CrmFolder } from "@/types/workspace";

interface PillarPageProps {
  params: Promise<{ folder: string }>;
}

export function generateStaticParams() {
  return [{ folder: "empire" }, { folder: "cashflow" }];
}

export async function generateMetadata({
  params,
}: PillarPageProps): Promise<Metadata> {
  const { folder } = await params;
  if (folder !== "empire" && folder !== "cashflow") {
    return { title: "Mango Pillar" };
  }
  const meta = getFolderMeta(folder);
  return {
    title: `${meta.title} · Plans, Notes, Leads & Funnel`,
    description: meta.subtitle,
  };
}

export default async function PillarPage({ params }: PillarPageProps) {
  const { folder } = await params;
  if (folder !== "empire" && folder !== "cashflow") {
    notFound();
  }
  return <PillarWindowClient folder={folder as CrmFolder} />;
}
