import { proxyAttendanceRequest } from "@/lib/attendance-proxy";

export async function GET(request: Request) {
  return proxyAttendanceRequest(request, "list", "GET");
}

export async function POST(request: Request) {
  return proxyAttendanceRequest(request, "check-in", "POST");
}
