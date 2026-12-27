import { z } from "zod";
const text = z.string().trim().min(1);
export const referenceUrlSchema = z
  .url({ protocol: /^https?$/ })
  .refine((address) => {
    const url = URL.parse(address);
    return url !== null && !url.username && !url.password;
  });
export const referenceSchema = z.strictObject({
  source: referenceUrlSchema,
  simulated: z.boolean().optional(),
  date: z.iso.date().optional(),
  methodology: text.optional(),
});
export function isSimulatedReference(
  reference: Pick<z.infer<typeof referenceSchema>, "source" | "simulated">,
) {
  const host = new URL(reference.source).hostname
    .toLowerCase()
    .replace(/\.$/, "");
  return (
    reference.simulated === true ||
    host === "example" ||
    host.endsWith(".example")
  );
}

export const measurementSourceSchema = z.enum([
  "first-party",
  "laboratory",
  "manufacturer",
  "independent-creator",
  "unverified",
]);
export const measurementSchema = referenceSchema.extend({
  protocolId: text.optional(),
  fps: z.number().positive(),
  preset: text,
  gameVersion: text.optional(),
  // Use the technology mode when enabled. Reserved states: disabled,
  // not-applicable and unknown. Omitted legacy values are also unknown.
  upscaling: text.optional(),
  frameGeneration: text.optional(),
});
