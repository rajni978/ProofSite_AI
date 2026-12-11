import { proxyAttendanceRequest } from "@/lib/attendance-proxy";

export async function GET(request: Request) {
  return proxyAttendanceRequest(request, "me", "GET");
}
