const express = require("express");
const { addRating, getRatingsForSeller } = require("../controllers/ratingsController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, addRating);
router.get("/seller/:seller_id", getRatingsForSeller);

module.exports = router;
