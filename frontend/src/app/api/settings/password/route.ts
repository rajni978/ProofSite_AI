import { proxyAccountSettingsRequest } from "@/lib/account-settings-proxy";

export async function PUT(request: Request) {
  return proxyAccountSettingsRequest(request, "password");
}
