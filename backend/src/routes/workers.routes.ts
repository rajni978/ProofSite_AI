
import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import { listWorkers } from "../controllers/workers.controller";
import { listMyWorkerAssignments } from "../controllers/worker-project-assignments.controller";

export const workersRouter = Router();

workersRouter.use(authenticate);

workersRouter.get(
  "/me/projects",
  authorizeRoles("WORKER"),
  listMyWorkerAssignments,
);

workersRouter.get(
  "/",
  authorizeRoles("ADMIN", "SUBCONTRACTOR"),
  listWorkers,
);
