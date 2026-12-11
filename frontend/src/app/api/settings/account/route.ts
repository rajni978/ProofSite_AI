import { proxyAccountSettingsRequest } from "@/lib/account-settings-proxy";

export async function GET(request: Request) {
  return proxyAccountSettingsRequest(request);
}

export async function PUT(request: Request) {
  return proxyAccountSettingsRequest(request);
}
