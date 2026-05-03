const Product = require("../models/Product");
const User = require("../models/User");

const getProductsByUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.query;

    const where = { seller_id: id };

    if (status && ["available", "sold"].includes(status)) {
      where.status = status;
    }

    const products = await Product.findAll({
      where,
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProductsByUser,
};
