
import cors from "cors";
import express from "express";

import { errorHandler } from "./middleware/error-handler";
import { notFoundHandler } from "./middleware/not-found";

import { authRouter } from "./routes/auth.routes";
import { healthRouter } from "./routes/health.routes";
import { onboardingRouter } from "./routes/onboarding.routes";
import { projectsRouter } from "./routes/projects.routes";
import { organizationInvitationsRouter } from "./routes/organization-invitations.routes";
import { submissionsRouter } from "./routes/submissions.routes";
import { workersRouter } from "./routes/workers.routes";
import { organizationTeamRouter } from "./routes/organization-team.routes";
import { attendanceRouter } from "./routes/attendance.routes";
import { aiVerificationsRouter } from "./routes/ai-verifications.routes";
import { milestonesRouter } from "./routes/milestones.routes";
import { paymentsRouter } from "./routes/payments.routes";
import { analyticsRouter } from "./routes/analytics.routes";
import { settingsRouter } from "./routes/settings.routes";

const app = express();

const frontendOrigin =
  process.env.FRONTEND_URL ?? "http://localhost:3000";

app.use(cors({ origin: frontendOrigin }));
app.use(express.json());

app.use("/api", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/onboarding", onboardingRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/organization-invitations", organizationInvitationsRouter);
app.use("/api/submissions", submissionsRouter);
app.use("/api/workers", workersRouter);
app.use("/api/organization/team", organizationTeamRouter);
app.use("/api/attendance", attendanceRouter);
app.use("/api/ai-verifications", aiVerificationsRouter);
app.use("/api/milestones", milestonesRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/settings", settingsRouter);
app.use(notFoundHandler);
app.use(errorHandler);



export default app;
