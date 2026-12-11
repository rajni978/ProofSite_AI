import { proxyAIVerificationRequest } from "@/lib/ai-verifications-proxy";

export async function GET(request: Request) {
  return proxyAIVerificationRequest(request, "/summary", "GET");
}
