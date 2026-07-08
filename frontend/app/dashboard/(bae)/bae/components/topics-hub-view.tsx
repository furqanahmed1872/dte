"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BAE_TOPICS_TABS } from "@/lib/bae/navigation";
import { TopicsView } from "./topics-view";
import { SourcesView } from "./sources-view";
import { TierSourceRegistrySettings } from "./tier-source-registry-settings";

const VALID_TABS = new Set(BAE_TOPICS_TABS.map((t) => t.id));

export function TopicsHubView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const activeTab = tabParam && VALID_TABS.has(tabParam) ? tabParam : "topics";

  function handleTabChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.replace(`/dashboard/bae/topics?${params.toString()}`, { scroll: false });
  }

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
      <TabsList>
        {BAE_TOPICS_TABS.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="topics" className="mt-0">
        <TopicsView />
      </TabsContent>
      <TabsContent value="sources" className="mt-0">
        <SourcesView />
      </TabsContent>
      <TabsContent value="registry" className="mt-0">
        <TierSourceRegistrySettings />
      </TabsContent>
    </Tabs>
  );
}
