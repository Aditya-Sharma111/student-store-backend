const { sequelize } = require("../config/db");
const Rating = require("../models/Rating");
const User = require("../models/User");

const addRating = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const buyer_id = req.user.id;
    const { seller_id, rating, review } = req.body;

    if (!seller_id || rating === undefined) {
      await t.rollback();
      return res.status(400).json({ message: "seller_id and rating are required." });
    }

    if (Number(buyer_id) === Number(seller_id)) {
      await t.rollback();
      return res.status(400).json({ message: "You cannot rate yourself." });
    }

    const seller = await User.findByPk(seller_id);
    if (!seller) {
      await t.rollback();
      return res.status(404).json({ message: "Seller not found." });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      await t.rollback();
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5." });
    }

    const existing = await Rating.findOne({ where: { seller_id, buyer_id } });
    if (existing) {
      await t.rollback();
      return res.status(400).json({ message: "You have already rated this seller." });
    }

    const newRating = await Rating.create({ seller_id, buyer_id, rating: numericRating, review }, { transaction: t });

    // Recalculate average
    const ratings = await Rating.findAll({ where: { seller_id }, transaction: t });
    const avg = ratings.reduce((acc, r) => acc + Number(r.rating), 0) / ratings.length;

    seller.rating = Number(avg.toFixed(2));
    await seller.save({ transaction: t });

    await t.commit();

    const result = await Rating.findByPk(newRating.id, {
      include: [{ model: User, as: "buyer", attributes: ["id", "name"] }, { model: User, as: "seller", attributes: ["id", "name"] }],
    });

    return res.status(201).json(result);
  } catch (error) {
    await t.rollback();
    return res.status(500).json({ message: error.message });
  }
};

const getRatingsForSeller = async (req, res) => {
  try {
    const { seller_id } = req.params;
    if (!seller_id) return res.status(400).json({ message: "seller_id is required." });

    const ratings = await Rating.findAll({
      where: { seller_id },
      include: [{ model: User, as: "buyer", attributes: ["id", "name"] }],
      order: [["createdAt", "DESC"]],
    });

    return res.json(ratings);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { addRating, getRatingsForSeller };
