import { Router, type IRouter } from "express";
import healthRouter from "./health";
import extrasRouter from "./extras";

const router: IRouter = Router();

router.use(healthRouter);
router.use(extrasRouter);

export default router;
