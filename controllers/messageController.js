const { Op, Sequelize } = require("sequelize");
const Message = require("../models/Message");
const Product = require("../models/Product");
const User = require("../models/User");

const sendMessage = async (req, res) => {
  try {
    const { receiver_id, product_id, message } = req.body;

    if (!receiver_id || !product_id || !message) {
      return res.status(400).json({ message: "receiver_id, product_id, and message are required." });
    }

    const product = await Product.findByPk(product_id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (Number(receiver_id) !== Number(product.seller_id) && Number(req.user.id) !== Number(product.seller_id)) {
      return res.status(403).json({ message: "Only the buyer and seller can chat about this product." });
    }

    const senderId = req.user.id;
    const receiverId = Number(receiver_id);

    if (senderId === receiverId) {
      return res.status(400).json({ message: "Sender and receiver cannot be the same user." });
    }

    const createdMessage = await Message.create({
      sender_id: senderId,
      receiver_id: receiverId,
      product_id: Number(product_id),
      message: message.trim(),
      timestamp: new Date(),
    });

    const messageWithUsers = await Message.findByPk(createdMessage.id, {
      include: [
        {
          model: User,
          as: "sender",
          attributes: ["id", "name", "rating"],
        },
        {
          model: User,
          as: "receiver",
          attributes: ["id", "name", "rating"],
        },
        {
          model: Product,
          as: "product",
          attributes: ["id", "title", "status", "seller_id"],
        },
      ],
    });

    res.status(201).json(messageWithUsers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMessages = async (req, res) => {
  try {
    const { user_id, product_id } = req.query;

    if (!user_id || !product_id) {
      return res.status(400).json({ message: "user_id and product_id are required." });
    }

    const product = await Product.findByPk(product_id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const conversationMessages = await Message.findAll({
      where: {
        product_id: Number(product_id),
        [Op.or]: [
          {
            sender_id: req.user.id,
            receiver_id: Number(user_id),
          },
          {
            sender_id: Number(user_id),
            receiver_id: req.user.id,
          },
        ],
      },
      include: [
        {
          model: User,
          as: "sender",
          attributes: ["id", "name", "rating"],
        },
        {
          model: User,
          as: "receiver",
          attributes: ["id", "name", "rating"],
        },
        {
          model: Product,
          as: "product",
          attributes: ["id", "title", "status", "seller_id"],
        },
      ],
      order: [["timestamp", "ASC"]],
    });

    res.json(conversationMessages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getConversations = async (req, res) => {
  try {
    const conversations = await Message.findAll({
      where: {
        [Op.or]: [
          {
            sender_id: req.user.id,
          },
          {
            receiver_id: req.user.id,
          },
        ],
      },
      include: [
        {
          model: User,
          as: "sender",
          attributes: ["id", "name", "rating"],
        },
        {
          model: User,
          as: "receiver",
          attributes: ["id", "name", "rating"],
        },
        {
          model: Product,
          as: "product",
          attributes: ["id", "title", "price", "status", "images", "seller_id"],
        },
      ],
      order: [["timestamp", "ASC"]],
    });

    const grouped = new Map();

    for (const item of conversations) {
      const payload = item.toJSON();
      const partner = Number(payload.sender_id) === Number(req.user.id) ? payload.receiver : payload.sender;
      const key = `${payload.product_id}-${partner?.id}`;
      const existing = grouped.get(key);

      if (!existing || new Date(payload.timestamp) > new Date(existing.last_message.timestamp)) {
        grouped.set(key, {
          conversation_key: key,
          user: partner,
          product: payload.product,
          last_message: {
            id: payload.id,
            message: payload.message,
            timestamp: payload.timestamp,
            sender_id: payload.sender_id,
            receiver_id: payload.receiver_id,
          },
        });
      }
    }

    res.json(Array.from(grouped.values()));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  getConversations,
};
