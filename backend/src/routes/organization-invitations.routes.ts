
import { Router } from "express";
import {
  acceptInvitation,
  createInvitation,
} from "../controllers/organization-invitations.controller";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";

export const organizationInvitationsRouter = Router();

organizationInvitationsRouter.post("/accept", acceptInvitation);

organizationInvitationsRouter.post(
  "/",
  authenticate,
 authorizeRoles("ADMIN", "SUBCONTRACTOR"),
  createInvitation,
);
