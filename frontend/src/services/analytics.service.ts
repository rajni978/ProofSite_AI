import { apiRequest } from "./api";
import type { AnalyticsOverview } from "@/types/analytics";

export function getAnalyticsOverview(): Promise<AnalyticsOverview> {
  return apiRequest<AnalyticsOverview>("/api/analytics/overview");
}
