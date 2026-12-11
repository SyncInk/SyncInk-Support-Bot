import React from "react";
import { getUpdatesFeedData } from "@/lib/updates-data";
import { UpdatesFeedClient } from "@/components/UpdatesFeedClient";

export const dynamic = "force-dynamic";

export default async function UpdatesPage() {
  const initialData = await getUpdatesFeedData();
  return <UpdatesFeedClient initialData={initialData} />;
}
