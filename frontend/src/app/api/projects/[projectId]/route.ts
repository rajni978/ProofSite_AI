import { proxyProjectRequest } from "@/lib/projects-proxy";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  return proxyProjectRequest(request, projectId, "GET");
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  return proxyProjectRequest(request, projectId, "PATCH");
}