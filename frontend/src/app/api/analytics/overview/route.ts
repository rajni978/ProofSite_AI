import { proxyAnalyticsRequest } from "@/lib/analytics-proxy";

export async function GET(request: Request) {
  return proxyAnalyticsRequest(request);
}
