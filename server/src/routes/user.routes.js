import { Router } from "express";
import * as controller from "../controllers/user.controller.js";
import { validateId } from "../middleware/validateId.js";

const router = Router();

router.get("/", controller.getUsers);
router.get("/:id", validateId, controller.getUser);

export default router; 