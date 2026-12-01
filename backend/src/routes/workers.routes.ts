import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import { listWorkers } from "../controllers/workers.controller";

export const workersRouter = Router();

workersRouter.use(authenticate);
workersRouter.use(authorizeRoles("ADMIN"));

workersRouter.get("/", listWorkers);
