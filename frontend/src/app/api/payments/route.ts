import { proxyPaymentRequest } from "@/lib/payments-proxy";

export async function GET(request: Request) {
  return proxyPaymentRequest(request, "GET");
}

export async function POST(request: Request) {
  return proxyPaymentRequest(request, "POST");
}
