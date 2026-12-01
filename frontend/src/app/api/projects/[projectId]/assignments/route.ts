import { proxyProjectAssignmentsRequest } from "@/lib/projects-proxy";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;

  return proxyProjectAssignmentsRequest(
    request,
    projectId,
    "GET",
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;

  return proxyProjectAssignmentsRequest(
    request,
    projectId,
    "POST",
  );
}