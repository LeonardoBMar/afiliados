import { isDevelopment } from "@/lib/env/server";
import { readShowcaseFilters, writeShowcaseFilters } from "./filters";
import { readShowcase } from "./read-showcase.server";
import { ShowcaseControls } from "./showcase-controls";
import { ShowcaseCards } from "./showcase-results";

export async function ShowcaseSection({
  searchParams,
  guidedAvailable = false,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  guidedAvailable?: boolean;
}) {
  const params = new URLSearchParams();
  for (const [name, values] of Object.entries(await searchParams)) {
    for (const value of [values].flat()) {
      if (value !== undefined) params.append(name, value);
    }
  }
  const filters = readShowcaseFilters(params);
  const initial = await readShowcase(filters, params).catch(() => null);

  return (
    <ShowcaseControls
      initialKey={writeShowcaseFilters(filters).toString()}
      initialResult={
        initial?.status === "available"
          ? {
              status: "rendered",
              content: (
                <ShowcaseCards result={initial} simulation={isDevelopment} />
              ),
            }
          : initial
      }
      initialScenario={isDevelopment ? params.get("vitrineCenario") : null}
      simulation={isDevelopment}
      guidedAvailable={guidedAvailable}
    />
  );
}
