const express = require("express");
const { getProductsByUser } = require("../controllers/userController");

const router = express.Router();

router.get("/:id/products", getProductsByUser);

module.exports = router;
