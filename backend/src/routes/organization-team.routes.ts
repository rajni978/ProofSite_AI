import { Router } from "express";
import { listOrganizationTeam } from "../controllers/organization-team.controller";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";

export const organizationTeamRouter = Router();

organizationTeamRouter.use(authenticate);
organizationTeamRouter.use(authorizeRoles("ADMIN"));

organizationTeamRouter.get("/", listOrganizationTeam);
