"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { ToolCard } from "@/components/shared/ToolCard";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/FormFields";
import { HUBS, TOOLS, getToolsByHub, searchTools } from "@/lib/tools";

export function ToolsCatalogClient() {
  const [filter, setFilter] = useState("");

  const filteredTools = useMemo(() => {
    if (!filter.trim()) return TOOLS;
    return searchTools(filter);
  }, [filter]);

  const scrollToHub = (hubId: string) => {
    const el = document.getElementById(`hub-${hubId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-text">
          All tools
        </h1>
        <div className="relative flex items-center">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted"
          />
          <Input
            aria-label="Filter tools"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter tools by name or keyword..."
            className="pl-10 bg-surface"
          />
        </div>
      </div>

      <div className="sticky top-[61px] z-10 -mx-4 bg-canvas/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap gap-2">
          {HUBS.map((hub) => (
            <Chip key={hub.id} onClick={() => scrollToHub(hub.id)}>
              {hub.name}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        {HUBS.map((hub) => {
          const allHubTools = getToolsByHub(hub.id);
          const visibleHubTools = filter.trim()
            ? filteredTools.filter((t) => t.hub === hub.id)
            : allHubTools;

          if (filter.trim() && visibleHubTools.length === 0) {
            return null;
          }

          const tint = HUB_TINT_CLASSES[hub.tint];

          return (
            <section
              key={hub.id}
              id={`hub-${hub.id}`}
              className="scroll-mt-28 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-sm ${tint.soft} ${tint.text}`}
                >
                  <ToolIcon name={hub.icon} className="h-4 w-4" />
                </span>
                <div className="flex-1">
                  <SectionHeader
                    title={hub.name}
                    count={visibleHubTools.length}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleHubTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
