import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import {
  addAIAdminNote,
  getAIVerificationDetails,
  getAIVerificationStatus,
  getAIVerificationSummary,
  listAIVerifications,
  reanalyzeSubmission,
  reviewAIFinding,
} from "../controllers/ai-verifications.controller";

export const aiVerificationsRouter = Router();

aiVerificationsRouter.use(authenticate, authorizeRoles("ADMIN"));

aiVerificationsRouter.get("/status", getAIVerificationStatus);
aiVerificationsRouter.get("/summary", getAIVerificationSummary);
aiVerificationsRouter.get("/", listAIVerifications);
aiVerificationsRouter.post("/:submissionId/reanalyze", reanalyzeSubmission);
aiVerificationsRouter.patch(
  "/:analysisId/findings/:findingId/review",
  reviewAIFinding,
);
aiVerificationsRouter.post("/:analysisId/notes", addAIAdminNote);
aiVerificationsRouter.get("/:submissionId", getAIVerificationDetails);
