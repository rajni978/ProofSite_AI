
import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";

import {
  createProject,
  getProject,
  listProjects,
  updateProject,
} from "../controllers/projects.controller";

import {
     assignSubcontractor,
  listOrganizationSubcontractors,
  listProjectAssignments,
  removeProjectAssignment,
} from "../controllers/project-assignments.controller";

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get(
  "/subcontractors",
  authorizeRoles("ADMIN"),
  listOrganizationSubcontractors,
);

projectsRouter.post("/", authorizeRoles("ADMIN"), createProject);

projectsRouter.post(
  "/:projectId/assignments",
  authorizeRoles("ADMIN"),
  assignSubcontractor,
);

projectsRouter.get(
  "/:projectId/assignments",
  authorizeRoles("ADMIN"),
  listProjectAssignments,
);

projectsRouter.delete(
  "/:projectId/assignments/:assignmentId",
  authorizeRoles("ADMIN"),
  removeProjectAssignment,
);

projectsRouter.get("/", listProjects);
projectsRouter.get("/:projectId", getProject);

projectsRouter.patch(
  "/:projectId",
  authorizeRoles("ADMIN"),
  updateProject,
);
