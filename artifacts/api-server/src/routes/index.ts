import { Router, type IRouter } from "express";
import healthRouter from "./health";
import extrasRouter from "./extras";
import registerRouter from "./register";

const router: IRouter = Router();

router.use(healthRouter);
router.use(extrasRouter);
router.use(registerRouter);

export default router;
