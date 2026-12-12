import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EdaTab from "./EdaTab";
import TransparencyTab from "./TransparencyTab";

export default function ForJudgesTab({ subTab = "eda", onSubTabChange }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="prose-measure space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-[32px] sm:leading-tight">
            Under the hood
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Catalog distributions, data cleaning audit, and unseen benchmark ablation results.
          </p>
        </div>

        <Tabs value={subTab} onValueChange={onSubTabChange}>
          <TabsList>
            <TabsTrigger value="eda">Data insights</TabsTrigger>
            <TabsTrigger value="transparency">Model results</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Tabs value={subTab} onValueChange={onSubTabChange}>
        <TabsContent value="eda" className="mt-0">
          <EdaTab />
        </TabsContent>
        <TabsContent value="transparency" className="mt-0">
          <TransparencyTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
