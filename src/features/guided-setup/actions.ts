"use server";

import "server-only";
import { isDevelopment } from "@/lib/env/server";
import { previewRecommendation } from "@/features/recommendations/preview.server";
import { createGuidedConsultation } from "./consultation";
import type { GuidedConsultationAction } from "./schemas";

const consult = createGuidedConsultation(
  previewRecommendation,
  () => new Date(),
);

export const consultGuidedSetup: GuidedConsultationAction = async (
  submission,
) => {
  if (!isDevelopment) return { status: "error" };
  try {
    return await consult(submission);
  } catch {
    return { status: "error" };
  }
};
