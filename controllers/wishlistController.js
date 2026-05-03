const { sequelize } = require("../config/db");
const Product = require("../models/Product");
const User = require("../models/User");
const Wishlist = require("../models/Wishlist");

const addToWishlist = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { product_id } = req.body;

    if (!product_id) {
      await transaction.rollback();
      return res.status(400).json({ message: "product_id is required." });
    }

    const product = await Product.findByPk(product_id, { transaction });

    if (!product) {
      await transaction.rollback();
      return res.status(404).json({ message: "Product not found." });
    }

    const existingWishlist = await Wishlist.findOne({
      where: {
        user_id: req.user.id,
        product_id,
      },
      transaction,
    });

    if (existingWishlist) {
      await transaction.rollback();
      return res.status(400).json({ message: "Product is already in your wishlist." });
    }

    const wishlistItem = await Wishlist.create(
      {
        user_id: req.user.id,
        product_id,
      },
      { transaction }
    );

    await product.increment("wishlist_count", { by: 1, transaction });

    await transaction.commit();

    const wishlistProduct = await Product.findByPk(product_id, {
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
    });

    res.status(201).json({
      message: "Product added to wishlist.",
      wishlistItem,
      product: wishlistProduct,
    });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({ message: error.message });
  }
};

const removeFromWishlist = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { product_id } = req.body;

    if (!product_id) {
      await transaction.rollback();
      return res.status(400).json({ message: "product_id is required." });
    }

    const wishlistItem = await Wishlist.findOne({
      where: {
        user_id: req.user.id,
        product_id,
      },
      transaction,
    });

    if (!wishlistItem) {
      await transaction.rollback();
      return res.status(404).json({ message: "Wishlist item not found." });
    }

    const product = await Product.findByPk(product_id, { transaction });

    if (product) {
      const currentCount = Number(product.wishlist_count || 0);
      await product.update(
        {
          wishlist_count: currentCount > 0 ? currentCount - 1 : 0,
        },
        { transaction }
      );
    }

    await wishlistItem.destroy({ transaction });
    await transaction.commit();

    res.json({ message: "Product removed from wishlist." });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({ message: error.message });
  }
};

const getWishlist = async (req, res) => {
  try {
    const wishlistItems = await Wishlist.findAll({
      where: {
        user_id: req.user.id,
      },
      include: [
        {
          model: Product,
          as: "product",
          include: [
            {
              model: User,
              as: "seller",
              attributes: ["id", "name", "rating"],
            },
          ],
        },
      ],
      order: [["id", "DESC"]],
    });

    const products = wishlistItems
      .map((item) => item.product)
      .filter(Boolean);

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  addToWishlist,
  removeFromWishlist,
  getWishlist,
};
