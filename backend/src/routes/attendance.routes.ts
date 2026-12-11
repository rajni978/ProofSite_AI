import { Router } from "express";

import {
  checkIn,
  checkOut,
  getMyAttendance,
  getAttendanceRecords,
} from "../controllers/attendance.controller";

import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";

export const attendanceRouter = Router();

attendanceRouter.use(authenticate);

attendanceRouter.post("/check-in", authorizeRoles("WORKER"), checkIn);
attendanceRouter.post("/check-out", authorizeRoles("WORKER"), checkOut);

attendanceRouter.get("/me", authorizeRoles("WORKER"), getMyAttendance);

attendanceRouter.get(
  "/",
  authorizeRoles("ADMIN", "SUBCONTRACTOR"),
  getAttendanceRecords,
);