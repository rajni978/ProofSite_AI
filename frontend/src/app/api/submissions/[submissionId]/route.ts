import { proxySubmissionsRequest } from "@/lib/submissions-proxy";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ submissionId: string }> },
) {
  const { submissionId } = await params;

  return proxySubmissionsRequest(
    request,
    "detail",
    "GET",
    submissionId,
  );
}
