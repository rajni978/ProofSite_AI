import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { authorizeRoles } from "../middleware/authorize-roles";
import {
  createPayment,
  deletePayment,
  listPayments,
  updatePayment,
} from "../controllers/payments.controller";

export const paymentsRouter = Router();

paymentsRouter.use(authenticate, authorizeRoles("ADMIN"));

paymentsRouter.get("/", listPayments);
paymentsRouter.post("/", createPayment);
paymentsRouter.patch("/:paymentId", updatePayment);
paymentsRouter.delete("/:paymentId", deletePayment);
