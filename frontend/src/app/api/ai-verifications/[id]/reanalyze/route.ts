import { proxyAIVerificationRequest } from "@/lib/ai-verifications-proxy";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAIVerificationRequest(
    request,
    `/${encodeURIComponent(id)}/reanalyze`,
    "POST",
  );
}
