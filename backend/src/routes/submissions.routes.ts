
import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import uploadProof from "../middleware/upload-proof";

import {
  createSubmission,
  getAssignedProjects,
  getMySubmissions,
} from "../controllers/submissions.controller";

export const submissionsRouter = Router();

submissionsRouter.use(
  authenticate,
  authorizeRoles("SUBCONTRACTOR"),
);

submissionsRouter.get("/projects", getAssignedProjects);

submissionsRouter.post(
  "/",
  uploadProof.array("images", 5),
  createSubmission,
);

submissionsRouter.get("/", getMySubmissions);
