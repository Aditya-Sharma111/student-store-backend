const User = require("./User");
const Product = require("./Product");
const Message = require("./Message");
const Wishlist = require("./Wishlist");
const Rating = require("./Rating");

User.hasMany(Product, {
  foreignKey: "seller_id",
  as: "products",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Product.belongsTo(User, {
  foreignKey: "seller_id",
  as: "seller",
});

User.hasMany(Message, {
  foreignKey: "sender_id",
  as: "sentMessages",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
User.hasMany(Message, {
  foreignKey: "receiver_id",
  as: "receivedMessages",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Message.belongsTo(User, {
  foreignKey: "sender_id",
  as: "sender",
});
Message.belongsTo(User, {
  foreignKey: "receiver_id",
  as: "receiver",
});
Message.belongsTo(Product, {
  foreignKey: "product_id",
  as: "product",
});
Product.hasMany(Message, {
  foreignKey: "product_id",
  as: "messages",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});

User.belongsToMany(Product, {
  through: Wishlist,
  foreignKey: "user_id",
  otherKey: "product_id",
  as: "wishlistedProducts",
});
Product.belongsToMany(User, {
  through: Wishlist,
  foreignKey: "product_id",
  otherKey: "user_id",
  as: "wishlistedByUsers",
});
Wishlist.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});
Wishlist.belongsTo(Product, {
  foreignKey: "product_id",
  as: "product",
});
User.hasMany(Wishlist, {
  foreignKey: "user_id",
  as: "wishlists",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Product.hasMany(Wishlist, {
  foreignKey: "product_id",
  as: "wishlists",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});

User.hasMany(Rating, {
  foreignKey: "seller_id",
  as: "receivedRatings",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
User.hasMany(Rating, {
  foreignKey: "buyer_id",
  as: "givenRatings",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Rating.belongsTo(User, {
  foreignKey: "seller_id",
  as: "seller",
});
Rating.belongsTo(User, {
  foreignKey: "buyer_id",
  as: "buyer",
});

module.exports = {
  User,
  Product,
  Message,
  Wishlist,
  Rating,
};
