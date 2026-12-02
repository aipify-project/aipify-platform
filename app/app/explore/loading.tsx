import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export default function ExploreLoading() {
  return (
    <div className={`${AppLayoutClasses.pageWidth} my-8 space-y-4`} aria-busy="true">
      <AipifyLoader centered />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-56 rounded-xl border border-aipify-border bg-aipify-surface-muted motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}
