import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import { getAnalyticsOverview } from "../controllers/analytics.controller";

export const analyticsRouter = Router();

analyticsRouter.use(authenticate, authorizeRoles("ADMIN"));

analyticsRouter.get("/overview", getAnalyticsOverview);
