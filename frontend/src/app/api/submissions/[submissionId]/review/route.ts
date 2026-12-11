import { proxySubmissionsRequest } from "@/lib/submissions-proxy";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ submissionId: string }> },
) {
  const { submissionId } = await params;

  return proxySubmissionsRequest(
    request,
    "review",
    "PATCH",
    submissionId,
  );
}
