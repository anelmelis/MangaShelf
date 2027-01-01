import { Router } from "express";
import * as controller from "../controllers/library.controller.js";
import { validateId } from "../middleware/validateId.js";

const router = Router();

router.get("/", controller.getLibrary);
router.get("/:id", validateId, controller.getEntry);
router.post("/", controller.addEntry);
router.put("/:id", validateId, controller.editEntry);
router.delete("/:id", validateId, controller.removeEntry);

export default router;