import { proxyOrganizationTeamRequest } from "@/lib/organization-team-proxy";

export async function GET(request: Request) {
  return proxyOrganizationTeamRequest(request);
}
