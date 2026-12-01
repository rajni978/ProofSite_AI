import { proxyProjectsRequest } from "@/lib/projects-proxy";

export async function GET(request: Request) {
  return proxyProjectsRequest(request, "list", "GET");
}

export async function POST(request: Request) {
  return proxyProjectsRequest(request, "create", "POST");
}
