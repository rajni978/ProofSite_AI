import { proxyAIVerificationRequest } from "@/lib/ai-verifications-proxy";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; findingId: string }> },
) {
  const { id, findingId } = await params;
  return proxyAIVerificationRequest(
    request,
    `/${encodeURIComponent(id)}/findings/${encodeURIComponent(findingId)}/review`,
    "PATCH",
  );
}
