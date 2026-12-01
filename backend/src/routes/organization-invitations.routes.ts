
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
  authorizeRoles("ADMIN"),
  createInvitation,
);
// import { Router } from "express";
// import { authenticate } from "../middleware/authenticate";
// import { authorizeRoles } from "../middleware/authorize-roles";
// import { createInvitation } from "../controllers/organization-invitations.controller";

// export const organizationInvitationsRouter = Router();

// organizationInvitationsRouter.use(
//   authenticate,
//   authorizeRoles("ADMIN"),
// );

// organizationInvitationsRouter.post("/", createInvitation);
