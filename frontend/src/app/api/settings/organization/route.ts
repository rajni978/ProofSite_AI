import { proxyOrganizationSettingsRequest } from "@/lib/settings-proxy";

export async function GET(request: Request) {
  return proxyOrganizationSettingsRequest(request);
}

export async function PUT(request: Request) {
  return proxyOrganizationSettingsRequest(request);
}
