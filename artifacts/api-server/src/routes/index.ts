import { Router, type IRouter } from "express";
import healthRouter from "./health";
import extrasRouter from "./extras";
import registerRouter from "./register";
import orderStatusRouter from "./orderStatus";
import migrateRouter from "./migrate";

const router: IRouter = Router();

router.use(healthRouter);
router.use(extrasRouter);
router.use(registerRouter);
router.use(orderStatusRouter);
router.use(migrateRouter);

export default router;
