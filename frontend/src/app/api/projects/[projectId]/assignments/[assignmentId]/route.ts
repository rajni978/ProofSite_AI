import { proxyProjectAssignmentsRequest } from "@/lib/projects-proxy";

export async function DELETE(
  request: Request,
  {
    params,
  }: {
    params: Promise<{
      projectId: string;
      assignmentId: string;
    }>;
  },
) {
  const { projectId, assignmentId } = await params;

  return proxyProjectAssignmentsRequest(
    request,
    projectId,
    "DELETE",
    assignmentId,
  );
}