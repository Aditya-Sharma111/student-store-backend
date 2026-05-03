const Product = require("../models/Product");
const User = require("../models/User");
const { uploadBufferToCloudinary, deleteByPublicId } = require("../utils/uploadToCloudinary");
const { Op } = require("sequelize");

const parseImagesInput = (images) => {
  if (!images) return [];

  const normalize = (entry) => {
    if (!entry) return null;
    if (typeof entry === "string") return { url: entry, public_id: null };
    if (typeof entry === "object") {
      if (entry.url) return { url: entry.url, public_id: entry.public_id ?? entry.publicId ?? null };
      // support legacy shape { secure_url, public_id }
      if (entry.secure_url) return { url: entry.secure_url, public_id: entry.public_id ?? null };
    }
    return null;
  };

  if (Array.isArray(images)) return images.map(normalize).filter(Boolean);

  if (typeof images === "string") {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed)) return parsed.map(normalize).filter(Boolean);
    } catch (error) {
      return images
        .split(",")
        .map((value) => value.trim())
        .map(normalize)
        .filter(Boolean);
    }
  }

  return [];
};

const parsePriceRange = (price) => {
  if (!price || typeof price !== "string") {
    return {};
  }

  const [min, max] = price.split("-").map((value) => Number(value.trim()));

  if (Number.isFinite(min) && Number.isFinite(max)) {
    return { minPrice: min, maxPrice: max };
  }

  return {};
};

const uploadImages = async (files, existingImages = []) => {
  const uploadedImages = [];

  for (const file of files) {
    const result = await uploadBufferToCloudinary(file.buffer);
    uploadedImages.push({ url: result.secure_url, public_id: result.public_id });
  }

  // normalize existingImages (could be strings or objects)
  const normalizedExisting = parseImagesInput(existingImages);

  return [...normalizedExisting, ...uploadedImages];
};

const buildProductWhereClause = (query) => {
  const where = { status: "available" };

  if (query.category) {
    where.category = query.category;
  }

  if (query.college) {
    where.college = query.college;
  }

  const rangeFromQuery = parsePriceRange(query.price);
  const minPrice = query.min_price ?? rangeFromQuery.minPrice;
  const maxPrice = query.max_price ?? rangeFromQuery.maxPrice;

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};

    if (minPrice !== undefined && minPrice !== "") {
      where.price[Op.gte] = Number(minPrice);
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      where.price[Op.lte] = Number(maxPrice);
    }
  }

  return where;
};

const buildSortClause = (sort) => {
  switch (sort) {
    case "price_asc":
      return [["price", "ASC"]];
    case "price_desc":
      return [["price", "DESC"]];
    default:
      return [["createdAt", "DESC"]];
  }
};

const createProduct = async (req, res) => {
  try {
    const { title, description, price, category, condition, college, images } = req.body;

    if (!title || !description || price === undefined || !category || !condition || !college) {
      return res.status(400).json({ message: "Please provide title, description, price, category, condition, and college." });
    }

    const numericPrice = Number(price);

    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: "Price must be a valid non-negative number." });
    }

    const existingImages = parseImagesInput(images);
    const uploadedImages = req.files && req.files.length > 0 ? await uploadImages(req.files, existingImages) : existingImages;

    if (uploadedImages.length === 0) {
      return res.status(400).json({ message: "Please provide at least one image." });
    }

    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      price: numericPrice,
      category: category.trim(),
      images: uploadedImages,
      condition,
      status: "available",
      college: college.trim(),
      wishlist_count: 0,
      seller_id: req.user.id,
    });

    const createdProduct = await Product.findByPk(product.id, {
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
    });

    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAllProducts = async (req, res) => {
  try {
    const where = buildProductWhereClause(req.query);
    const order = buildSortClause(req.query.sort);

    const products = await Product.findAll({
      where,
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
      order,
    });

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSingleProduct = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateProduct = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (product.seller_id !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to update this product." });
    }

    const { title, description, price, category, condition, college, images } = req.body;
    const updates = {};

    if (title !== undefined) updates.title = title.trim();
    if (description !== undefined) updates.description = description.trim();
    if (price !== undefined) {
      const numericPrice = Number(price);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        return res.status(400).json({ message: "Price must be a valid non-negative number." });
      }
      updates.price = numericPrice;
    }
    if (category !== undefined) updates.category = category.trim();
    if (condition !== undefined) updates.condition = condition;
    if (college !== undefined) updates.college = college.trim();

    const existingImages = parseImagesInput(images);
    if (req.files && req.files.length > 0) {
      updates.images = await uploadImages(req.files, existingImages.length > 0 ? existingImages : parseImagesInput(product.images));
    } else if (images !== undefined) {
      updates.images = existingImages;
    }

    await product.update(updates);

    const updatedProduct = await Product.findByPk(product.id, {
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
    });

    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (product.seller_id !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this product." });
    }

    // attempt to delete images from Cloudinary
    try {
      const imgs = parseImagesInput(product.images);
      for (const img of imgs) {
        if (img.public_id) {
          await deleteByPublicId(img.public_id);
        }
      }
    } catch (err) {
      // log but continue with deletion
      console.error("Error deleting images from Cloudinary:", err.message || err);
    }

    await product.destroy();

    res.json({ message: "Product deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const markProductAsSold = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (product.seller_id !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to update this product." });
    }

    await product.update({ status: "sold" });

    const soldProduct = await Product.findByPk(product.id, {
      include: [
        {
          model: User,
          as: "seller",
          attributes: ["id", "name", "rating"],
        },
      ],
    });

    res.json(soldProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getSingleProduct,
  updateProduct,
  deleteProduct,
  markProductAsSold,
};
