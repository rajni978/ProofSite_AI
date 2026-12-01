import { proxySubcontractorsRequest } from "@/lib/projects-proxy";

export async function GET() {
  return proxySubcontractorsRequest();
}