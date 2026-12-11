import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import {
  createMilestone,
  deleteMilestone,
  listMilestones,
  updateMilestone,
} from "../controllers/milestones.controller";

export const milestonesRouter = Router();

milestonesRouter.use(authenticate, authorizeRoles("ADMIN"));

milestonesRouter.get("/", listMilestones);
milestonesRouter.post("/", createMilestone);
milestonesRouter.patch("/:milestoneId", updateMilestone);
milestonesRouter.delete("/:milestoneId", deleteMilestone);
