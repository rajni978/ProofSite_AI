
import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import uploadProof from "../middleware/upload-proof";

import {
  createSubmission,
  getAssignedProjects,
  getMySubmissions,
  getSubmissionById,
  listOrganizationSubmissions,
  reviewSubmission,
} from "../controllers/submissions.controller";

export const submissionsRouter = Router();

submissionsRouter.use(authenticate);

submissionsRouter.get(
  "/projects",
  authorizeRoles("SUBCONTRACTOR"),
  getAssignedProjects,
);

submissionsRouter.post(
  "/",
  authorizeRoles("SUBCONTRACTOR"),
  uploadProof.array("images", 5),
  createSubmission,
);

submissionsRouter.patch(
  "/:submissionId/review",
  authorizeRoles("ADMIN"),
  reviewSubmission,
);

submissionsRouter.get(
  "/:submissionId",
  authorizeRoles("ADMIN"),
  getSubmissionById,
);

submissionsRouter.get(
  "/",
  authorizeRoles("ADMIN", "SUBCONTRACTOR"),
  getMySubmissions,
);
