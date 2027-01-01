import { Router } from "express";
import { searchManga } from "../controllers/external.controller.js";

const router = Router();

router.get("/search", searchManga);

export default router;
