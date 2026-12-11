import { proxyMilestoneRequest } from "@/lib/milestones-proxy";

export async function GET(request: Request) {
  return proxyMilestoneRequest(request, "GET");
}

export async function POST(request: Request) {
  return proxyMilestoneRequest(request, "POST");
}
