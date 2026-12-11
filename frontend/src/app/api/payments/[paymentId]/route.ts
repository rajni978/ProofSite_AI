import { proxyPaymentRequest } from "@/lib/payments-proxy";

type Context = {
  params: Promise<{ paymentId: string }>;
};

export async function PATCH(request: Request, { params }: Context) {
  const { paymentId } = await params;
  return proxyPaymentRequest(request, "PATCH", paymentId);
}

export async function DELETE(request: Request, { params }: Context) {
  const { paymentId } = await params;
  return proxyPaymentRequest(request, "DELETE", paymentId);
}
