import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import {
  getOrganizationSettings,
  updateOrganizationSettings,
  getAdminAccount,
  updateAdminAccount,
  changeAdminPassword,
} from "../controllers/settings.controller";

export const settingsRouter = Router();

settingsRouter.use(authenticate, authorizeRoles("ADMIN"));

settingsRouter.get("/organization", getOrganizationSettings);
settingsRouter.put("/organization", updateOrganizationSettings);

settingsRouter.get("/account", getAdminAccount);
settingsRouter.put("/account", updateAdminAccount);
settingsRouter.put("/password", changeAdminPassword);
