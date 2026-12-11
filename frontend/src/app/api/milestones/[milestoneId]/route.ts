import { proxyMilestoneRequest } from "@/lib/milestones-proxy";

type Context = {
  params: Promise<{ milestoneId: string }>;
};

export async function PATCH(request: Request, { params }: Context) {
  const { milestoneId } = await params;
  return proxyMilestoneRequest(request, "PATCH", milestoneId);
}

export async function DELETE(request: Request, { params }: Context) {
  const { milestoneId } = await params;
  return proxyMilestoneRequest(request, "DELETE", milestoneId);
}
