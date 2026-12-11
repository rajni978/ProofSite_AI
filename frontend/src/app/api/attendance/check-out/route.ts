import { proxyAttendanceRequest } from "@/lib/attendance-proxy";

export async function POST(request: Request) {
  return proxyAttendanceRequest(request, "check-out", "POST");
}
