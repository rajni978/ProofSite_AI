import { proxyWorkersRequest } from "@/lib/workers-proxy";

export async function GET(request: Request) {
  return proxyWorkersRequest(request);
}
