import { proxySubmissionsRequest } from "@/lib/submissions-proxy";

export async function GET(request: Request) {
  return proxySubmissionsRequest(request, "list", "GET");
}
