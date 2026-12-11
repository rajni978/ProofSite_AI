import { apiRequest } from "./api";
import type {
  CreatePaymentInput,
  Payment,
  PaymentsResponse,
  PaymentStatus,
} from "@/types/payments";

export function listPayments(): Promise<PaymentsResponse> {
  return apiRequest<PaymentsResponse>("/api/payments");
}

export function createPayment(
  input: CreatePaymentInput,
): Promise<{ payment: Payment }> {
  return apiRequest("/api/payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updatePayment(
  id: string,
  input: { status?: PaymentStatus; note?: string },
): Promise<{ payment: Payment }> {
  return apiRequest(`/api/payments/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deletePayment(id: string): Promise<{ message: string }> {
  return apiRequest(`/api/payments/${id}`, {
    method: "DELETE",
  });
}
