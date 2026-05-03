const express = require("express");
const { sendMessage, getMessages, getConversations } = require("../controllers/messageController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/conversations", protect, getConversations);
router.get("/", protect, getMessages);
router.post("/", protect, sendMessage);

module.exports = router;
